import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../vendor/three.module.js';
import { Ape, FLESHY, ROBOT, GIGA, THRAGG } from '../js/ape.js';
import { ApeView } from '../js/apeview.js';
import { cheese, cheeseControls, localSound, setCheese } from '../js/cheese.js';
import { goreMaterial, furMaterial, bloodied } from '../js/gore.js';
import { growthPlan } from '../js/regrow.js';
import { plain, RAW } from '../js/meanwhile.js';
import { loadTestBodies } from './util.js';

const asset=loadTestBodies();
test.afterEach(()=>setCheese(false));
function damage(view,op) {
  const m=view.model;
  const event={id:m.next,...op};
  const result=m.apply(event);
  assert.ok(result);
  view.changed(event,result);
}

test('cheese is opt-in, local and reversible, even if storage is blocked',()=>{
  const data=new Map();
  const store={ getItem:k=>data.get(k), setItem:(k,v)=>data.set(k,v) };
  const button=()=>({ setAttribute(k,v){ this[k]=v; }, querySelector(){return this;} });
  const start=button(), pause=button();
  let n=0;
  const toggle=cheeseControls(store,[start,pause],()=>n++);
  assert.equal(start['aria-pressed'],'false');
  start.onclick();
  assert.equal(pause.textContent,'On');
  assert.equal(localSound('rip'),'pop');
  assert.equal(localSound('bell'),'bell');
  assert.equal(plain(RAW).color.getHex(),0xffbe32);
  setCheese(false);
  cheeseControls(store,[start,pause],()=>n++);
  assert.equal(cheese.value,true);
  pause.onclick();
  assert.equal(localSound('rip'),'rip');
  assert.equal(plain(RAW).color.getHexString(),RAW.slice(1));
  assert.equal(start.textContent,'Off');
  toggle();
  assert.equal(n,3);
  const blocked=()=>{throw Error('private mode');};
  cheeseControls({getItem:blocked,setItem:blocked},[start],()=>{})();
  assert.equal(cheese.value,true);
});

test('severed parts become wedges locally, return on reattachment and release buffers',()=>{
  for(const shape of [0,FLESHY,ROBOT,GIGA,THRAGG]) {
    setCheese(true);
    const v=new ApeView(new T.Scene(),new Ape(asset,1,0,shape));
    const at=i=>v.parts.get(i);
    const hand=at(6).fur;
    damage(v,{t:'tear',j:1});
    assert.deepEqual([...v.parts].filter(([,p])=>p.wedge).map(([b])=>b),[2,4,6]);
    assert.equal(hand.visible,false);
    assert.equal(at(7).fur.visible,true);
    let released=false;
    at(6).wedge.geometry.addEventListener('dispose',()=>released=true);
    assert.ok(at(4).wedge.geometry.attributes.position.array.every(Number.isFinite));
    const before=JSON.stringify(v.model.ops);
    setCheese(false); v.refreshCheese();
    assert.equal(hand.visible,true);
    assert.ok(released);
    setCheese(true); v.refreshCheese();
    assert.equal(before,JSON.stringify(v.model.ops));
    damage(v,{t:'join',j:1});
    assert.equal(at(6).fur,hand);
    assert.ok(hand.visible);
    assert.ok(![...v.parts.values()].some(P=>P.wedge));
    v.dispose();
  }
});

test('existing organs, tethers, chest contents and healing switch without replaying injuries',()=>{
  const v=new ApeView(new T.Scene(),new Ape(asset,1));
  damage(v,{t:'flap',b:0});
  damage(v,{t:'item',name:'ribs',b:0});
  damage(v,{t:'item',name:'heart',b:0});
  const heart=v.model.body(10), tether=heart.tether, pos=heart.meshes[0].geo.pos.slice();
  const saved=growthPlan(v.model);
  setCheese(true); v.refreshCheese();
  assert.ok(v.parts.get(10).wedge);
  assert.equal(v.parts.get(10).gore.visible,false);
  assert.equal(v.parts.get(0).gore.morphTargetDictionary?.breath,undefined);
  assert.deepEqual(growthPlan(v.model),saved);
  assert.equal(heart.tether,tether);
  assert.deepEqual(heart.meshes[0].geo.pos,pos);
  const newBody=new ApeView(new T.Scene(),new Ape(asset,1),true);
  newBody.regrow(saved); newBody.advanceGrowth(.91);
  const mid=newBody.repairing();
  setCheese(false); v.refreshCheese(); newBody.refreshCheese();
  assert.deepEqual(mid,newBody.repairing());
  assert.ok(v.parts.get(0).gore.morphTargetDictionary.breath!=null);
  assert.ok(v.parts.get(10).gore.visible);
  newBody.advanceGrowth(3);
  assert.ok(!newBody.repairing());
  v.dispose(); newBody.dispose();
});

test('damage surfaces and liquid effects use the same live switch without changing tears or smoke',async()=>{
  globalThis.document={createElement:()=>({getContext:()=>new Proxy({},{
    get:(_,k)=>k==='createRadialGradient' ? ()=>({addColorStop(){}}) : ()=>{}
  })})};
  try {
    const {Fx}=await import('../js/fx.js'),{Flesh}=await import('../js/flesh.js');
    const scene=new T.Scene(), fx=new Fx(scene,()=>0,{}), flesh=new Flesh(scene,asset);
    const blade=new T.MeshPhongMaterial();
    bloodied(blade);
    const materials=[fx.drops.material,fx.mist.mesh.material,fx.bits.mesh.material,
      fx.marks.mesh.material,fx.specks.mesh.material,fx.puddles.mesh.material,fx.prints.mesh.material,
      fx.guts.mesh.material,flesh.mat,flesh.attachments.mesh.material,blade,goreMaterial(),furMaterial(null,[])];
    const compile=m=>{
      const s={uniforms:{},vertexShader:T.ShaderLib.phong.vertexShader,fragmentShader:T.ShaderLib.phong.fragmentShader};
      m.onBeforeCompile(s);
      return s;
    };
    const shaders=materials.map(compile);
    setCheese(true);
    for(const s of shaders) {
      assert.equal(s.uniforms.uCheese,cheese);
      assert.match(s.fragmentShader,/uCheese/);
    }
    assert.equal(compile(fx.wet.material).uniforms.uCheese,undefined);
    const {Mist}=await import('../js/blood.js');
    assert.equal(compile(new Mist(scene,3,0).mesh.material).uniforms.uCheese,undefined);
    setCheese(false);
    for (const s of shaders) assert.equal(s.uniforms.uCheese.value,false);
  } finally { delete globalThis.document; }
});

test('a second hit during a heal keeps detached pieces covered when the old repair ends',()=>{
  setCheese(true);
  const old=new Ape(asset,1);
  old.apply({t:'tear',j:1});
  const v=new ApeView(new T.Scene(),new Ape(asset,1),true);
  v.regrow(growthPlan(old));
  v.advanceGrowth(.81);
  damage(v,{t:'tear',j:1});
  damage(v,{t:'wound',b:4,p:[.32,.09,0],r:.05,k:1});
  v.advanceGrowth(4);
  for (const i of [2,4,6]) {
    const P=v.parts.get(i);
    assert.ok(P.wedge);
    assert.equal(P.fur.visible,false);
  }
  damage(v,{t:'tear',j:0});
  assert.ok(v.parts.get(1).wedge);
  assert.equal(v.parts.get(1).spine.mesh.visible,false);
  damage(v,{t:'burst',b:0});
  for(const P of v.parts.values()) assert.ok(P.wedge);
  v.dispose();
});
