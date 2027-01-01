// The marble arcade. World X runs from the clearing to the looking glass.
// Visual steps share one smooth collider so hands and desktop feet never catch.
import * as T from '../vendor/three.module.js';
import { Solid } from './areas.js';
import { noise } from './grow.js';
import { START, HALF, Z, COVER, TO, STEPS, RUN, RISE, FLOOR, W, END, LENGTH, MIRROR, bayX, BAYS, BAYSIZE, slope, VAULT } from './mallplan.js';

const V = (x=0,y=0,z=0) => new T.Vector3(x,y,z);
const PI = Math.PI, UP = V(0,1,0), RX = V(1,0,0), RZ = V(0,0,1);
const turn = (axis, angle) => new T.Quaternion().setFromAxisAngle(axis, angle);
const ivory = 0xf4f2f2, gold = 0xe7b456, brass = 0x99622b, teal = 0x105050, jade = 0x24746b, dark = 0x0b292d, black = 0x111626;
const lamp = 0xffedb2, plum = 0x522f63;

function marble() {
  const n = 384, data = new Uint8Array(n*n*4);
  for (let i=0; i<n*n; i++) {
    const x=i%n/n, y=Math.floor(i/n)/n;
    const mist=noise(4*x,4*y), s=noise(14*x,14*y), grain=noise(x*92,y*92);
    const w=x*4-y*2+1.38*mist+s*.36+grain*.055;
    const vein=Math.abs(Math.sin(w*3.14)), seam=Math.abs(Math.sin(w*6.28+.3*s+.05));
    const v=252-20*mist-7*s-8*grain-40*Math.exp(-vein*21)-23*Math.exp(-seam*40)-22*Math.exp(-vein*4);
    data.set([v-4,v-1,v,255],4*i);
  }
  const t=new T.DataTexture(data,n,n); t.colorSpace=T.SRGBColorSpace;
  t.wrapS=t.wrapT=T.MirroredRepeatWrapping; t.magFilter=T.LinearFilter; t.minFilter=T.LinearMipmapLinearFilter;
  t.generateMipmaps=true; t.anisotropy=4; t.needsUpdate=true; return t;
}

// Batch the architecture by material. Project the stone in metres to keep
// the veins at the same scale on treads, columns, walls and floor tiles.
function masonry(parent, texture) {
  const base=new Solid(), stone=new Solid(), glow=new Solid();
  const shape=(g,p,c,q,kind=base)=>kind.geo(g,p,q,new T.Color(c));
  const box=(x,y,z,w,h,d,c,q,kind=base)=>kind.box(V(x,y,z),[w/2,h/2,d/2],new T.Color(c),q);
  const slab=(x,y,z,w,h,d,c=ivory,q)=>box(x,y,z,w,h,d,c,q,stone);
  const lit=(x,y,z,w,h,d,c=lamp,q)=>box(x,y,z,w,h,d,c,q,glow);
  const cyl=(x,y,z,r,h,c,kind=base,N=32)=>shape(new T.CylinderGeometry(r,r,h,N),V(x,y,z),c,null,kind);
  function finish() {
    for (const s of [base,stone,glow]) {
      if (!s.idx.length) continue;
      const m=s.mesh(s===glow?new T.MeshBasicMaterial({vertexColors:true}):new T.MeshLambertMaterial({vertexColors:true,flatShading:true,map:s===stone?texture:null}));
      const g=m.geometry, {position:p,normal:n}=g.attributes;
      if (s===stone) {
        const uv=[];
        for (let i=0;i<p.count;i++) {
          const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
          uv.push((Math.abs(n.getX(i))>.6?z:x)/1.65,(Math.abs(n.getY(i))>.6?z:y)/1.65);
        }
        g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
      }
      parent.add(m);
    }
  }
  return {box,slab,lit,cyl,shape,base,stone,glow,finish};
}

/** Lettering painted directly onto a fascia. */
export function fascia(parent, at, yaw, width, height, title, subtitle='', bg='#0d3438') {
  const c=document.createElement('canvas'); c.width=1024; c.height=Math.round(1024*height/width);
  const t=new T.CanvasTexture(c); t.colorSpace=T.SRGBColorSpace; t.anisotropy=4;
  const o=new T.Mesh(new T.PlaneGeometry(width,height),new T.MeshBasicMaterial({map:t,toneMapped:false}));
  o.rotation.y=yaw; o.position.copy(at); parent.add(o);
  const x=c.getContext('2d'), h=c.height;
  const paint=(a,b='')=>{
    x.fillStyle=bg; x.fillRect(0,0,1024,h);
    x.strokeStyle='#d6a657'; x.lineWidth=4; x.strokeRect(8,8,1008,h-16);
    x.textAlign='center'; x.textBaseline='middle'; x.fillStyle='#fff0bf';
    x.font='bold '+Math.round(h*(b ? .42 : .56))+'px Georgia, serif';
    x.fillText(a,512,h*(b ? .36 : .52),905);
    if (b) { x.font='bold '+Math.round(h*.21)+'px sans-serif'; x.fillStyle='#edbd66'; x.fillText(b,512,h*.76,890); }
    for(const u of [39,985]) { x.save(); x.translate(u,h/2); x.rotate(PI/4); x.fillStyle='#f9c76a'; x.fillRect(-10,-10,20,20); x.restore(); }
    t.needsUpdate=true;
  };
  paint(title,subtitle); return paint;
}

/** The collision shell is also used directly by the headless traversal tests. */
export function mallPhysics(phys) {
  const box=(x,y,z,w,h,d,q)=>phys.addBox(V(x,y,z),[w/2,h/2,d/2],q);
  const a=Math.atan2(RISE,RUN), q=turn(RZ,-a), run=TO-START;
  const p=V(0,-.13,0).applyQuaternion(q).add(V((START+TO)/2,FLOOR/2,Z));
  box(p.x,p.y,p.z,run/Math.cos(a),.26,2*HALF,q);
  for(const s of [-1,1]) {
    box((START+TO)/2,(FLOOR-.1)/2,Z+s*(HALF+.07),run,-FLOOR+.1,.14);
    box((START+COVER)/2,.32,Z+s*(HALF+.07),COVER-START,.74,.17);
    box(START+.15,1.08,Z+s*1.4,.36,2.16,.31);
  }
  box(START+.15,2.08,Z,.37,.54,3.2);
  box(COVER+.05,.3,Z,.22,.78,HALF*2);
  box((COVER+TO)/2,-.18,Z,TO-COVER,.24,2*HALF);
  const mid=TO+LENGTH/2;
  box(mid,FLOOR-.18,Z,LENGTH+.02,.36,2*W);
  box(mid,FLOOR+4.2,Z,LENGTH,.3,2*W);
  for (const s of [-1,1]) {
    box(TO-.08,FLOOR+2,Z+s*(W+HALF)/2,.16,4.2,W-HALF);
    box(mid,FLOOR+2,Z+s*(W+.08),LENGTH,4.2,.16);
    box(mid,FLOOR+.32,Z+s*(W-.52),BAYS*BAYSIZE,.64,1.04);
    for (let k=0;k<=BAYS;k++) box(bayX(k)-BAYSIZE/2,FLOOR+1.7,Z+s*(W-1.1),.4,3.4,.44);
    for (const x of [TO+.61,END-1.25]) for(const z of [3.65,5.42]) {
      phys.addCylinder(V(x,FLOOR+.25,Z+s*z),.25,.34);
    }
    box(MIRROR-.08,FLOOR+1.02,Z+s*2.56,.66,2.04,1.74);
    box(MIRROR+.1,FLOOR+1,Z+s*5.23,.72,2,3.7);
  }
  box(TO-.08,FLOOR+3.42,Z,.18,1.26,HALF*2);
  // Both walls have a gap on the right of the glass, which leads to the vault.
  const [d0,d1]=VAULT.door, top=VAULT.top, dz=Z+(d0+d1)/2;
  for(const [x,half,h,t] of [[END+.08,W,4.2,.16],[MIRROR+.08,1.73,2.44,.14]]) {
    const y=h===4.2?FLOOR-.1:FLOOR;
    box(x,y+h/2,Z+(d0-half)/2,t,h,d0+half);
    box(x,y+h/2,Z+(d1+half)/2,t,h,half-d1);
    box(x,(FLOOR+top+y+h)/2,dz,t,y+h-FLOOR-top,d1-d0);
  }
  for(const s of [-1,1]) box((MIRROR+END)/2+.1,FLOOR+1,dz+s*((d1-d0)/2+.05),END-MIRROR,2.2,.1);
  box((MIRROR+END)/2+.1,FLOOR+top+.05,dz,END-MIRROR,.1,d1-d0+.2);
  const x0=END+.16, x1=x0+VAULT.long, mx=(x0+x1)/2, w=VAULT.half;
  box((MIRROR+x0)/2,FLOOR-.18,dz,x0-MIRROR+.1,.36,d1-d0+.2);
  box(mx,FLOOR-.18,Z,VAULT.long+.3,.36,2*w+.4);
  box(mx,FLOOR+VAULT.high+.1,Z,VAULT.long+.3,.2,2*w+.4);
  box(x1+.1,FLOOR+1.55,Z,.2,3.3,2*w+.4);
  for(const s of [-1,1]) box(mx,FLOOR+1.55,Z+s*(w+.1),VAULT.long+.3,3.3,.2);
  for(let k=0;k<4;k++) phys.addCylinder(V(x1-.62,FLOOR+.41,Z+(k-1.5)*w/2),.41,.3);
  phys.addCylinder(V(mid,FLOOR+.3,Z),.3,1.42);
  phys.addCylinder(V(mid,FLOOR+1.18,Z),.6,.49);
}

function stairs(root,tex) {
  const {box,slab,lit,cyl,shape,glow,finish}=masonry(root,tex), mid=(START+TO)/2, run=TO-START;
  const a=Math.atan2(RISE,RUN), q=turn(RZ,-a);
  for(let k=0;k<STEPS;k++) {
    const x=START+(k+.5)*RUN, y=-(k+.5)*RISE;
    slab(x,y-.102,Z,RUN+.001,.204,HALF*2,k%2?0xe4e8eb:ivory);
    box(x-RUN/2+.023,y+.003,Z,.021,.007,HALF*2-.05,gold);
    box(x-RUN/2+.047,y+.002,Z,.014,.006,HALF*2-.05,teal);
    if(k%3===1) lit(x-RUN/2-.003,y-.043,Z,.009,.014,HALF*2-.13);
  }
  slab(START-.14,-.067,Z,.29,.146,HALF*2);
  slab((COVER+TO)/2,-.17,Z,TO-COVER,.26,HALF*2+.12,0x629387);
  box(TO-.075,-.81,Z,.15,1.14,HALF*2+.09,teal);
  for (const s of [-1,1]) {
    const z=Z+s*HALF, x=(START+COVER)/2;
    slab(mid,FLOOR/2-.05,z+s*.1,run+.04,-FLOOR+.1,.21,0xbfd8cd);
    box(mid,FLOOR/2+.4,z-s*.016,run/Math.cos(a)-.46,.8,.045,teal,q);
    for(const y of [.14,.75]) box(mid,FLOOR/2+y,z-s*.048,run/Math.cos(a)-.7,.037,.045,gold,q);
    lit(mid,FLOOR/2+.66,z-s*.045,run/Math.cos(a)-.7,.031,.035);
    box(mid,FLOOR/2+.83,z-s*.114,run/Math.cos(a)-1,.064,.074,brass,q);
    for(let k=2;k<STEPS;k+=4) {
      const u=START+k*RUN;
      box(u,slope(u)+.71,z-s*.11,.052,.28,.058,gold);
    }
    slab(x,.19,z+s*.034,COVER-START,.41,.22);
    box(x,.7,z+s*.034,COVER-START,.065,.135,gold);
    for(let k=1;k<=7;k++) {
      const u=START+k*(COVER-START)/7;
      cyl(u,.54,z+s*.034,.031,.34,brass);
      if(k%3===1) { cyl(u,.76,z+s*.034,.084,.13,gold); shape(new T.SphereGeometry(.104,12,8),V(u,.9,z+s*.034),lamp,null,glow); }
    }
    slab(START+.15,.98,z-s*.04,.36,1.96,.31);
    box(START-.04,.94,z-s*.04,.038,1.65,.165,teal);
    lit(START-.067,.95,z-s*.04,.02,1.46,.039);
    for(const y of [.14,1.8]) box(START+.15,y,z-s*.04,.44,.13,.41,gold);
    box(START+.15,2.06,z-s*.04,.46,.5,.42,teal);
  }
  box(START+.15,2.08,Z,.4,.57,3.26,dark);
  slab(START+.15,2.43,Z,.68,.12,3.63);
  for(const y of [1.8,2.36]) box(START+.15,y,Z,.53,.05,3.46,gold);
  fascia(root,V(START-.065,2.08,Z),-PI/2,3.03,.51,'AMETHYST MALL','COSMETICS    •    WARDROBE');
  for (let i=0;i<3;i++) box(START+.15,2.5+i*.075,Z,.46,.085,1.75-i*.42,teal);
  shape(new T.OctahedronGeometry(.23),V(START+.15,2.86,Z),0xbb8aff);
  box(COVER+.06,.28,Z,.22,.79,HALF*2+.38,teal);
  slab(COVER+.06,.71,Z,.31,.09,HALF*2+.5);
  fascia(root,V(COVER-.058,.29,Z),-PI/2,2.51,.495,'COSMETICS','↓    LOWER LEVEL    ↓');
  for(let k=0;k<4;k++) {
    const x=COVER+.54+k*1.42;
    box(x,-.327,Z,.21,.096,HALF*2,brass);
    lit(x,-.38,Z,.098,.018,2.53);
    for(const s of [-1,1]) {
      const y=slope(x)+1.46;
      box(x,y,Z+s*(HALF-.03),.24,.95,.087,teal);
      lit(x,y,Z+s*(HALF-.095),.124,.77,.084);
    }
  }
  finish();
}

/** A barrel vault of stepped ribs above the central aisle, with a full
 * height shopfront on each side. All dimensions below are local to the hall. */
function concourse(hall,tex,plan) {
  const {box,slab,lit,cyl,shape,glow,stone,finish}=masonry(hall,tex), mid=LENGTH/2;
  box(mid,-.122,0,LENGTH,.23,2*W,brass);
  for(let i=0;i<16;i++) for(let j=0;j<14;j++) {
    const x=(i+.5)*LENGTH/16, z=(j-6.5)*W/7;
    slab(x,-.062,z,LENGTH/16-.006,.124,2*W/14-.006,(i+j)%2 ? 0xdad8ca : 0xf9f6ec);
    if (Math.abs(z)<2 && Math.abs(x-mid)>2.4) {
      const q=turn(UP,PI/4);
      box(x,.003,z,.167,.008,.167,brass,q);
      box(x,.008,z,.112,.005,.112,teal,q);
    }
  }
  box(mid,4.12,0,LENGTH,.16,2*W,0x2d6063);
  for(const z of [-3.6,-1.85,1.85,3.6]) {
    box(mid,4.02,z,LENGTH,.055,.21,teal);
    box(mid,3.98,z,LENGTH,.043,.032,gold);
  }
  for (const side of [-1,1]) {
    const z=side*W;
    for (const m of [2.12,5.68]) {
      slab(mid,.004,side*m,LENGTH,.009,.235,teal);
      for(const edge of [-.14,.14]) box(mid,.005,side*m+edge,LENGTH,.01,.032,gold);
    }
    box(mid,2,z,LENGTH,4.1,.16,dark);
    slab(-.07,2,side*(W+HALF)/2,.14,4.1,W-HALF,0x99ad9b);
    for(let k=0;k<3;k++) {
      box(mid,3.32+.23*k,side*(5.25-.23*k),LENGTH,.24,.52,k===1?jade:teal);
      lit(mid,3.24+.23*k,side*(4.98-.23*k),LENGTH,.045,.038);
    }
    box(mid,3.41,side*6.45,LENGTH,.4,2.9,teal);
    for(let i=0;i<=BAYS;i++) {
      const x=bayX(i)-TO-BAYSIZE/2;
      slab(x,1.61,side*6.7,.38,3.22,.4);
      for(const y of [.14,2.92,3.12]) box(x,y,side*6.7,.55,.18,.56,y===2.92?gold:teal);
      for(const a of [-.11,0,.11]) box(x+a,1.56,side*6.49,.029,2.58,.043,brass);
      box(x,1.7,side*6.4,.24,.87,.11,dark);
      lit(x,1.7,side*6.31,.13,.69,.12);
      if(i===BAYS) continue;
      const u=bayX(i)-TO;
      box(u,1.58,side*7.62,4.1,3.04,.2,i===3?plum:teal);
      for(let k=-9;k<=9;k++) box(u+k*.21,1.46,side*7.49,.075,2.89,.074,i===3?0x704575:jade);
      slab(u,.31,side*7.29,4.06,.62,1.1,0x43716c);
      box(u,.09,side*6.716,4.03,.113,.06,brass);
      slab(u,.645,side*7.14,4.11,.088,1.2);
      box(u,.6,side*6.52,4.04,.03,.059,gold);
      box(u,2.54,side*6.65,3.92,.5,.27,dark);
      for (const y of [2.27,2.81]) box(u,y,side*6.65,4.04,.062,.38,brass);
      lit(u,2.203,side*6.75,3.67,.074,.3);
      if(!plan.find(b=>b.side===side && b.k===i).items.length) {
        // Reserved bays have a finished shutter until there is stock.
        for(let k=-1;k<=1;k++){
          const t=u+k*.86;
          shape(new T.OctahedronGeometry(.27),V(t,1.39,side*7.04),k?gold:0xdfadff,turn(UP,.5));
          cyl(t,.81,side*7.04,.27,.24,brass);
        }
      }
    }
    for (const x of [.61,LENGTH-1.25]) for (const z0 of [3.65,5.42]) {
      const v=side*z0;
      cyl(x,.25,v,.34,.5,teal); cyl(x,.48,v,.372,.084,gold);
      for(let k=0;k<13;k++){
        const a=k*2.4,r=.12+.22*(k%3)/2;
        const g=new T.SphereGeometry(.1,7,5); g.scale(1,3.2+k%4,.44);
        shape(g,V(x+Math.sin(a)*r,.61+.074*(k%4),v+Math.cos(a)*r),[0x357349,0x6fa349,0x2f9061][k%3],turn(UP,a).multiply(turn(RX,.46+k%3*.3)));
      }
    }
    // Separate wooden wardrobe bays beside the glass.
    const m=MIRROR-TO, v=side*2.56;
    box(m-.03,1.04,v,.69,2.08,1.76,0x532921);
    for(const j of [-1,1]){
      box(m-.39,.99,v+j*.841,.117,2,.112,brass);
      box(m-.41,1.47,v+j*.78,.075,.62,.024,gold);
    }
    for(const y of [.12,1.38,1.94]) box(m-.386,y,v,.18,.094,1.83,gold);
    slab(m-.1,2.078,v,.88,.105,1.98);
    box(m+.12,1.05,side*5.59,.67,2.1,4.22,teal);
    for(let k=0;k<3;k++){
      const u=side*(4.16+1.39*k);
      slab(m-.25,.65,u,.12,1.28,1.22,0x8da9a1);
      box(m-.24,1.65,u,.16,.71,1.22,jade);
      cyl(m-.34,1.66,u,.029,.54,gold);
    }
    slab(m,1.27,side*1.62,.31,2.54,.18);
    lit(m-.169,1.23,side*1.62,.044,2.36,.041);
  }
  // The vestibule and the back wall.
  box(-.08,3.45,0,.16,1.38,HALF*2,teal);
  for(const s of [-1,1]) {
    slab(.035,1.36,s*(HALF+.097),.17,2.72,.24);
    lit(.139,1.26,s*(HALF+.097),.04,2.36,.036);
    box(.014,1.5,s*4.65,.039,3,5.91,teal);
    for(let k=0;k<13;k++) box(.055,1.5,s*(1.89+k*.373),.095,2.88,.073,jade);
  }
  fascia(hall,V(.025,3.16,0),PI/2,3.08,.58,'↑   FOREST   ↑');
  // The wall and the back of the glass leave the way to the vault open.
  const [d0,d1]=VAULT.door, top=VAULT.top, dm=(d0+d1)/2;
  const gap=(x,t,half,y0,y1,c)=>{
    box(x,(y0+y1)/2,(d0-half)/2,t,y1-y0,d0+half,c);
    box(x,(y0+y1)/2,(d1+half)/2,t,y1-y0,half-d1,c);
    box(x,(top+y1)/2,dm,t,y1-top,d1-d0,c);
  };
  gap(LENGTH,.12,W,-.05,4.05,teal);
  for (const y of [.075,2.4]) box(MIRROR-TO, y,0,.33,.145,3.48,gold);
  gap(MIRROR-TO+.086,.1,1.62,.07,2.53,black);
  fascia(hall,V(MIRROR-TO-.055,2.96,0),-PI/2,3.8,.63,'FITTING ROOM');
  for(let i=0;i<5;i++) {
    const x=mid+BAYSIZE*(i-2);
    box(x,3.975,0,.16,.152,9.76,brass);
    lit(x,3.88,0,.067,.046,8.94);
    if(i===0||i===4)continue;
    for(const r of [1.05,.69]) {
      const y=3.37+(r-.69)*.6;
      shape(new T.TorusGeometry(r,.052,8,48),V(x,y,0),gold,turn(RX,PI/2));
      shape(new T.TorusGeometry(r,.022,6,48),V(x,y-.05,0),lamp,turn(RX,PI/2),glow);
      for(let j=0;j<4;j++)cyl(x+r*Math.sin(j*PI/2),y/2+2,r*Math.cos(j*PI/2),.011,4-y,brass);
    }
  }
  // Central basin with inlaid brass compass points.
  for(let k=0;k<16;k++) {
    const a=k*PI/8;
    box(mid+Math.sin(a)*1.77,.011,Math.cos(a)*1.77,.16,.014,.16,gold,turn(UP,a+PI/4));
  }
  for(const [r,y,h,c,batch] of [[1.65,.031,.043,teal,stone],[1.56,.061,.038,gold],[1.46,.2,.27,ivory,stone],[1.39,.35,.05,gold],[1.3,.39,.04,0x32a899],[.52,.59,.41,teal,stone],[.55,.819,.043,gold],[.43,.86,.05,0xb886ef,glow]]) cyl(mid,y,0,r,h,c,batch,16);
  for(let k=0;k<4;k++){
    const a=k*PI/2+PI/4;
    shape(new T.TorusGeometry(.64,.016,6,40,PI), V(mid,1.37,0),gold,turn(UP,a).multiply(turn(RZ,-PI/2)));
  }
  finish();
  // Bake the contact shadows into one plane instead of casting extra
  // dynamic shadows in the underground part of the forest.
  const c=document.createElement('canvas'); c.width=c.height=512;
  const ctx=c.getContext('2d'); ctx.scale(512/LENGTH,512/(2*W)); ctx.translate(0,W);
  const shadow=(x,z,rx,rz,inner)=>{
    ctx.save(); ctx.translate(x,z); ctx.scale(rx,rz);
    const fill=ctx.createRadialGradient(0,0,inner,0,0,1);
    fill.addColorStop(0,'rgba(19,12,18,.72)'); fill.addColorStop(.46,'rgba(17,13,19,.23)'); fill.addColorStop(1,'rgba(19,14,17,0)');
    ctx.fillStyle=fill; ctx.fillRect(-1,-1,2,2);ctx.restore();
  };
  shadow(mid,0,2.66,2.66,.59);
  for (const side of [-1,1]) {
    for(let k=0;k<=BAYS;k++)shadow(bayX(k)-TO-BAYSIZE/2,side*6.74,.82,1.08,.16);
    for(const x of [.61,LENGTH-1.25])for(const z of [3.65,5.42])shadow(x,side*z,.79,.79,.31);
    shadow(mid,side*7,18,1.42,.31);
    shadow(LENGTH-.22,side*3.96,1.75,5.3,.32);
  }
  const marks=new T.Mesh(new T.PlaneGeometry(LENGTH,2*W),new T.MeshBasicMaterial({map:new T.CanvasTexture(c),transparent:true,depthWrite:false}));
  marks.position.set(mid,.016,0); marks.rotation.x=-PI/2;hall.add(marks);
  const gem=new T.Mesh(new T.OctahedronGeometry(.49),new T.MeshPhongMaterial({color:0x9544ef,emissive:0x42147a,specular:0xffe6ff,flatShading:true,shininess:9}));
  gem.scale.y=1.38; gem.position.set(mid,1.63,0); hall.add(gem);
  return gem;
}

export function buildMall(lobby,phys,plan) {
  mallPhysics(phys);
  const tex=marble(), entrance=new T.Group(), hall=new T.Group();
  entrance.name='Marble stairs'; hall.name='Amethyst Mall'; lobby.add(entrance,hall);
  hall.position.set(TO,FLOOR,Z);
  stairs(entrance,tex); const gem=concourse(hall,tex,plan);
  return {entrance,hall,gem};
}
