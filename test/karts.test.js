import test from 'node:test';
import assert from 'node:assert/strict';
import { AREA, areaAt } from '../js/areas.js';
import { TRACKS, GRID, COUNTDOWN, LAPS, angle, parked, drive, advance, controls, COAST } from '../js/kartplan.js';
import { KartLeague, standing, lap, classification } from '../js/kartleague.js';

const dt=1/72, gas={...COAST,gas:1};
const join=(map,mode='grid')=>({do:'join',mode,map});
const sun=TRACKS[0].key;
function run(l,seconds) { for(let i=0;i<Math.round(seconds/dt);i++) l.step(dt); }
const create=()=>new KartLeague(()=>{});

test('all three driving surfaces loop smoothly in distinct maps with enough clearance for the barriers',()=>{
  assert.deepEqual(TRACKS.map(t=>t.level),['EASY','MEDIUM','HARD']);
  assert.equal(areaAt(AREA.karts+1),'karts');
  for(const t of TRACKS) {
    assert.equal(areaAt(AREA[t.key]+1),t.key);
    assert.deepEqual(t.at(0),t.at(t.length));
    for(let i=0;i<t.length;i+=.4) {
      const p=t.at(i), q=t.at(i+.4);
      assert.ok(Math.abs(angle(p.yaw-q.yaw))*(t.width+1.24)<.4,'no reversed curbs');
      assert.ok(Math.hypot(p.x-q.x,p.z-q.z)<.43);
      assert.ok(Math.hypot(p.x,p.z)<125);
    }
  }
  assert.ok(TRACKS[0].length<TRACKS[1].length && TRACKS[1].length<TRACKS[2].length);
});

test('a powered slide turns the rear axle out, charges boost, then speeds up on release',()=>{
  const k=parked(0), t=TRACKS[0];
  advance(t,k,gas,1.25);
  advance(t,k,{...gas,turn:.82,drift:true},.58);
  assert.ok(k.skid && k.charge>.46 && k.slip>.25);
  const before=k.v;
  advance(t,k,gas,.14);
  assert.ok(!k.skid && k.boost>0 && k.charge===0 && k.v>before);
  const slow=parked(0); advance(t,slow,{gas:0,turn:1,drift:true},.5);
  advance(t,slow,COAST,.1); assert.equal(slow.boost,0);
});

test('pad, barriers, brake and reverse all affect speed',()=>{
  const t=TRACKS[1], k=parked(0), [s,u]=t.pads[0];
  Object.assign(k,{s,u,v:14}); drive(t,k,gas,dt); assert.ok(k.boost>1);
  Object.assign(k,{u:t.width+.63,a:1});
  drive(t,k,gas,dt); assert.ok(k.hit>0 && k.u<=t.width+.64 && k.v<10 && !k.boost);
  advance(t,k,{...COAST,gas:-1},1.8);
  assert.ok(k.v<0 && k.v>=-6);
});

test('host only accepts clamped controls for the sender and their chosen track',()=>{
  const l=create(); l.ask(1,join(sun,'free'));
  const d=l.find(1).drivers.get(1);
  assert.equal(controls({gas:1,turn:NaN,drift:true}),null);
  assert.deepEqual(controls({gas:500,turn:-50,drift:false}),{...gas,turn:-1});
  for(const [id,map] of [[2,sun],[1,'neon'],[0,'constructor']])
    l.ask(id,{do:'control',map,...gas,id:1,v:600,s:2000});
  run(l,.6); assert.equal(d.k.v,0);
  l.ask(1,{do:'control',map:sun,...gas,s:Infinity,finish:1});
  run(l,.3); assert.ok(d.k.v>0 && !d.finish);
  run(l,3); assert.equal(d.k.v,0,'stale throttle released');
  const prev=d.k.s; l.ask(1,{do:'recover',map:sun}); assert.ok(d.k.s<prev);
});

test('separate race grids enforce capacity, lock at countdown and reopen after disconnects',()=>{
  const l=create();
  for(let i=0;i<GRID;i++) l.ask(i,join(sun));
  const m=l.find(0);
  assert.equal(new Set(m.list().map(d=>d.slot)).size,GRID);
  assert.equal(l.ask(8,join(sun)),'GRID FULL');
  l.ask(8,join('neon'));l.gone(1);l.ask(9,join(sun));
  assert.equal(l.find(9).drivers.get(9).slot,1);
  l.ask(8,{do:'start',map:sun}); assert.equal(m.phase,'open');
  l.ask(9,{do:'start',map:sun});
  assert.equal(l.ask(11,join(sun)),'RACE IN PROGRESS');
  l.ask(11,join(sun,'free')); assert.equal(l.find(11),m);
  l.ask(2,{do:'control',map:sun,...gas}); run(l,COUNTDOWN-.1);
  assert.equal(m.drivers.get(2).k.v,0);
  run(l,.3); assert.equal(m.phase,'run'); assert.ok(m.drivers.get(2).k.v>0);
  assert.equal(l.find(8).phase,'open');
  for(const d of m.grid()) l.gone(d.id);
  assert.equal(m.phase,'open'); assert.equal(m.drivers.size,1);
  l.ask(11,join(sun));assert.equal(m.grid().length,1);
});

test('reversing over the start or resetting cannot award extra laps',()=>{
  const l=create();l.ask(0,join(sun,'free'));
  const d=l.find(0).drivers.get(0);
  for(const g of [1,-1,1]) for(let i=0;i<13;i++) {
    l.ask(0,{...COAST,gas:g,do:'control',map:sun}); run(l,.13);
  }
  assert.equal(d.gate,1);assert.equal(d.best,0);
  assert.equal(lap(TRACKS[0],d.k),1);
});

function steer(t,k) {
  const p=t.at(k.s,k.u), q=t.at(k.s+Math.max(6,k.v*.55));
  const dir=angle(p.yaw-Math.atan2(p.x-q.x,p.z-q.z));
  const turn=Math.max(-1,Math.min(1,3.7*(dir-k.a)));
  return {turn,gas:Math.abs(angle(p.yaw-t.at(k.s+16).yaw))>1.04 && k.v>12?0:1,drift:Math.abs(turn)>.52 && k.v>9};
}
for(const t of TRACKS) test(t.title+' can be raced for three full laps using only driver inputs',()=>{
  const l=create(); l.ask(0,join(t.key));l.ask(1,join(t.key));
  const m=l.find(0); l.ask(1,{do:'start',map:t.key}); run(l,COUNTDOWN+.01);
  for(let i=0;i<180/dt && m.phase==='run';i++) {
    for(const d of m.drivers.values()) if(d.mode==='race' && (!d.id || i>120))
      l.ask(d.id,{do:'control',map:t.key,...steer(t,d.k)});
    l.step(dt);
  }
  const list=m.list();
  assert.equal(m.phase,'results');
  for(const d of list) {
    assert.ok(d.k.s>=LAPS*t.length && d.gate===LAPS+1);
    assert.ok(d.best>t.length/30 && d.finish>d.best*2);
  }
  assert.equal(standing(list,0),1); assert.equal(standing(list,1),2);
  assert.ok(list[0].finish<list[1].finish);
  run(l,11); assert.equal(m.phase,'open'); assert.equal(m.drivers.size,0);
});

test('a winner who gets out early keeps first place through the results',()=>{
  const l=create();
  l.ask(0,join(sun));l.ask(1,join(sun));
  const m=l.find(0);l.ask(0,{do:'start',map:sun});run(l,COUNTDOWN+.2);
  for(const id of [0,1]) {
    const d=m.drivers.get(id);
    d.gate=LAPS;d.k.s=m.track.length*LAPS-.18;d.k.v=14;
    run(l,.3);if(id===0) l.gone(0);
  }
  assert.equal(m.phase,'results');
  assert.deepEqual(classification(m.info()).map(d=>d.id),[0,1]);
  assert.ok(m.finishers[1].finish>m.finishers[0].finish);
});
