// Mini Fleshy uses the avatar's existing hand poses. Only the choice of
// shoulder, hand or ground travels with the player.
import * as T from '../vendor/three.module.js';
import { FLESHY, GIGA, jointsFor } from './ape.js';
import { toBuffer, furOf } from './apeview.js';
import { mergeGeometry } from './slice.js';
import { headUp, squeeze, coarse } from './closet.js';
import { Skin } from './bake.js';
import { faceTargets } from './mood.js';
import { Fingers } from './fingers.js';

const V = (...v) => new T.Vector3(...v), Q = () => new T.Quaternion();
const { sin, cos, PI } = Math, TURN = 7, UP=V(0,1,0);
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(x,b));
const ease=(rate,dt)=>1-Math.exp(-rate*dt);
const smooth=t=>t*t*(3-2*t);
const angle=(from,to,k)=>from+k*Math.atan2(sin(to-from),cos(to-from));
export const MINI = { size:.30, far:5, reach:.164, down:.19 };
const ACTS = ['sit', 'bounce', 'sit', 'look', 'spin', 'sit', 'wave', 'look', 'rock', 'sit'];
export const actAt = (secs, n) => { const k = Math.floor(secs / TURN) + n * 7; return ACTS[Math.abs(Math.imul(k, 2654435761) >> 8) % ACTS.length]; };

const bits=new WeakMap();
function pieces(asset) {
  if (bits.has(asset)) return bits.get(asset);
  const skin=Object.values(asset.shapes?.[FLESHY] || asset.meshes).filter(m=>m.fur && !/_inner$/.test(m.name));
  const forPart=name=>skin.filter(m=>m.part===name);
  const joint=name=>V(...jointsFor(0).find(j=>j.name===name).anchor);
  const make=(name,pivot)=>{
    const geo=coarse(mergeGeometry(forPart(name).map(m=>squeeze(m,false))),.007);
    const g=toBuffer(geo);
    g.translate(-pivot.x,-pivot.y,-pivot.z);
    return {g,pivot};
  };
  // The iris shader reads the original eye's XY after blinking. Transform the
  // mesh around its neck, leaving those coordinates and the lid targets intact.
  const head=forPart('Head'), neck=joint('neck');
  const out={
    body:make('Body',V()),
    head:{g:faceTargets(toBuffer(mergeGeometry(head.map(m=>m.geo))),head),
      pivot:headUp(neck.clone(),'Head'), offset:neck.multiplyScalar(-1.34)}
  };
  for (const side of ['L','R']) {
    out['up'+side]=make('UpperArm'+side,headUp(joint('shoulder'+side),'UpperArm'));
    out['low'+side]=make('Forearm'+side,headUp(joint('elbow'+side),'Forearm'));
    // Bake one closed pose. Each miniature blends its own grip independently.
    const name='Hand'+side, pivot=headUp(joint('wrist'+side),name);
    const raw=mergeGeometry(forPart(name).map(m=>m.geo));
    const closed=toBuffer({...raw,pos:raw.pos.slice(),nor:raw.nor.slice()});
    new Fingers(closed,side==='L'?1:-1,{thumb:asset.thumb}).set([1,.94,.95]);
    const small=pos=>squeeze({geo:{pos},part:name}).pos;
    const g=toBuffer({...raw,pos:small(raw.pos),nor:raw.nor.slice()});
    g.translate(-pivot.x,-pivot.y,-pivot.z);
    const curl=new T.BufferAttribute(small(closed.attributes.position.array),3);
    curl.applyMatrix4(new T.Matrix4().makeTranslation(-pivot.x,-pivot.y,-pivot.z));
    g.morphAttributes.position=[curl];
    g.morphAttributes.normal=[closed.attributes.normal];
    out['paw'+side]={g,pivot};
  }
  out.body.g.computeBoundingBox();
  out.low=out.body.g.boundingBox.min.y;
  bits.set(asset,out);
  return out;
}

let count=0;
const seats=new WeakMap();
const palm=(hand,i)=>V(i ? -1 : 1,0,0).applyQuaternion(hand.q);
const gripPoint=(hand,i)=>V(i ? -.032 : .032,0,-.027).applyQuaternion(hand.q).add(hand.p);
const fingertip=(hand,i)=>V(i ? .012 : -.012,.026,-.117).applyQuaternion(hand.q).add(hand.p);

export class Mini {
  constructor(asset) {
    const P=pieces(asset), mat=furOf(0,asset.shapes?.[FLESHY] ? FLESHY : 0);
    const part=(key,parent,from=V())=>{
      const {g,pivot,offset}=P[key], group=new T.Group(), m=new T.Mesh(g,mat);
      group.position.copy(pivot).sub(from);
      if (offset) { m.position.copy(offset); m.scale.setScalar(1.34); }
      m.raycast=()=>{};
      group.add(m); parent.add(group);
      return group;
    };
    this.root=new T.Group();
    this.hips=new T.Group();
    this.root.add(this.hips); this.root.scale.setScalar(MINI.size);
    this.base=this.hips.position.y=-P.low;
    this.body=part('body',this.hips);
    this.head=part('head',this.hips); this.neck=this.head.position.y;
    this.up=['L','R'].map(s=>part('up'+s,this.hips));
    this.low=['L','R'].map((s,i)=>part('low'+s,this.up[i],P['up'+s].pivot));
    this.paw=['L','R'].map((s,i)=>part('paw'+s,this.low[i],P['low'+s].pivot));
    this.n=count++%50; this.t=Math.random()*9; this.hi=0; this.met=false;
    this.face=0; this.act='sit'; this.blinkIn=.85+Math.random()*3;
    this.hand=-1; this.following=false; this.hanging=false;
    this.closed=[false,false]; this.cling=0; this.hang=0; this.swing=0; this.velocity=0;
    this.speed=0; this.stride=0; this.path=[]; this.seat=V();
  }

  sit(asset,shape) {
    if (!seats.has(asset)) seats.set(asset,new Map());
    const list=seats.get(asset);
    if (!list.has(shape)) {
      const x=shape===GIGA ? .215 : .152;
      const L=Object.values(asset.shapes?.[shape] || asset.meshes).filter(m=>/^(Body|UpperArmL)$/.test(m.part) && m.fur);
      const s=new Skin(L), o=V(x,.20,0);
      let top=0;
      for (const dx of [-.02,0,.02]) top=Math.max(top,s.out(o.clone().add(V(dx,0,0)),UP.clone()));
      list.set(shape,V(x,.20+(top||.15)-.006,0));
    }
    this.seat.copy(list.get(shape));
    if (this.hand<0 && !this.following) this.root.position.copy(this.seat);
  }

  curl() { return this.hanging ? [.05,0,.59] : [0,0,.09]; }

  shoulder() { return this.root.parent.localToWorld(this.seat.clone()); }

  // An actual change of destination starts one short, eased hop. Repeated
  // network poses do not restart it. A ground companion stays down on warps.
  move(hand=-1,following=false) {
    if (this.hand===hand && this.following===following) return;
    this.start=this.root.getWorldPosition(V());
    this.startQ=this.root.getWorldQuaternion(Q());
    this.travel=0; this.hand=hand; this.following=following;
    if (hand>=0) this.cling=1-hand;
    this.hanging=false; this.leftSeat=false; this.lastTip=null; this.velocity=0; this.swing=0;
    this.path.length=0; this.speed=0; this.floorPos=null; this.stuck=0;
  }

  // Grip to lift. An open palm carries him, so letting go in midair is safe.
  // Lowering him to the ground with an open hand or releasing there sets him down.
  grip(hands,squeezed,free,floor) {
    const on=squeezed.map((v,i)=>v&&!this.closed[i]);
    this.closed=[...squeezed];
    if (this.hand<0) {
      if (!on.some(Boolean)) return -1;
      const centre=this.body.localToWorld(V(0,.32,0));
      for (const i of [0,1]) if (on[i] && free[i] &&
          Math.min(centre.distanceTo(gripPoint(hands[i],i)),centre.distanceTo(hands[i].p))<MINI.reach) {
        this.move(i);
        return i;
      }
    } else {
      const i=this.hand, p=hands[i].p;
      if (!free[i]) { this.move(); return -1; }
      if (this.travel<.24) return -1;
      const near=p.distanceTo(this.shoulder())<.155;
      if (!near) this.leftSeat=true;
      if (near && !squeezed[i] && this.leftSeat) { this.move(); return i; }
      if (!squeezed[i]) {
        const y=floor(p);
        if (y!=null && p.y-y<MINI.down && p.y>=y-.08) { this.move(-1,true); return i; }
      }
    }
    return -1;
  }

  // Follow the route taken by the player around corners, not a fixed offset
  // from their head. A short forward ray stops a hop cutting through a wall.
  walk(dt,{head,floor,wall}) {
    const owner=head.p, trail=this.path;
    if (!this.floorPos || this.floorPos.distanceTo(owner)>MINI.far || this.stuck>.85) {
      const point=this.floorPos ? owner.clone() : this.start.clone();
      if (point.distanceTo(owner)>4 || point.distanceTo(owner)<.35) {
        point.copy(owner).add(V(.35,0,-.48).applyQuaternion(head.q));
      }
      const y=floor(point) ?? floor(owner);
      if (y==null) return this.floorPos || this.start;
      this.floorPos=point; point.y=y; trail.length=0;
      this.stuck=0; this.speed=0;
    }
    const pos=this.floorPos;
    if (!trail.length || trail.at(-1).distanceToSquared(owner)>.026) {
      trail.push(owner.clone());
      if (trail.length>34) trail.shift();
    }
    const flat=p=>Math.hypot(p.x-pos.x,p.z-pos.z);
    while (trail.length>1 && flat(trail[0])<.16) trail.shift();
    const goal=trail[0], gap=flat(goal), distance=flat(owner);
    const speed=distance>.52 || trail.length>5 ? clamp((distance-.4)*3.4+.08*trail.length,.45,5.6) : 0;
    this.speed+=(speed-this.speed)*ease(10,dt);
    const step=Math.min(gap,this.speed*dt);
    if (step>.0001) {
      const dir=V(goal.x-pos.x,0,goal.z-pos.z).normalize();
      if (wall?.(pos.clone().add(V(0,.19,0)),dir,step+.04)) {
        this.stuck+=dt;
      } else {
        const next=pos.clone().addScaledVector(dir,step), y=floor(next);
        if (y!=null && y-pos.y<.235 && y-pos.y>-.85) {
          pos.x=next.x; pos.z=next.z; pos.y+=(y-pos.y)*ease(27,dt);
          this.stride+=step*15; this.stuck=0;
        } else this.stuck+=dt;
      }
    }
    return pos;
  }

  locate(dt,ctx) {
    const parent=this.root.parent, {head,hands}=ctx, i=this.hand;
    let target, turn=Q();
    if (i>=0) {
      const h=hands[i], normal=palm(h,i);
      this.hanging=normal.y<(this.hanging ? .10 : -.27);
      const tip=fingertip(h,i);
      // A damped pendulum reacts to lateral hand movement and settles under gravity.
      const side=V(1,0,0).applyQuaternion(head.q);
      if (this.lastTip) this.velocity+=clamp(side.dot(this.lastTip.sub(tip))*18,-.9,.9);
      this.lastTip=tip.clone();
      this.velocity=(this.velocity-47*this.swing*dt)*Math.exp(-6*dt);
      this.swing=clamp(this.swing+this.velocity*dt,-.45,.45);
      this.hang+=(+this.hanging-this.hang)*ease(17,dt);
      target=gripPoint(h,i).lerp(tip,this.hang);
    } else {
      this.hang*=Math.exp(-18*dt);
      target=this.following ? this.walk(dt,ctx).clone() : this.shoulder();
    }
    if (i>=0 || this.following) {
      const d=head.p.clone().sub(target);
      if (d.x*d.x+d.z*d.z>.001) {
        const yaw=Math.atan2(d.x,d.z);
        this.yaw=this.yaw==null || this.travel===0 ? yaw : angle(this.yaw,yaw,ease(16,dt));
      }
      turn.setFromAxisAngle(UP,this.yaw||0);
    } else turn=parent.getWorldQuaternion(turn);
    this.travel=(this.travel||0)+dt;
    if (this.start && this.travel<.23 && target.distanceTo(this.start)<2.5) {
      const k=smooth(this.travel/.23);
      target.lerp(this.start,1-k); target.y+=sin(k*PI)*.045;
      turn.slerp(this.startQ,1-k);
    }
    this.root.position.copy(parent.worldToLocal(target));
    this.root.quaternion.copy(parent.getWorldQuaternion(Q()).invert().multiply(turn));
  }

  tick(dt,greet=null,ctx=null) {
    if (ctx && this.root.parent) this.locate(dt,ctx);
    this.t+=dt;
    const now=Date.now()/1000, s=sin, t=this.t, phase=t*6.1;
    const who=greet?.(this.root.getWorldPosition(V())) || null;
    if (who && !this.met) this.hi=3.2;
    this.met=!!who; this.hi=Math.max(0,this.hi-dt);
    let act=actAt(now,this.n);
    if (this.hand>=0) act=this.hanging ? 'hang' : 'palm';
    else if (this.following) act=this.speed>.1 ? 'run' : who ? 'wave' : 'wait';
    else if (this.hi>0 || (who && act==='look')) act='wave';
    else if (act==='wave' && !who) act='bounce';
    this.act=act;
    const look=(this.hand>=0 || this.following && act!=='wave') ? ctx?.head.p : who;
    let yaw=0, pitch=0;
    if (look) {
      const l=this.root.worldToLocal(look.clone()).sub(V(0,.5,0));
      yaw=clamp(Math.atan2(l.x,l.z),-1.62,1.62);
      pitch=clamp(-Math.atan2(l.y,Math.hypot(l.x,l.z)),-.68,.47);
    } else if (act==='look') yaw=s(t*1.3)*.97;
    this.face=angle(this.face,yaw*.64,ease(5.7,dt));
    let rise=.006*s(t*3.3), roll=.028*s(t*2.3), lean=.024*s(t*1.7), turn=this.face;
    let nod=.048*s(t*2.1), tilt=.06*s(t*1.42), grip=.1;
    // Upper arm lift and swing, elbow bend and twist, then the wrist.
    const arms=[[.22,-.24,-.14,-.55,0],[.22,-.24,-.14,-.55,0]];
    if (act==='bounce') {
      const beat=.5-.5*cos(phase*2);
      rise+=beat*.09; roll+=s(phase)*.17; nod+=s(phase*2-.5)*.13;
      for (const i of [0,1]) arms[i]=[1.05+(i?-1:1)*s(phase)*.72,-.16,.27,-.45,s(phase-.6)*.4];
    } else if (act==='spin') {
      const k=now/TURN%1;
      turn+=smooth(k)*4*PI; rise+=.045*s(phase)**2;
      arms[0]=[1.33,.21,.42,-.06,.28]; arms[1]=[1.33,-.21,.42,-.1,-.28];
    } else if (act==='rock') {
      roll+=s(phase)*.27; nod+=s(phase*2)*.16;
      for (const i of [0,1]) arms[i]=[.45,(i?-1:1)*s(phase)*.8,.15,-.43,.14];
    } else if (act==='wave') {
      arms[1]=[1.93+.12*s(phase),-.22,.49*s(10*t),-.14,.43*s(10*t-.55)];
      tilt+=.135; rise+=.017*s(phase)**2;
    } else if (act==='run') {
      const a=this.stride, k=clamp(this.speed/.75);
      rise+=k*(.053+.10*s(a)**2); lean+=k*.26; roll+=k*.13*s(a);
      nod+=k*.095*cos(2*a-.6);
      for (const i of [0,1]) {
        const swing=s(a+i*PI);
        arms[i]=[.19,-.09+.77*swing,-.22,-.36-.62*Math.max(0,swing),.17*swing];
      }
    } else if (act==='palm') {
      roll+=this.swing*.38; tilt+=.09*s(t*3.6);
      for (const i of [0,1]) arms[i]=[.2,-.47,-.3,-.61+.13*s(t*4+i),-.28];
    } else if (act==='hang') {
      roll+=this.swing+.10*s(t*4); grip=.76;
      const side=this.cling ? -1 : 1;
      arms[this.cling]=[2.20,-.13,.37,.30,side*.28];
      arms[1-this.cling]=[.43+.28*s(t*4),-.26-.24*s(t*3.3),.25,-.19,side*.45*s(t*4.1)];
      tilt-=side*.13;
    }
    const k=ease(13,dt), to=(o,key,goal,rate=k)=>{ o[key]+=(goal-o[key])*rate; };
    const hips=this.hips;
    this.height=this.height==null ? this.base : this.height+(this.base+rise-this.height)*k;
    hips.rotation.y=angle(hips.rotation.y,turn,k);
    to(hips.rotation,'x',lean); to(hips.rotation,'z',roll);
    to(this.head.rotation,'x',pitch+nod,ease(9,dt)); to(this.head.rotation,'z',tilt);
    to(this.head.rotation,'y',yaw*.36+.05*s(t*1.81));
    this.body.scale.y=1+.022*s(t*3.3)-rise*.17;
    this.head.position.y=this.neck+.008*s(t*3.3);
    this.blinkIn-=dt;
    const face=this.head.children[0], keys=face.morphTargetDictionary;
    if (keys?.blink!=null) face.morphTargetInfluences[keys.blink]=smooth(clamp(1-Math.abs(this.blinkIn)/.093));
    if (keys?.jaw!=null) face.morphTargetInfluences[keys.jaw]=.045+.16*(act==='wave'||act==='hang' ? 1 : 0)*s(phase)**2;
    if (this.blinkIn<-.1) this.blinkIn=1.8+Math.random()*3.5;
    for (const i of [0,1]) {
      const side=i?-1:1, [lift,swing,bend,twist,wrist]=arms[i];
      to(this.up[i].rotation,'z',side*lift); to(this.up[i].rotation,'x',swing);
      to(this.low[i].rotation,'z',side*bend); to(this.low[i].rotation,'x',twist);
      to(this.paw[i].rotation,'z',wrist,ease(10,dt));
      this.paw[i].scale.setScalar(i===this.cling ? 1+.32*this.hang : 1);
      to(this.paw[i].children[0].morphTargetInfluences,0,i===this.cling ? grip : .1);
    }
    hips.position.set(0,this.height,0);
    if (this.hang>.001) {
      // Pin the curled paw to the player's index finger, even as the torso swings.
      const anchor=this.root.worldToLocal(this.paw[this.cling].localToWorld(V(0,-.023,.024)));
      hips.position.addScaledVector(anchor,-this.hang);
    }
  }
}
