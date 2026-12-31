import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3, PerspectiveCamera } from '../vendor/three.module.js';
import { height, streamX, broad } from '../js/land.js';
import { WOODS, areaAt } from '../js/areas.js';
import { Locomotion } from '../js/locomotion.js';
import { makeWorld } from '../js/physics.js';
import { mallPhysics } from '../js/mall.js';
import { START, Z, HALF, TO, FLOOR, END, W, COVER, SLOTS, MIRROR, mallGround, cutMall, slope } from '../js/mallplan.js';
import { displays, mirrorCamera, PAGES } from '../js/shop.js';
import { ITEMS } from '../js/wallet.js';

test('each saved cosmetic has exactly one pedestal, plus expansion bays', () => {
  const bays=displays();
  assert.deepEqual(bays.flatMap(b=>b.items).sort((a,b)=>a-b),ITEMS.map((_,i)=>i));
  assert.equal(bays.length*SLOTS,40);
  assert.ok(bays.every(b=>b.items.length<=SLOTS));
  const next=PAGES.map(([name,list])=>[name,list.slice()]);
  while(next.flatMap(p=>p[1]).length<40) next[0][1].push(next.flatMap(p=>p[1]).length);
  const full=displays(next);
  assert.ok(full.every(b=>b.items.length===SLOTS));
  assert.equal(new Set(full.flatMap(b=>b.items)).size,40);
});

test('the clearing has a level, dry 6 by 4 cell opening on both forest meshes', () => {
  for(const step of [1,2]) {
    const cells=[];
    for(let j=0;j<160;j+=step) for(let i=0;i<160;i+=step) {
      const x=WOODS.x+(i-80)*.72, z=WOODS.z+(j-80)*.72;
      if (cutMall(x,z,.72*step)) cells.push([x,z]);
    }
    assert.equal(cells.length,step===1?24:12);
    for (const [x,z] of cells) if(step===1)assert.equal(Math.abs(height(x,z)),0);
  }
  for(let z=Z-HALF; z<=Z+HALF;z+=.1) assert.ok(streamX(z)-1.7*broad(z)>COVER);
  assert.ok(Math.hypot(END-WOODS.x,Z+W-WOODS.z)<WOODS.r-.15);
  assert.equal(areaAt(FLOOR),'forest');
  assert.equal(mallGround(TO+1,Z,.3),null);
  assert.equal(mallGround(TO+1,Z,FLOOR+.5),FLOOR);
  assert.equal(mallGround(9,Z,.25),null);
  assert.equal(mallGround(9,Z,-3),slope(9));
});

test('both directions on the marble staircase work under player gravity without jumping', async () => {
  const world=await makeWorld(),dt=1/72;
  mallPhysics(world);
  world.addBox(new Vector3(START-2,-1,Z),[2,1,4]); world.step(dt);
  const H=new Vector3(0,1.5,0), hands=[new Vector3(0,1.24,-.2),new Vector3(0,1.24,.2)];
  for(const dir of [1,-1]) {
    const l=new Locomotion(world.cast,(x,z,y)=>mallGround(x,z,y)??0);
    l.handsSolid=false;
    l.teleport(dir>0?new Vector3(START-.7,.65,Z):new Vector3(TO+.7,FLOOR+.65,Z),H);
    let at;
    for(let i=0;i<720;i++){
      l.vel.x+=(dir*3-l.vel.x)*(1-Math.exp(-dt*(l.grounded?12:5)));
      l.update(dt,H,hands); at=H.clone().add(l.offset);
      assert.ok(at.y-slope(at.x)>.32 && at.y-slope(at.x)<.95);
      if(dir>0?at.x>TO+.5:at.x<START-.5)break;
    }
    assert.ok(dir>0?at.x>TO+.5:at.x<START-.5);
  }
});

test('the mirror projects both edges correctly from both sides of the fitting room', () => {
  const cam=new PerspectiveCamera();
  for (const offset of [-1.8,0,1.8]) {
    assert.ok(mirrorCamera(cam,new Vector3(MIRROR-2,FLOOR+.62,Z+offset)));
    assert.ok(Math.abs(cam.position.x-MIRROR-2)<1e-6);
    for(const side of [-1,1]){
      const edge=new Vector3(MIRROR,FLOOR+1.245,Z+side*1.55).project(cam);
      assert.ok(Math.abs(edge.x+side)<1e-6 && Math.abs(edge.y)<1e-6);
    }
  }
  assert.equal(mirrorCamera(cam,new Vector3(MIRROR+.5,0,0)),false);
});
