// The room host advances every kart. A peer can send controls for its own
// driver, never its position, elapsed time, lap count or finishing place.
import { TRACKS, LAPS, GRID, COUNTDOWN, parked, recover, controls, drive, COAST } from './kartplan.js';

export const racing = d => d.mode==='race' || d.mode==='done';
export const order = (a,b) => (a.finish || Infinity)-(b.finish || Infinity) || b.k.s-a.k.s || a.slot-b.slot;
const lineup = drivers => drivers.filter(d=>d.mode==='grid' || racing(d)).sort(order);
export const standing = (drivers,id) => lineup(drivers).findIndex(d=>d.id===id)+1;
// Keep a finisher's position when they return to the garage before friends.
export function classification(m) {
  return [...m.finishers,...m.drivers.filter(d=>d.mode!=='free' && !d.finish).sort(order)];
}
export const lap = (t,k) => Math.max(1,Math.min(LAPS,1+Math.floor(k.s/t.length)));

class Meet {
  constructor(track) {
    this.track=track; this.drivers=new Map();
    this.phase='open'; this.time=0; this.finishAt=0; this.heat=0; this.finishers=[];
  }
  list() { return [...this.drivers.values()]; }
  grid() { return lineup(this.list()); }
  info() {
    return {t:'kart',map:this.track.key,finishers:this.finishers.map(f=>({...f})),phase:this.phase,time:this.time,heat:this.heat,
      drivers:this.list().map(({id,mode,slot,k,finish,best,start,clock})=>({id,mode,slot,k:{...k},finish,best,start,clock}))};
  }
  change() {
    const grid=this.grid();
    if(!grid.length) { this.phase='open'; this.time=this.finishAt=0; this.finishers=[]; }
    else if(this.phase==='run' && grid.every(d=>d.finish)) { this.phase='results'; this.time=0; }
    this.dirty=true;
  }
  enter(id,mode) {
    if (mode==='grid' && this.phase!=='open') return 'RACE IN PROGRESS';
    const current=this.drivers.get(id);
    if (current && (mode!=='grid' || current.mode!=='free')) return 'ALREADY DRIVING';
    const used=new Set(this.grid().map(d=>d.slot));
    if (mode==='grid' && used.size>=GRID) return 'GRID FULL';
    let slot=0; while (used.has(slot)) slot++;
    if(mode==='free') slot=this.list().filter(d=>d.mode==='free').length%GRID;
    const k=parked(slot);
    if(mode==='free') { k.s=-8-Math.floor(slot/2)*3; k.u=(slot%2?1:-1)*(this.track.width-1.05); }
    this.drivers.set(id,{id,mode,slot,k,input:COAST,age:0,reset:0,finish:0,best:0,start:null,gate:0,clock:0});
    this.change();
    return null;
  }
  move(d,dt) {
    d.age+=dt; d.clock+=dt; d.reset=Math.max(0,d.reset-dt);
    const k=d.k, len=this.track.length;
    const before=k.s;
    drive(this.track,k,d.age>.6?COAST:d.input,dt);
    if (k.s>=len*d.gate && k.s>before) {
      const now=d.clock-dt*(k.s-len*d.gate)/(k.s-before);
      if (d.start!==null) d.best=d.best?Math.min(d.best,now-d.start):now-d.start;
      d.start=now;
      if (d.mode==='race' && d.gate===LAPS) {
        d.finish=now; d.mode='done';
        this.finishers.push({id:d.id,finish:now,best:d.best});
        this.finishers.sort((a,b)=>a.finish-b.finish);
        k.v=k.charge=k.boost=k.slip=0; k.skid=false;
        if(!this.finishAt) this.finishAt=this.time;
        this.change();
      }
      d.gate++;
    }
  }
  // Contact nudges both karts apart. Free drivers are ghosts during a race.
  bump() {
    const racers=this.list().filter(d=>d.mode==='race');
    for(let i=0;i<racers.length;i++) for(let j=0;j<i;j++) {
      const a=racers[i].k, b=racers[j].k, len=this.track.length;
      const ds=a.s-b.s-Math.round((a.s-b.s)/len)*len, du=a.u-b.u;
      if(Math.abs(ds)>=1.65 || Math.abs(du)>=1.17) continue;
      const edge=this.track.width+.52, shift=(du<0?-1:1)*.5*(1.18-Math.abs(du));
      a.u=Math.min(edge,Math.max(-edge,a.u+shift)); b.u=Math.min(edge,Math.max(-edge,b.u-shift));
      if ((a.v-b.v)*ds<0) { const impulse=(a.v-b.v)*.56; a.v-=impulse; b.v+=impulse; }
      a.hit=b.hit=.16;
    }
  }
  step(dt) {
    if (!this.drivers.size) return;
    if(this.phase!=='open') this.time+=dt;
    if(this.phase==='count' && this.time>=COUNTDOWN) {
      this.phase='run'; this.time=0; this.heat++;
      for (const d of this.grid()) { d.mode='race'; d.clock=0; }
      this.dirty=true;
    }
    for(const d of this.drivers.values()) if(d.mode==='race' || d.mode==='free') this.move(d,dt);
    if(this.phase==='run') {
      this.bump();
      if(this.time>360 || (this.finishAt && this.time-this.finishAt>45)) {
        for(const d of this.grid()) if(!d.finish) { d.mode='done'; d.k.v=d.k.boost=0; d.k.skid=false; }
        this.phase='results'; this.time=0; this.dirty=true;
      }
    } else if(this.phase==='results' && this.time>10) {
      for(const d of this.grid()) this.drivers.delete(d.id);
      this.change();
    }
  }
}

export class KartLeague {
  constructor(emit) {
    this.meets=new Map(TRACKS.map(t=>[t.key,new Meet(t)]));
    this.emit=emit; this.next=0;
  }
  snapshot() { return [...this.meets.values()].map(m=>m.info()); }
  find(id) { for (const m of this.meets.values()) if(m.drivers.has(id)) return m; }
  gone(id) {
    const m=this.find(id);
    if(m) { m.drivers.delete(id); m.change(); this.flush(m); }
  }
  flush(m) {
    if (!m.dirty) return;
    m.dirty=false;
    this.emit(m.info(),true);
  }
  ask(id,msg) {
    const m=this.meets.get(msg.map);
    if(!m) return;
    const d=m.drivers.get(id);
    if(msg.do==='join') {
      if(!['grid','free'].includes(msg.mode) || (!d && this.find(id))) return;
      const why=m.enter(id,msg.mode);
      if(why) return why;
    } else if (!d) return;
    else if (msg.do==='leave') return this.gone(id);
    else if (msg.do==='start' && d.mode==='grid' && m.phase==='open') {
      m.phase='count'; m.time=0; m.dirty=true;
    } else if(msg.do==='control') {
      const input=controls(msg);
      if(input) { d.input=input; d.age=0; }
    } else if (msg.do==='recover' && (d.mode==='race'||d.mode==='free') && !d.reset) {
      recover(d.k); d.reset=1; m.dirty=true;
    }
    this.flush(m);
  }
  step(dt) {
    this.next-=dt;
    for(const m of this.meets.values()) {
      m.step(dt);
      if(m.dirty) this.flush(m);
      else if(this.next<=0 && m.drivers.size) this.emit(m.info(),false);
    }
    if(this.next<=0) this.next=1/15;
  }
}
