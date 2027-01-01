// A lap is measured along the racing line. s stays unwrapped, including when
// reversing over the stripe. u is the distance to the right of that line.
import { CatmullRomCurve3, Vector3 } from '../vendor/three.module.js';

export const LAPS = 3, GRID = 6, COUNTDOWN = 4;
export const gridS = slot => -7-Math.floor(slot/2)*3.5;
const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
export const angle = a => Math.atan2(Math.sin(a), Math.cos(a));
const wrap = (i,n) => ((i % n) + n) % n;
const lerp = (a,b,t) => a + (b-a)*t;

function circuit(key, title, level, color, width, points, pads) {
  // Round off the sharpest apexes so both edges of the road stay smooth.
  const raw = new CatmullRomCurve3(points.map(([x,z]) => new Vector3(x,0,z)), true);
  raw.arcLengthDivisions=2400;
  const path=raw.getSpacedPoints(Math.round(raw.getLength()/2));
  path.pop();
  const curve=new CatmullRomCurve3(path.map((p,i) => {
    const avg=new Vector3();
    for(let j=-3;j<=3;j++) avg.addScaledVector(path[wrap(i+j,path.length)],(4-Math.abs(j))/16);
    return avg;
  }),true);
  curve.arcLengthDivisions = 2400;
  const length = curve.getLength(), n = Math.ceil(length*2);
  const line = curve.getSpacedPoints(n);
  for (let i=0; i<=n; i++) {
    const a=line[wrap(i-1,n)], b=line[(i+1)%n];
    line[i].yaw = Math.atan2(a.x-b.x,a.z-b.z);
  }
  function at(s,u=0) {
    const k=wrap(s,length)*n/length, i=Math.min(n-1,Math.floor(k)), t=k-i;
    const a=line[i], b=line[i+1], yaw=a.yaw+angle(b.yaw-a.yaw)*t;
    return {x:lerp(a.x,b.x,t)+u*Math.cos(yaw), z:lerp(a.z,b.z,t)-u*Math.sin(yaw), yaw};
  }
  return {key,title,level,color,width,length,at,line,pads:pads.map(([f,u])=>[f*length,u])};
}
export const TRACKS = [
  circuit('sunbay','SUNBAY CIRCUIT','EASY','#54efbb',6.2,[
    [0,40],[36,40],[63,30],[72,6],[66,-23],[42,-37],[10,-36],
    [-20,-31],[-49,-37],[-72,-18],[-72,12],[-53,35],[-30,40]
  ],[[.05,0],[.42,-1.9],[.84,1.9]]),
  circuit('copper','COPPER CANYON','MEDIUM','#ffb54c',5.4,[
    [0,53],[33,53],[63,51],[83,33],[78,14],[55,5],[42,-13],
    [48,-34],[32,-52],[7,-46],[-6,-22],[-22,-20],[-41,-45],[-68,-46],
    [-88,-21],[-83,4],[-59,12],[-41,34],[-28,51]
  ],[[.065,-1.8],[.34,1.8],[.61,0],[.89,-1.8]]),
  circuit('neon','NEON HEIGHTS','HARD','#ff628f',4.65,[
    [0,64],[41,64],[79,63],[98,43],[78,24],[42,25],[29,9],[47,-5],
    [85,-11],[97,-38],[78,-63],[44,-63],[20,-47],[14,-13],[-4,2],
    [-23,-11],[-24,-46],[-47,-64],[-77,-57],[-98,-30],[-79,-10],
    [-59,-9],[-45,6],[-60,21],[-89,24],[-95,49],[-69,64],[-36,64]
  ],[[.05,0],[.28,-1.5],[.45,1.5],[.68,0],[.93,-1.6]])
];
export const trackFor = key => TRACKS.find(t=>t.key===key);
export const parked = slot => ({
  s:gridS(slot), u:slot%2?1.28:-1.28, v:0, a:0, steer:0,
  slip:0, charge:0, boost:0, hit:0, skid:false, pad:0
});
export function placeKart(t,k) {
  const p=t.at(k.s,k.u);
  p.yaw-=k.a+k.slip;
  return p;
}
export function recover(k) {
  // No forward progress from a reset. Stop a short way back on the same lap.
  Object.assign(k,parked(0),{s:k.s-1.8,u:0});
}
export const COAST = Object.freeze({gas:0,turn:0,drift:false});
export function controls(m) {
  if (!Number.isFinite(m.gas) || !Number.isFinite(m.turn) || typeof m.drift!=='boolean') return null;
  return {gas:clamp(m.gas,-1,1),turn:clamp(m.turn,-1,1),drift:m.drift};
}
// Resolve the direction of travel separately from the rear axle's slide.
// The changing track tangent matters even with the steering held straight.
export function drive(t,k,input,dt) {
  const {gas,turn,drift}=input, v=k.v;
  k.steer=lerp(k.steer,turn,1-Math.exp(-dt*10));
  k.hit=Math.max(0,k.hit-dt); k.pad=Math.max(0,k.pad-dt);
  k.boost=Math.max(0,k.boost-dt);
  const skid=drift && v>6 && Math.abs(k.steer)>.18;
  if (skid) k.charge=Math.min(1.6,k.charge+dt*(.6+.6*Math.abs(k.steer)));
  else if (!drift || v<4) {
    if (!drift && k.charge>.46 && v>5) k.boost=Math.max(k.boost,.43+k.charge*.55);
    k.charge=0;
  }
  k.skid=skid;
  k.slip=lerp(k.slip,skid?.41*k.steer:0,1-Math.exp(-dt*6));
  const dirt=Math.abs(k.u)>t.width-.14, boosting=k.boost>0, cap=boosting?29:21;
  const force=gas*v<0?23*gas:gas*(gas<0?7:12);
  k.v=clamp(v+dt*(force+(boosting?16:0)-v*(.13+(dirt?1.7:0)+(skid?.19:0))-.018*v*Math.abs(v)), -6, Math.max(cap,v-11*dt));
  if (!gas && !boosting) k.v=Math.sign(k.v)*Math.max(0,Math.abs(k.v)-dt*2.6);
  const rate=(skid?2.08:1.52)*Math.min(1,Math.abs(k.v)*.16)*Math.sign(k.v);
  const a=k.a+dt*(rate*k.steer-k.a*(.29+(t.level==='EASY'?.24:0)));
  const yaw=t.at(k.s).yaw, bend=angle(yaw-t.at(k.s+1).yaw);
  // A slight steering assist makes the wide, beginner circuit forgiving.
  const assist=t.level==='EASY'?.44:t.level==='MEDIUM'?.19:.06;
  const ds=k.v*Math.cos(a)*dt/clamp(1-bend*k.u,.55,1.55);
  k.s+=ds; k.u+=k.v*Math.sin(a)*dt;
  k.a=clamp(a+angle(t.at(k.s).yaw-yaw)*(1-assist),-1.19,1.19);
  const edge=t.width+.64;
  if (Math.abs(k.u)>edge) {
    const side=Math.sign(k.u);
    k.u=edge*side;
    if (side*k.a*k.v>0) {
      if (!k.hit) k.v*=.61;
      k.a=-k.a*.32; k.boost=k.charge=0; k.hit=.35;
    }
  }
  if (!k.pad && k.v>0) for (const [s,u] of t.pads) {
    const d=wrap(k.s,t.length)-s;
    if (d>=0 && d<3.6 && Math.abs(k.u-u)<1.37) {
      k.boost=1.1; k.pad=1.4; break;
    }
  }
}
// All movement is integrated in small steps, including client prediction.
export function advance(t,k,input,dt) {
  const n=Math.ceil(dt*72);
  for(let i=0;i<n;i++) drive(t,k,input,dt/n);
}
