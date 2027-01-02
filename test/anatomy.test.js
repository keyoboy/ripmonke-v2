import test from 'node:test';
import assert from 'node:assert/strict';
import { Mesh, Vector3 as V, Quaternion, Scene } from '../vendor/three.module.js';
import { loadTestBodies } from './util.js';
import { Ape, pickInside, canReach } from '../js/ape.js';
import { Hands } from '../js/interact.js';
import { ApeSim } from '../js/apesim.js';
import { makeWorld } from '../js/physics.js';
import { MADE } from '../js/meat.js';
import { tagged, toBuffer } from '../js/apeview.js';
import { mergeGeometry } from '../js/slice.js';
import { organTexture, organSurface } from '../js/tissue.js';
import { goreClock } from '../js/gore.js';
import { updateVitals, vitalTargets } from '../js/vitals.js';
import { Puddles, Handprints } from '../js/stains.js';

const asset = loadTestBodies();
const open = m => m.apply({t:'flap', b:0, id:m.next});
const pull = (m, name) => m.apply({t:'item', b:0, id:m.next, name});
const step = 1/72;

test('side grabs extract single ribs, expose the correct lung and replay exactly', () => {
  for (const shape of [0,1,2,3,4,5]) {
    const m=new Ape(asset,5,0,shape), B=m.body(0);
    open(m);
    assert.equal(pickInside(B,[.059,.248,.063]).name,'ribL3');
    assert.equal(pickInside(B,[0,.244,.076]).name,'ribs');
    const one=pull(m,'ribL3').added[0];
    assert.ok(canReach(B,'lungL') && canReach(B,'heart') && !canReach(B,'lungR'));
    assert.equal(pull(m,'ribL3'),null);
    const edge=tagged(one.meshes[0],one);
    assert.ok(edge.uv.some((x,i)=>i%2 && x===MADE.marrow));
    assert.ok(edge.uv.some((x,i)=>i%2 && x===MADE.rib));
    assert.ok(edge.pos.every(Number.isFinite));
    const back=B.meshes.find(m=>m.name==='cage');
    assert.ok(tagged(back,B).uv.some((x,i)=>i%2 && x===MADE.marrow));
    for (const side of ['R','L']) for (let i=7; i>=1; i--) {
      const name='rib'+side+i;
      if (name!=='ribL3') assert.equal(pull(m,name)?.item,name);
    }
    const cage=x=>x.body(0).meshes.find(m=>m.name==='ribs').geo;
    assert.ok(cage(m).pos.length && B.flags.cracks.length===14);
    const copy=new Ape(asset,5,0,shape);
    for(const op of m.ops) assert.ok(copy.apply(op));
    assert.deepEqual(cage(copy).pos,cage(m).pos);
    assert.ok(pull(m,'ribs'));
    assert.equal(pull(m,'ribs'),null);
  }
});

test('local blows loosen the jaw and fracture a rib beneath the skin, respecting protection', async () => {
  const world=await makeWorld(), sim=new ApeSim(world,asset), a=sim.addSelf(5);
  const chest=sim.toWorld(a,0,[.058,.242,.12]), chin=sim.toWorld(a,1,[0,.43,.09]);
  sim.ward=()=>true;
  sim.fracture(a,0,chest,6); sim.fracture(a,1,chin,6);
  assert.equal(a.model.ops.length,0);
  sim.ward=()=>false;
  sim.fracture(a,0,chest,3); sim.fracture(a,1,chin,6); sim.fracture(a,0,chest,6);
  assert.equal(a.model.body(0).open,false);
  assert.deepEqual(a.model.body(0).flags.cracks,['ribL3']);
  assert.ok(a.model.body(1).flags.jaw);
  const head={g:{position:new V(),quaternion:new Quaternion()}};
  const view={parts:new Map([[1,head]]),model:a.model};
  for(let i=0;i<144;i++)updateVitals(view,step,i*step);
  assert.ok(view.mandible.angle>.6);
  head.g.quaternion.setFromAxisAngle(new V(0,0,1),Math.PI);
  for(let i=0;i<144;i++)updateVitals(view,step,i*step);
  assert.ok(view.mandible.angle<.1);
  world.world.free();
});

test('the organ tile and detailed surfaces are reused, while vessels and organs move together', () => {
  assert.equal(organTexture(),organTexture());
  const pixels=organTexture().image.data;
  for(let c=0;c<4;c++) assert.ok(new Set(pixels.filter((_,i)=>i%4===c)).size>32);
  const model=new Ape(asset,0); open(model);
  const B=model.body(0), list=['heart','lungL','lungR','kidneyL'].map(n=>B.meshes.find(m=>m.name===n));
  const parts=list.map(m=>{
    const g=organSurface(m.geo,m.name), layer=tagged(m,B);
    assert.equal(g.idx.length,m.geo.idx.length*4);
    assert.equal(organSurface(m.geo,m.name),g);
    assert.equal(layer.uv.at(-1),MADE.vessel);
    return layer;
  });
  const gore=new Mesh(vitalTargets(toBuffer(mergeGeometry(parts)),list,parts,B));
  const view={model,parts:new Map([[0,{gore}]])};
  const [heart,lungs]=gore.geometry.morphAttributes.position.map(a=>a.array);
  const end=parts[0].pos.length;
  assert.ok(heart.slice(list[0].geo.pos.length*4,end).some(x=>x));
  assert.ok(!heart.slice(end).some(x=>x) && !lungs.slice(0,end).some(x=>x));
  const weights=gore.morphTargetInfluences;
  updateVitals(view,step,.17/1.24);assert.ok(weights[0]>.99);
  for(let i=1;i<132;i++) updateVitals(view,step,i*step);
  assert.ok(weights[1]>.85);
  model.apply({t:'die'});
  for(let i=0;i<120;i++) updateVitals(view,step,i*step);
  assert.ok(!weights[0] && weights[1]<.001);
});

test('organ tethers resist, snap once and stay snapped for late joiners', async () => {
  const world=await makeWorld(), sim=new ApeSim(world,asset), a=sim.spawn(new V(0,1,0),0);
  const events=[];
  sim.onfx=f=>events.push(f.k);
  sim.op(a,{t:'flap',b:0,id:8});
  sim.op(a,{t:'item',b:0,name:'ribs',id:9});
  const N=sim.op(a,{t:'item',b:0,name:'lungR',id:10}).added[0];
  const parent=sim.toWorld(a,0,N.tether.anchor), rb=a.rb.get(10);
  rb.setTranslation(parent.clone().add(new V(0,0,.28)),true);
  sim.tissue(a,step);
  assert.ok(rb.linvel().z<0 && a.rb.get(0).linvel().z>0);
  rb.setTranslation(parent.clone().add(new V(0,0,.68)),true);
  sim.tissue(a,step);sim.tissue(a,step);
  assert.equal(events.filter(k=>k==='snap').length,1);
  const copy=new Ape(asset,1);
  for(const op of a.model.ops) assert.ok(copy.apply(op));
  assert.equal(copy.body(10).tether,undefined);
  sim.op(a,{t:'dis',j:1});
  const arm=a.rb.get(2);
  arm.setTranslation(new V().copy(arm.translation()).addScalar(.018),true);
  sim.sag(a,step);
  assert.ok(arm.linvel().y<0);
  world.world.free();
});

test('spreading pools merge at contact, darken, stop transferring and expire', () => {
  const L=new Puddles(new Scene(),(x,z,y)=>Math.floor(y));
  goreClock.value=0;
  for (const x of [0,.34]) L.add(new V(x,0,0),1);
  L.add(new V(0,1,0),1);
  L.update();assert.equal(L.mesh.count,3);
  goreClock.value=4;L.update(()=>true);assert.equal(L.mesh.count,3);
  goreClock.value=5;L.update(()=>null);assert.equal(L.mesh.count,2);
  assert.equal(L.list[0].lobes.length,2);
  assert.ok(L.contains(new V(.17,0,0),true));
  goreClock.value=130;L.update();
  assert.ok(L.contains(new V(.17,0,0)) && !L.contains(new V(.17,0,0),true));
  goreClock.value=321;L.update();assert.equal(L.mesh.count,0);
});

test('real wall and floor contacts transfer a mirrored print once per touch',async()=>{
  const world=await makeWorld();
  world.addBox(new V(0,-1,0),[5,1,5]);
  world.addBox(new V(0,2,2),[5,2,.1]);
  world.step(step);
  const scene=new Scene(), H=new Handprints(scene), L=new Puddles(scene,()=>0);
  const view={stain:[1,1],transfer:[1,1]};
  const touch=(hand,p)=>H.touch(view,hand,{p,q:new Quaternion()},world.palm,L);
  const floor=new V(0,.045,0), wall=new V(0,1,1.854);
  goreClock.value=0;
  touch(0,floor); touch(1,wall);
  assert.equal(H.made,2);
  assert.equal(H.ink.getX(0),-H.ink.getX(1));
  goreClock.value=1;touch(0,floor); assert.equal(H.made,2);
  goreClock.value=2;touch(0,new V(0,.45,0)); assert.equal(H.made,2);
  goreClock.value=3;touch(0,floor); assert.equal(H.made,3);
  assert.ok(H.ink.getZ(2)<H.ink.getZ(0));
  H.clear();assert.equal(H.mesh.count,0);
  const clean={soak(hand,k){this.transfer=[0,0]; this.transfer[hand]=k;}};
  L.add(floor,1);
  H.touch(clean,1,{p:floor,q:new Quaternion()},world.palm,L);
  assert.ok(clean.transfer[1]>.5);
  goreClock.value=4;
  H.touch(clean,1,{p:wall,q:new Quaternion()},world.palm,L);
  assert.equal(H.made,1);
  world.world.free();
});

test('a tracked hand can pull out one rib and reach through for the heart',async()=>{
  const world=await makeWorld(), sim=new ApeSim(world,asset), hands=new Hands(sim);
  world.addBox(new V(0,-1,0),[60,1,60]);
  const pair=hands.add('me'), a=sim.spawn(new V(0,.45,0),0);
  a.next=1e9;
  sim.still=true;
  const input={hands:[-3,3].map(x=>({p:new V(x,1,3),q:new Quaternion(),grip:false})),power:false};
  const hand=input.hands[1];
  function run(n, move) {
    for(let i=0;i<n;i++) { move?.(i/n); hands.update(pair,input,step); sim.step(step); }
  }
  function grab(at) {
    const start=sim.toWorld(a,0,at);
    hand.p.copy(start); run(3);
    hand.grip=true; run(12);
    const forward=sim.toWorld(a,0,[0,.2,.1]).sub(sim.toWorld(a,0,[0,.2,0])).normalize();
    run(60,t=>hand.p.copy(start).addScaledVector(forward,t*.9));
    hand.grip=false; run(5);
  }
  run(200);
  grab([0,.186,.118]);assert.ok(a.model.body(0).flags.chest);
  grab([.062,.246,.065]);assert.deepEqual(a.model.body(0).flags.cracks,['ribL3']);
  grab(asset.meshes.heart.center);
  assert.ok(a.model.body(0).meshes.some(m=>m.name==='ribs'));
  assert.ok(a.model.ops.some(o=>o.t==='snap' && a.model.body(o.b)?.item==='heart'));
  world.world.free();
});
