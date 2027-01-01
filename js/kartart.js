// Geometry is built in metres at local height zero. Static scenery is batched
// by material so the grandstands, curbs and landscape cost a few draws.
import * as T from '../vendor/three.module.js';
import { AREA, Solid, flat } from './areas.js';
import { rand } from './theme.js';
import { angle, placeKart, gridS } from './kartplan.js';

export const V=(...p)=>new T.Vector3(...p);
const C=c=>new T.Color(c), Q=(y=0,x=0,z=0)=>new T.Quaternion().setFromEuler(new T.Euler(x,y,z,'YXZ'));
const PI=Math.PI, TAU=PI*2;
const ink=0x12182b, rubber=0x12131b, silver=0xcad9df, white=0xfffbeb, red=0xff3545, cyan=0x62faff;
export const PAINT=[0xff394b,0x0dded2,0xffb725,0x8286ff,0xa0e94a,0xf369c9];
export function batch() {
  const s=new Solid(), cube=new T.BoxGeometry();
  const add=(geo,x,y,z,c,q)=>s.geo(geo,V(x,y,z),q,C(c));
  return {
    s,add,
    box(x,y,z,w,h,d,c,yaw=0,roll=0,pitch=0) {
      const p=V(x,y,z), q=Q(yaw,pitch,roll), scale=V(w,h,d), a=s.pos.length/3, color=C(c);
      const P=cube.attributes.position;
      for(let i=0;i<P.count;i++) s.v(V().fromBufferAttribute(P,i).multiply(scale).applyQuaternion(q).add(p),color);
      for(const i of cube.index.array) s.idx.push(a+i);
    },
    cyl(x,y,z,t,b,h,c,n=12,q) { add(new T.CylinderGeometry(t,b,h,n),x,y,z,c,q); },
    finish(g,lit=true) {
      const mesh=s.mesh(lit?flat({side:T.DoubleSide}):new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}));
      g.add(mesh); return mesh;
    }
  };
}
export function label(g,text,w,h,x,y,z,yaw=0,fg='#fffcef',bg='#10182a') {
  const c=document.createElement('canvas'); c.width=Math.round(w*144/h); c.height=144;
  const ctx=c.getContext('2d'); ctx.fillStyle=bg; ctx.fillRect(0,0,c.width,c.height);
  ctx.textAlign='center'; ctx.textBaseline='middle'; ctx.font='italic 1000 94px sans-serif';
  ctx.fillStyle=fg; ctx.fillText(text,c.width/2,76,c.width*.92);
  const t=new T.CanvasTexture(c); t.colorSpace=T.SRGBColorSpace; t.anisotropy=4;
  const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:t}));
  m.position.set(x,y,z); m.rotation.y=yaw; g.add(m); return m;
}
export function light(g,night=false) {
  const l=new T.DirectionalLight(night?0xdedaff:0xfff4dd,night?1.7:2.05);
  l.position.set(28,52,32);
  g.add(new T.HemisphereLight(night?0xb5ceff:0xfffcf6,night?0x9870bb:0x9da5c0,night?1.86:2.1),l,l.target);
}
export function vehicle(color,number) {
  const g=new T.Group(), b=batch(), {box,cyl}=b;
  // Tubular frame, twin side pods, two-tone nose, adjustable seat and spoiler.
  box(0,.155,0,.83,.105,1.42,ink); box(0,.245,.12,.59,.13,.69,0x242332);
  box(0,.475,.39,.56,.56,.105,ink,0,0,.12);
  box(0,.62,.445,.39,.18,.095,color,0,0,.12);
  box(0,.255,-.57,.46,.18,.48,color,0,0,-.18);
  box(0,.36,-.566,.15,.018,.47,white,0,0,-.18);
  box(0,.21,-.81,1.24,.155,.148,color); box(0,.135,-.805,1.29,.054,.16,ink);
  box(0,.166,.79,1.08,.13,.13,ink);
  box(0,.68,.66,1.12,.054,.218,color,0,0,.12); box(0,.652,.68,1.12,.036,.222,ink);
  for(const d of [-1,1]) {
    box(d*.45,.243,.025,.24,.218,.6,color);
    box(d*.45,.25,-.017,.244,.059,.59,white);
    box(d*.55,.695,.66,.047,.131,.261,ink);
    box(d*.29,.49,.66,.044,.376,.047,silver);
    box(d*.48,.291,-.82,.23,.025,.12,white);
    box(d*.265,.275,.746,.21,.048,.064,red);
    cyl(d*.16,.31,.756,.059,.057,.22,silver,12,Q(0,PI/2));
    cyl(d*.16,.31,.868,.041,.041,.011,rubber,12,Q(0,PI/2));
  }
  for(const z of [-.52,.52]) cyl(0,.174,z,.042,.042,1.12,silver,10,Q(0,0,PI/2));
  cyl(0,.362,-.486,.036,.036,.366,silver,10,Q(0,.39));
  b.finish(g);
  const tyres=[];
  for(const d of [-1,1]) for(const front of [true,false]) {
    const wheel=new T.Group(), w=batch(), r=front?.17:.191, q=Q(0,0,PI/2);
    w.cyl(0,0,0,r,r,.211,rubber,20,q);
    w.cyl(0,0,0,r*.72,r*.72,.215,0x354054,16,q);
    w.cyl(0,0,0,r*.55,r*.55,.225,color,12,q);
    w.cyl(0,0,0,.049,.049,.233,silver,6,q);
    for(let i=0;i<10;i++) w.box(0,Math.sin(i*PI/5)*r,Math.cos(i*PI/5)*r,.177,.02,.006,0x272a31,0,0,-i*PI/5);
    w.finish(wheel); wheel.position.set(.515*d,r,front?-.52:.52); g.add(wheel); tyres.push({wheel,front});
  }
  const column=new T.Group(), rim=new T.Group(), r=batch();
  column.position.set(0,.539,-.419); column.rotation.x=-.44;
  g.add(column); column.add(rim);
  r.add(new T.TorusGeometry(.199,.024,7,28),0,0,0,rubber);
  for(const d of [-1,1]) r.box(d*.1,0,0,.182,.046,.022,silver,0,d*.11);
  r.box(0,-.104,0,.042,.16,.029,ink);
  r.cyl(0,0,.01,.064,.064,.043,color,8,Q(0,PI/2));
  r.box(0,.2,0,.044,.048,.05,0xffd237); r.finish(rim);
  label(g,String(number).padStart(2,'0'),.25,.116,0,.413,.79,0,'#171a26','#ffcf33');
  const oval=new T.Mesh(new T.CircleGeometry(1,24),new T.MeshBasicMaterial({color:0x09091c,transparent:true,opacity:.44,depthWrite:false}));
  oval.rotation.x=-PI/2; oval.scale.set(.81,1.09,1); oval.position.y=.028; g.add(oval);
  const flames=batch();
  for(const d of [-1,1]) flames.cyl(.16*d,.31,1.095,.003,.074,.48,cyan,8,Q(0,PI/2));
  const boost=flames.finish(g,false); boost.visible=false;
  return {g,rim,update(t,k,dt) {
    const p=placeKart(t,k); g.position.set(p.x,.025,p.z); g.rotation.y=p.yaw;
    for(const {wheel,front} of tyres) { wheel.rotation.order='YXZ'; wheel.rotation.y=front?-k.steer*.42:0; wheel.rotation.x-=dt*k.v/.18; }
    rim.rotation.z=-k.steer*.72; boost.visible=k.boost>0;
    boost.scale.z=1+.06*Math.cos(k.s*8);
  }};
}

function sky(g,night,canyon) {
  const high=C(night?0x080929:canyon?0x5b8cc8:0x1584db), low=C(night?0x91368f:canyon?0xffdb9f:0xd7fbff);
  const m=new T.Mesh(new T.SphereGeometry(375,32,20),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,uniforms:{high:{value:high},low:{value:low}},
    vertexShader:'varying vec3 v; void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position.z=gl_Position.w*.99999;}',
    fragmentShader:`varying vec3 v;uniform vec3 high,low;void main(){
      vec3 n=normalize(v);float r=distance(n,normalize(vec3(.68,.24,-.74)));
      vec3 c=mix(low,high,smoothstep(-.1,.55,n.y));
      c+=vec3(1.,.73,.39)*(.23*exp(-10.*r)+.84*(1.-smoothstep(.067,.069,r)));
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
    }`
  })); g.add(m);
}
function landscape(t,art,neon,random,night,canyon) {
  const {box,cyl}=art, step=n=>Math.floor(random()*n);
  // Keep trackside scenery clear, even where hairpins double back.
  const space=(x,z,r)=>!t.line.some((p,i)=>i%4===0 && (p.x-x)**2+(p.z-z)**2<(t.width+2+r)**2);
  const palm=(x,z,h)=>{
    const lean=random()*.24-.12;
    for(let k=0;k<7;k++) cyl(x-lean*k*h/7,h*(k+.5)/7,z,.126,.205,h/6.6,k%2?0x9b5831:0x763f2c,8,Q(0,0,lean));
    for(let k=0;k<9;k++) {
      const a=k*TAU/9, p=(u,v,y)=>V(x-lean*h+Math.cos(a)*u+Math.sin(a)*v,h+y,z+Math.sin(a)*u-Math.cos(a)*v);
      const c=C([0x1e9262,0x22b16e,0x84c548][k%3]), height=random()*.85;
      const tip=p(2.5,0,-1+height), base=p(0,0,0), mid=p(1.3,0,.28+height);
      for(const d of [-1,1]) art.s.quad(base,p(1,d*.45,height),tip,mid,c.clone().multiplyScalar(d>0?1:.7));
    }
    for(let i=-1;i<=1;i++) cyl(x-lean*h+i*.21,h-.19,z+.15,.16,.17,.29,0xc27a31,7);
  };
  for(let i=0;i<115;i++) {
    const a=TAU*i/115, dist=127+random()*55, x=dist*Math.cos(a), z=dist*Math.sin(a);
    if(!night) {
      const h=9+random()*(canyon?42:22);
      cyl(x,h*.5-1,z,canyon?9:1,14+step(15),h,canyon?[0xd27854,0xbd5137,0x9c4332][i%3]:[0x358584,0x287b73,0x61a684][i%3],7);
      if(canyon) cyl(x,h-.99,z,9,10,1.7,0xffbb65,7);
    } else {
      const w=6+step(9), h=7+step(50), sign=i%3?0x46edff:0xff418e;
      box(x,h/2,z,w,h,w,0x171838);
      neon.box(x,h,z,w+.14,.44,w+.14,sign);
      for(let j=2;j<h-1;j+=2.2) neon.box(x,j,z,w+.05,.31,w+.05,random()>.6?sign:0x5039a6);
    }
  }
  for(let i=0;i<255;i++) {
    const x=random()*226-113,z=random()*172-86;
    if(Math.abs(x)<40 && Math.abs(z-t.at(0).z)<18) continue;
    if(!night && !canyon) {
      if(space(x,z,1.55) && Math.hypot(x,z*1.33)<95) {
        if(i%3===0) palm(x,z,3+random()*4);
        else cyl(x,.19,z,.29,.9,.81,[0x2aa564,0x96ce44,0x58b552][i%3],6);
      }
    } else if(canyon) {
      if(space(x,z,6.8) && i%3===0) {
        const h=3+random()*18;
        for(let j=0;j<4;j++) cyl(x,h*(j+.5)/4,z,4.6-j*.55,5.6-j*.55,h/4,[0xa4432d,0xd65d36,0xf69747,0xbb5033][j],8);
      } else if(space(x,z,1)) {
        if(i%4) cyl(x,.28,z,.47,1.1,.97,i%3?0xb85238:0xf9a057,6);
        else {
          cyl(x,1.35,z,.18,.24,2.7,0x438350,8);
          for(const d of [-1,1]) { box(x+.26*d,1+d*.27,z,.64,.27,.31,0x428559); cyl(x+.53*d,1.33+d*.27,z,.13,.16,.92,0x499764,8); }
        }
      }
    } else if(i%2 && space(x,z,5.4)) {
      const h=4+step(28), sign=i%3?0x8d5cff:0xff3d96;
      box(x,h/2,z,6,h,6,0x202443);
      for(let j=0;j<4;j++) neon.box(x,h-j*.63,z,6.05,.17,6.05,sign);
      for(const d of [-1,1]) neon.box(x+3*d,h/2,z-3,.18,h,.18,0x49eaff);
    }
  }
  if(!night&&!canyon) {
    for(const d of [-1,1]) {
      const x=d*48,z=5;
      for(let i=0;i<6;i++) cyl(x,1.2+2.4*i,z,2-i*.18,2.18-i*.18,2.4,i%2?red:white,14);
      cyl(x,14.55,z,1.6,1.6,.36,ink); neon.cyl(x,15.5,z,.9,.9,1.65,0xffea84);
      cyl(x,16.96,z,0,1.62,1.62,red);
    }
  }
}
// Wrap the tarmac to the spline so the worn tyre bands follow each curve.
function asphalt(t,g,night) {
  const n=512, c=document.createElement('canvas'), rng=rand(8132);
  c.width=c.height=n;
  const ctx=c.getContext('2d'), img=ctx.createImageData(n,n);
  for(let y=0;y<n;y++) for(let x=0;x<n;x++) {
    const u=Math.abs(x/n-.5), k=4*(y*n+x);
    const lanes=Math.exp(-((u-.155)**2)*490)+Math.exp(-((u-.316)**2)*570);
    const tone=Math.round(9*(rng()+rng()-1)+4*Math.sin(21*u)-lanes*9-15*Math.pow(u*2,14));
    img.data[k]=(night?38:76)+tone; img.data[k+1]=(night?39:82)+tone;
    img.data[k+2]=(night?74:92)+tone; img.data[k+3]=255;
  }
  ctx.putImageData(img,0,0);
  const map=new T.CanvasTexture(c); map.wrapT=T.RepeatWrapping; map.anisotropy=4; map.colorSpace=T.SRGBColorSpace;
  const pos=[],uv=[],idx=[], repeats=Math.round(t.length/11), count=t.line.length-1;
  for(let i=0;i<=count;i++) {
    for (const side of [0,1]) {
      const p=t.at(i*t.length/count,(side*2-1)*t.width);
      pos.push(p.x,0,p.z);uv.push(side,i*repeats/count);
    }
    const j=2*i;
    if(i<count) idx.push(j,j+1,j+2,j+1,j+3,j+2);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.setIndex(idx);geo.computeVertexNormals();
  g.add(new T.Mesh(geo,new T.MeshLambertMaterial({map,side:T.DoubleSide})));
}
function road(t,g,art,glow,night,canyon) {
  const w=t.width, stripe=night?0xf853dc:red, lamp=night?0x34eaff:0xffdf44;
  const strip=(b,s,end,x1,x2,h,c)=>{
    const pt=(v,u)=>{const p=t.at(v,u); return V(p.x,h,p.z);};
    b.s.quad(pt(s,x1),pt(end,x1),pt(end,x2),pt(s,x2),C(c));
  };
  const n=Math.floor(t.length/1.6), step=t.length/n;
  asphalt(t,g,night);
  for(let i=0;i<n;i++) {
    const s=i*step,end=s+step, mid=(end+s)/2;
    if(i%5===0) strip(art,s,end,-.046,.046,.009,0xc2c5c0);
    const bend=angle(t.at(s+8).yaw-t.at(s-8).yaw);
    for(const side of [-1,1]) {
      const outer=side*(w+1.21), p=t.at(mid,outer), a=t.at(s,outer), b=t.at(end,outer);
      const len=Math.hypot(b.x-a.x,b.z-a.z)+.083;
      strip(art,s,end,side*(w-.18),w*side,.008,white);
      strip(art,s,end,side*w,outer,.005,i%2?stripe:white);
      art.box(p.x,.297,p.z,.245,.593,len,night?0x262254:i%6<3?red:white,p.yaw);
      glow.box(p.x,.62,p.z,.27,.07,len,night?(i%8<4?stripe:lamp):ink,p.yaw);
      if(night && i%10===0) {
        art.box(p.x,2.4,p.z,.19,4.8,.2,ink,p.yaw);
        glow.box(p.x,4.15,p.z,.23,1.4,.23,side>0?stripe:lamp,p.yaw);
      }
      if (side*bend>.39 && i%3===0) {
        // Angle the warning boards towards the driver and point down the bend.
        const yaw=p.yaw-side*.77;
        art.box(p.x,1.22,p.z,1.49,1.11,.12,ink,yaw);
        for (const j of [-1,1]) {
          const x=-side*.04;
          glow.box(p.x+Math.sin(yaw)*.07+x*Math.cos(yaw),1.22+.182*j,p.z+Math.cos(yaw)*.07-x*Math.sin(yaw),.61,.147,.048,lamp,yaw,side*j*.77);
        }
      }
    }
  }
  // Painted grid slots and checkered timing line.
  for(let i=0;i<6;i++) {
    const x=i%2?1.28:-1.28, s=gridS(i);
    strip(art,s+.93,s+1.03,x-.9,x+.9,.016,white);
    for(const d of [-1,1]) strip(art,s+.25,s+1,x+d*.84,x+d*.91,.016,white);
  }
  for(let i=0;i<24;i++) for(let j=0;j<3;j++)
    strip(art,(j-1)*.46,j*.46,-w+i*w/12,-w+(i+1)*w/12,.017,(i+j)%2?white:rubber);
  for(const [start,u] of t.pads) {
    strip(glow,start,start+3.6,u-1.35,u+1.35,.015,night?0x00a6f1:0x04c7b3);
    for(const d of [-1,1]) for(let i=0;i<3;i++) {
      const q=(x,z)=>{const p=t.at(start+z+i*1.08,u+d*x);return V(p.x,.022,p.z);};
      glow.s.quad(q(0,.79),q(1.13,.17),q(1.13,.54),q(0,1.16),C(0xffffa4));
    }
  }
  const frame=new T.Group(), p=t.at(0);
  frame.position.set(p.x,0,p.z); frame.rotation.y=p.yaw; g.add(frame);
  const truss=batch();
  for(const d of [-1,1]) {
    truss.box(d*(w+.88),2.34,0,.46,4.68,.57,ink);
    for(let i=0;i<8;i++) truss.box(d*(w+.88),.78+i*.387,0,.49,.18,.59,i%2?stripe:white);
    for(let i=0;i<5;i++) for(let j=0;j<3;j++)
      truss.box(d*(w+1.04-(i+.5)*.46),3.65+.46*j,.18,.46,.46,.26,(i+j)%2?white:rubber);
  }
  truss.box(0,4.1,0,w*2+2.4,1.59,.34,ink);
  truss.box(0,4.93,0,w*2+2.56,.132,.53,stripe);
  truss.finish(frame);
  label(frame,t.title,w*2-2.65,1.05,0,4.31,.21,0,night?'#62fbff':'#ffea64');
  const lights=[];
  for(let i=0;i<5;i++) {
    const bulb=new T.Mesh(new T.SphereGeometry(.142,12,8),new T.MeshBasicMaterial({color:0x69ff92}));
    bulb.position.set(.48*(i-2),3.13,0); frame.add(bulb); lights.push(bulb);
  }
  // A covered spectator stand and pit garages frame the home straight.
  const z=p.z;
  for(let i=0;i<5;i++) {
    art.box(0,.7+i*.49,z+w+3.2+i,36,1.1,1.25,ink);
    for(let j=0;j<42;j++) {
      const x=j*.82-17, y=1.45+.49*i;
      art.box(x,y,z+w+3+i,.51,.64,.48,PAINT[(i*23+j*17)%6]);
      art.box(x,y+.45,z+w+3+i,.33,.32,.32,0xe1aa73);
    }
  }
  art.box(0,5.95,z+w+5.2,37,.29,8,ink,0,0,-.08);
  glow.box(0,5.68,z+w+1.26,37,.24,.09,lamp);
  for(let i=-3;i<=3;i++) {
    const x=i*5.1;
    art.box(x,2.94,z+w+7.9,.34,5.9,.34,silver);
    art.box(x,2.1,z-w-5,5.08,4.2,5.6,0x384251);
    art.box(x,1.36,z-w-2.17,4.61,2.68,.084,ink);
    art.box(x,3.31,z-w-2.12,5.05,.85,.12,PAINT[(i+3)%6]);
    for(let j=0;j<4;j++) art.box(x,1+j*.39,z-w-2.1,4.4,.047,.09,0x50576c);
  }
  return lights;
}

// A fixed-size ring of paired skid marks; no objects accumulate over long runs.
function rubberMarks(g) {
  const n=640, pos=new T.BufferAttribute(new Float32Array(n*18),3), geo=new T.BufferGeometry();
  geo.setAttribute('position',pos); geo.setDrawRange(0,0);
  const mesh=new T.Mesh(geo,new T.MeshBasicMaterial({color:0x0b0b13,side:T.DoubleSide,transparent:true,opacity:.59,depthWrite:false}));
  mesh.frustumCulled=false; g.add(mesh);
  let index=0,count=0,last;
  return kart=>{
    if(!kart) { last=null; return; }
    const m=kart.g;
    const points=[-.57,-.44,.44,.57].map(x=>V(x,.004,.51).applyQuaternion(m.quaternion).add(m.position));
    if(last && points[0].distanceTo(last[0])<.16) return;
    if(last && points[0].distanceTo(last[0])<3) for (const i of [0,2]) {
      const a=last[i], b=last[i+1], c=points[i], d=points[i+1];
      for(const p of [a,b,c,b,c,d]) {pos.setXYZ(index,p.x,p.y,p.z); index=(index+1)%(6*n);}
      count=Math.min(n*6,count+6); geo.setDrawRange(0,count); pos.needsUpdate=true;
    }
    last=points;
  };
}
export function buildCircuit(scene,phys,t) {
  const g=new T.Group(), floor=AREA[t.key], night=t.key==='neon', canyon=t.key==='copper';
  const bg=night?0x41224e:canyon?0xffdba2:0xc3f3ff;
  g.position.y=floor; scene.add(g);
  light(g,night); sky(g,night,canyon);
  const art=batch(), glow=batch();
  art.box(0,-.267,0,510,.44,510,night?0x100f28:canyon?0xe88b48:0x30c8de);
  if(!night&&!canyon) {
    art.add(new T.CylinderGeometry(1,1,.14,60).scale(98,1,75),0,-.106,0,0xffd88a);
    art.add(new T.CylinderGeometry(1,1,.16,60).scale(89,1,65),0,-.104,0,0x75c54c);
  }
  landscape(t,art,glow,rand(718+Math.floor(t.length)),night,canyon);
  const lights=road(t,g,art,glow,night,canyon);
  art.finish(g); glow.finish(g,false);
  phys.addBox(V(0,floor-.4,0),[130,.4,100]);
  const models=new Map(), marks=rubberMarks(g);
  return {g,floor,bg,fog:night?.006:.0038,lights,models,marks,
    spawn:()=>{const p=t.at(gridS(0),-1.28); return {p:V(p.x,floor+.96,p.z),yaw:p.yaw};},
    show(id,index) {
      // Reuse a small fleet even when many different people come and go.
      if(!models.has(id)) {
        const free=[...models].find(([,car])=>!car.g.visible && car.index===index);
        let car=free?.[1];
        if(car) models.delete(free[0]);
        else { car=vehicle(PAINT[index%6],index+1); car.index=index; g.add(car.g); }
        models.set(id,car);
      }
      const car=models.get(id); car.g.visible=true; return car;
    }
  };
}
