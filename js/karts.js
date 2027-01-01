// Link the garage, driving rig and the host's race simulation.
import * as T from '../vendor/three.module.js';
import { AREA } from './areas.js';
import { TRACKS, advance, placeKart, COAST, COUNTDOWN, trackFor } from './kartplan.js';
import { KartLeague } from './kartleague.js';
import { buildCircuit, V } from './kartart.js';
import { garage, dashboard, status } from './kartui.js';

const up=V(0,1,0), right=V(1,0,0);
const clockKey=m=>m.phase+' '+m.drivers.filter(d=>d.mode!=='free').length;
const mine=(m,id)=>m?.drivers.find(d=>d.id===id);
const rest=()=>({squeeze:1,trigger:1,thumb:true});

// The motor follows the rear wheels. All nodes are released on dismount.
function engine(sound) {
  const c=sound.c;
  if(!c) return;
  const motor=c.createOscillator(), motorGain=c.createGain(), filter=c.createBiquadFilter();
  motor.type='sawtooth'; filter.type='lowpass'; motorGain.gain.value=0;
  motor.connect(filter).connect(motorGain).connect(sound.out); motor.start();
  const skid=c.createBufferSource(), tires=c.createGain(), squeal=c.createBiquadFilter();
  skid.buffer=sound.noise; skid.loop=true; squeal.type='bandpass'; squeal.Q.value=5; tires.gain.value=0;
  skid.connect(squeal).connect(tires).connect(sound.out); skid.start();
  const target=(p,v)=>p.setTargetAtTime(v,c.currentTime,.043);
  return {
    tick(k) {
      const v=Math.abs(k.v);
      target(motor.frequency,46+v*4+(v%7)*6+(k.boost?38:0)); target(filter.frequency,128+v*26);
      target(motorGain.gain,.041+.002*v); target(squeal.frequency,950+36*v); target(tires.gain,k.skid?.38:0);
    },
    stop() { target(motorGain.gain,0); target(tires.gain,0); motor.stop(c.currentTime+.2); skid.stop(c.currentTime+.2); }
  };
}

export class KartClub {
  constructor(arena) {
    this.arena=arena; this.g=arena.g; this.news=new Map(); this.view='chase';
    this.eye=V(); this.gaze=new T.Quaternion();
  }
  build(key) {
    const {scene,phys}=this.g;
    return key==='karts'?garage(scene,phys,this):buildCircuit(scene,phys,trackFor(key));
  }
  get board() { return this.arena.area==='karts'?this.arena.places.karts.board:null; }
  get chase() { return !!this.track && !this.g.input.vr && this.view==='chase'; }
  reset() {
    const {net}=this.g;
    if(this.track) { this.stop(); this.arena.to('karts'); }
    this.pending=null; this.news.clear(); this.board?.later();
    this.league=net.role==='client'?null:new KartLeague((m,event)=>{
      if(event) { net.cast(m); this.hear(m); }
      else if(net.role==='host') {
        // Only drivers on this circuit need its continuous updates.
        for(const d of m.drivers) if(d.id!==net.me && !(net.peers.get(d.id)?.c.dataChannel?.bufferedAmount>60000)) net.tell(d.id,m);
      }
    });
  }
  ask(id,msg) {
    if(!this.league) return;
    const why=this.league.ask(id,msg);
    if(!why) return;
    const {net}=this.g, m={t:'kart',map:msg.map,why};
    if(id===net.me) this.hear(m); else net.tell(id,m);
  }
  send(action,more={},t=this.track) {
    if(t) this.arena.ask('kart',{map:t.key,do:action,...more});
  }
  join(t,mode) {
    if(this.pending || this.g.limp() || this.g.carry.of(this.g.net.me)) return;
    this.pending=t; this.timeout=5;
    this.send('join',{mode},t);
  }
  stop() {
    this.track=this.pending=this.driver=this.current=this.predicted=null;
    this.audio?.stop(); this.audio=null;
    if(this.dash) this.dash.panel.visible=false;
    this.g.input.keys.clear(); this.g.input.roll=[0,0];
  }
  leaving(key) {
    const old=this.track || this.pending;
    if(!old || key===old.key) return;
    this.stop(); this.send('leave',{},old);
  }
  leave() { this.arena.to('karts'); }
  hear(m) {
    const t=trackFor(m.map), {net,say,sound,input}=this.g;
    if(!t) return;
    if(m.why) { this.pending=null; say(m.why,2); sound.play('deny'); return; }
    if(!Array.isArray(m.drivers) || m.drivers.length>20 || !m.drivers.every(d=>d && Number.isInteger(d.id) && d.k && Number.isFinite(d.k.s) && Number.isFinite(d.k.u) && Number.isFinite(d.k.v))) return;
    const prev=this.news.get(m.map);
    if(!prev || clockKey(prev)!==clockKey(m)) this.arena.places.karts?.board.later();
    this.news.set(m.map,m);
    const d=mine(m,net.me);
    if(!d) {
      if(this.track===t) { this.stop(); this.arena.to('karts'); }
      return;
    }
    if(this.pending===t) {
      this.pending=null; this.track=t; this.current=null; this.predicted=null; this.lastLight=null;
      this.next=0; this.control=COAST; this.lastHit=this.lastBoost=false;
      this.g.pockets().clear();
      if(this.arena.area!==t.key) this.arena.to(t.key);
      this.dash ||= dashboard(this.g.scene);
      this.neutral=this.g.local.head.p.clone();
      this.facing=this.g.input.turn-this.arena.places[t.key].spawn().yaw;
      input.keys.clear(); this.g.loco.events.length=0;
    }
    if(this.track!==t) return;
    this.age=0;
    if(net.role==='client' && (!this.predicted || this.driver?.mode!==d.mode || Math.abs(this.predicted.s-d.k.s)>5)) this.predicted={...d.k};
    this.driver=d;
  }
  action(key) {
    const d=this.driver;
    if(!d) return;
    if(key==='KeyX' || key==='KeyM') this.leave();
    else if(key==='Enter' || key==='NumpadEnter') {
      if(d.mode==='free') this.join(this.track,'grid');
      else if(d.mode==='grid') this.send('start');
    } else if(key==='KeyR') this.send('recover');
    else if(key==='KeyV') this.view=this.view==='chase'?'seat':'chase';
  }
  xr(menu,go,reset) {
    const {input}=this.g;
    if(menu && !input.menuDown) this.action('KeyX');
    else if(go && !input.healDown) this.action('Enter');
    else if(reset && !this.resetDown) this.action('KeyR');
    input.menuDown=menu; input.healDown=go; this.resetDown=reset;
  }
  read() {
    const {input}=this.g, keys=input.keys, key=(a,b)=>+(keys.has(a)||keys.has(b));
    if(input.away || input.wait || !input.playing) return COAST;
    if(input.vr) return {turn:input.fly[0],gas:(input.feel[1].trigger||0)-(input.feel[0].trigger||0),drift:input.squeeze.some(Boolean)};
    return {turn:key('KeyD','ArrowRight')-key('KeyA','ArrowLeft'),gas:key('KeyW','ArrowUp')-key('KeyS','ArrowDown'),drift:keys.has('Space')};
  }
  predict(dt,m,d) {
    this.age+=dt;
    if(m.phase!=='open') m.time+=dt;
    const k=this.predicted, target=d.k;
    if(d.mode==='race'||d.mode==='free') {
      if(this.age<.3) {
        advance(this.track,k,this.control,dt);
        advance(this.track,target,{gas:this.control.gas,turn:target.steer,drift:target.skid},dt);
        d.clock+=dt;
      }
      const blend=1-Math.exp(-dt*10);
      for(const a of ['s','u','a','slip','v']) k[a]+=(target[a]-k[a])*blend;
      k.hit=target.hit; k.boost=Math.max(k.boost,target.boost);
    } else Object.assign(k,target);
    return k;
  }
  // Seated pose is sent through the usual head and hands packets. Keep the
  // local HMD offset so leaning and looking around never turn the wheels.
  drive(dt,rig,camera) {
    const {net,input,me,loco,local}=this.g, t=this.track, vr=input.vr;
    const read=this.read();
    if((this.next-=dt)<=0 || read.drift!==this.control.drift || Math.abs(this.control.turn-read.turn)>.2 || Math.abs(this.control.gas-read.gas)>.2) {
      this.next=.05; this.control=read; this.send('control',read);
    }
    const m=this.league?this.league.meets.get(t.key).info():this.news.get(t.key);
    const d=mine(m,net.me);
    if(!d) {this.leave(); return;}
    const k=this.league?d.k:this.predict(dt,m,d);
    this.current=m; this.driver={...d,k};
    const p=placeKart(t,k), turn=new T.Quaternion().setFromAxisAngle(up,p.yaw);
    const seat=V(p.x,AREA[t.key]+.931,p.z).add(V(0,0,.112).applyQuaternion(turn));
    if(vr) {
      input.turn=p.yaw+this.facing;
      rig.quaternion.setFromAxisAngle(up,input.turn);
      rig.position.copy(seat).sub(this.neutral.clone().applyQuaternion(rig.quaternion));
      me.head.p.copy(local.head.p).applyQuaternion(rig.quaternion).add(rig.position);
      me.head.q.copy(rig.quaternion).multiply(local.head.q);
    } else {
      input.yaw=p.yaw; input.pitch=-.185; rig.quaternion.identity();
      local.head.q.setFromEuler(new T.Euler(input.pitch,p.yaw,0,'YXZ'));
      me.head.p.copy(seat); me.head.q.copy(local.head.q);
      rig.position.copy(seat).sub(local.head.p);
      camera.position.copy(local.head.p); camera.quaternion.copy(local.head.q);
      if(this.chase) {
        const yaw=p.yaw+k.slip*.8;
        camera.position.add(V(0,.98,2.82).applyAxisAngle(up,yaw));
        camera.quaternion.setFromEuler(new T.Euler(-.285,yaw,0,'YXZ'));
      }
    }
    loco.offset.copy(rig.position);
    rig.updateMatrixWorld(true);
    if(vr) { this.eye.copy(me.head.p); this.gaze.copy(me.head.q); }
    else { camera.getWorldPosition(this.eye); this.gaze.copy(camera.quaternion); }
    input.grip=[false,false]; input.feel=[rest(),rest()];
    me.hands.forEach((h,i)=>{
      const side=i?1:-1, wheelRotation=-k.steer*.72;
      h.p.set(side*.197,.024,0).applyAxisAngle(V(0,0,1),wheelRotation).applyAxisAngle(right,-.44)
        .add(V(0,.564,-.419)).applyQuaternion(turn).add(V(p.x,AREA[t.key],p.z));
      h.q.copy(turn).multiply(new T.Quaternion().setFromEuler(new T.Euler(.12,side*.08,wheelRotation+side*.77)));
      loco.hands[i].pos.copy(h.p);
    });
    this.audio ||= engine(this.g.sound); this.audio?.tick(k);
    if(k.hit && !this.lastHit) { this.g.sound.play('thump'); this.g.buzz(0,.75,120); this.g.buzz(1,.75,120); }
    if(k.boost && !this.lastBoost) { this.g.sound.play('go',null,.48); this.g.buzz(1,.38,110); }
    this.lastHit=k.hit; this.lastBoost=k.boost;
  }
  tick(dt) {
    const {net,players,input,me,sound,limp}=this.g, a=this.arena;
    if(this.pending && (this.timeout-=dt)<0) { const t=this.pending; this.pending=null; this.send('leave',{},t); this.g.say('COULD NOT REACH THE GRID',3); }
    if(a.area==='karts') {
      const room=a.places.karts;
      if(a.cool<0 && room.back.through(me.head.p)) { a.to('hub'); return ''; }
      const bay=[-3.35,0,3.35].findIndex((x,i)=>Math.hypot(me.head.p.x-x,me.head.p.z-(i===1?-2.11:.48))<1.44);
      const board=input.vr?input.squeeze.some(Boolean):input.keys.has('KeyE');
      if(bay>=0 && board && !this.wasBoard) this.join(TRACKS[bay],'free');
      this.wasBoard=board;
      return bay>=0?(input.vr?'GRIP':'E')+'  HOP IN    /    '+TRACKS[bay].title:'';
    }
    const t=this.track, m=this.current, d=this.driver;
    if(!t || !d || !m || m.map!==t.key) return '';
    if(limp() || this.g.carry.of(net.me)) { this.leave(); return ''; }
    const room=a.places[t.key];
    for(const [id,car] of room.models) if(!mine(m,id)) car.g.visible=false;
    for(const driver of m.drivers) {
      const own=driver.id===net.me, k=own?d.k:driver.k;
      const car=room.show(driver.id,driver.slot);
      car.update(t,k,dt);
      if(own) room.marks(k.skid?car:null);
      else {
        // Both the seat and its rider use the same interpolated remote pose.
        const h=players.get(driver.id)?.cur?.head?.p;
        if(h && Math.abs(h.y-room.floor)<2 && Math.hypot(h.x-car.g.position.x,h.z-car.g.position.z)<6) {
          car.g.position.x=h.x-.112*Math.sin(car.g.rotation.y);
          car.g.position.z=h.z-.112*Math.cos(car.g.rotation.y);
        }
      }
    }
    const count=m.phase==='count'?Math.max(1,Math.ceil(COUNTDOWN-m.time)):0;
    room.lights.forEach((o,i)=>o.material.color.setHex(!count?0x64ff94:i<=COUNTDOWN-count?0xff253d:0x311b2a));
    if(count!==this.lastLight && d.mode!=='free') {
      if(count) sound.play('click'); else if(this.lastLight) sound.play('go');
      this.lastLight=count;
    }
    this.dash.show(dt,this.g,t,m,d,this.eye,this.gaze);
    return status(m,d,id=>a.name(id),input.vr);
  }
}
