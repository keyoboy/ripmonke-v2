import test from 'node:test';
import assert from 'node:assert/strict';
import { Scene } from '../vendor/three.module.js';
import { Ape, carried, ROBOT, FLESHY, THRAGG, GIGA } from '../js/ape.js';
import { makeWorld } from '../js/physics.js';
import { ApeSim } from '../js/apesim.js';
import { ApeView } from '../js/apeview.js';
import { DURATION, growthPlan } from '../js/regrow.js';
import { loadTestBodies } from './util.js';

const asset = loadTestBodies();
const times = mesh => mesh.geometry.attributes.growAt.array;
function healing(old) {
  const model = new Ape(asset,old.id,old.color,old.shape);
  const view = new ApeView(new Scene(),model,true);
  view.regrow(growthPlan(old));
  return view;
}

test('only a real heal starts regrowth and control is immediately restored',async()=>{
  const world=await makeWorld(), sim=new ApeSim(world,asset), events=[];
  sim.onop=(_,o)=>events.push(o);
  const me=sim.addSelf(1,FLESHY);
  assert.equal(events.at(-1).grow,undefined);
  assert.equal(sim.heal(1),null);
  sim.op(me,{t:'tear',j:1});
  assert.ok(!carried(me.model).has(6));
  const healed=sim.heal(1);
  assert.equal(healed.model.shape,FLESHY);
  assert.equal(carried(healed.model).size,8);
  assert.equal(healed.gibs.length,0);
  assert.deepEqual(events.slice(-2).map(o=>o.t),['remove','spawn']);
  const grow=events.at(-1).grow;
  assert.deepEqual(grow.filter(o=>o.axis).map(o=>o.b),[2,4,6]);
  assert.equal(sim.heal(1),null);
  sim.addSelf(1,ROBOT);
  assert.equal(events.at(-1).grow,undefined);
  world.world.free();
});

test('a missing arm grows outwards in layers and neither borrows nor changes the other arm',()=>{
  const old=new Ape(asset,1);
  old.apply({t:'tear',j:1});
  const view=healing(old), part=i=>view.parts.get(i);
  const normals=new ApeView(new Scene(),new Ape(asset,2),true);
  assert.equal(part(3).repair,undefined);
  assert.equal(part(3).fur.geometry,normals.parts.get(3).fur.geometry);
  assert.notEqual(part(2).fur.geometry,normals.parts.get(2).fur.geometry);
  const arm=part(2), before=times(arm.gore);
  const skeleton=old.asset.meshes.humerusL.geo.pos.length/3;
  assert.ok(Math.max(...before.slice(0,skeleton))<Math.min(...before.slice(skeleton)));
  assert.ok(Math.max(...before)<Math.min(...times(arm.fur)));
  assert.ok(part(2).repair.clock.value>part(4).repair.clock.value);
  assert.ok(part(4).repair.clock.value>part(6).repair.clock.value);
  view.advanceGrowth(.9);
  const snapshot=JSON.parse(JSON.stringify(view.repairing()));
  const friend=new ApeView(new Scene(),new Ape(asset,1),true);
  friend.regrow(snapshot.grow,snapshot.age);
  assert.deepEqual(times(friend.parts.get(6).fur),times(part(6).fur));
  assert.equal(friend.parts.get(4).repair.clock.value,part(4).repair.clock.value);
  view.advanceGrowth(DURATION-.86);
  assert.equal(part(2).repair,null);
  assert.ok(part(6).repair);
  view.advanceGrowth(1);
  assert.equal(view.repairing(),undefined);
  assert.equal(part(6).gore,null);
  assert.equal(part(2).fur.geometry,normals.parts.get(2).fur.geometry);
  assert.equal(part(6).fur.material,normals.parts.get(6).fur.material);
  for (const v of [view,normals,friend]) v.dispose();
});

test('healing an open chest keeps remaining organs and skin, and restores the missing layers',()=>{
  const old=new Ape(asset,1);
  for (const name of [null,'ribs','heart']) old.apply({t:name?'item':'flap',b:0,id:old.next,name});
  const view=healing(old), torso=view.parts.get(0);
  assert.deepEqual(view.growth.plan.map(o=>o.b),[0]);
  assert.ok(torso.repair.region.inside.includes('lungL'));
  assert.ok(!torso.repair.region.inside.includes('heart'));
  assert.ok(times(torso.fur).some(t=>t<0) && times(torso.fur).some(t=>t>1));
  assert.ok(times(torso.gore).some(t=>t<0) && times(torso.gore).some(t=>t>=0));
  assert.ok(torso.gore.morphTargetDictionary.pulse!=null);
  view.advanceGrowth(4);
  assert.equal(torso.gore,null);
  view.dispose();
});

test('a sliced arm only replaces the missing side, and new damage supersedes that repair',()=>{
  const old=new Ape(asset,5);
  assert.ok(old.apply({t:'slice',b:2,id:8,n:[0,1,0],d:.18}));
  const view=healing(old), arm=view.parts.get(2);
  assert.ok(times(arm.fur).some(t=>t<0) && times(arm.fur).some(t=>t>0));
  const hit={t:'wound',b:2,k:1,p:[.19,.25,0],r:.05};
  view.changed(hit,view.model.apply(hit));
  assert.equal(arm.repair,null);
  assert.equal(arm.gore,null);
  view.advanceGrowth(5);
  assert.equal(arm.fur.material.userData.n.value,1);
  view.dispose();
});

test('headless players recover without replacing healthy hands and finger tracking survives repairs',()=>{
  for (const shape of [0,ROBOT,FLESHY,GIGA,THRAGG]) {
    const old=new Ape(asset,1,0,shape);
    old.apply({t:'tear',j:0});
    old.apply({t:'pop',b:6,id:old.next});
    const view=healing(old), hand=view.parts.get(6);
    assert.ok(view.parts.get(1).repair);
    assert.ok(!view.parts.get(7).repair);
    assert.ok(hand.repair);
    const original=view.model.body(6).meshes.map(m=>m.geo.pos.slice());
    for(const dt of [.25,4]) {
      view.advanceGrowth(dt);
      view.fingers(hand,view.model.body(6),[.15,.6,.9]);
      assert.ok(hand.fur.geometry.attributes.position.array.every(Number.isFinite));
    }
    assert.equal(hand.gore,null);
    view.model.body(6).meshes.forEach((m,i)=>assert.deepEqual(m.geo.pos,original[i]));
    view.dispose();
  }
});
