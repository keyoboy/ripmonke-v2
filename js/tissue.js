// Four seamless detail maps in one sampler. Positions in the shader are in
// rest space, so the markings stay with an organ as it turns or is cut.
import { DataTexture, RepeatWrapping, LinearFilter, LinearMipmapLinearFilter, Vector3 } from '../vendor/three.module.js';

let atlas;
export function tissueTexture() {
  if (atlas) return atlas;
  const n = 512, data = new Uint8Array(n*n*4);
  let seed = 982343;
  const random = () => ((seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296);
  const stamp = (x, y, r, channel) => {
    const w = r + .6;
    for (let j = Math.ceil(y-w); j <= y+w; j++) for (let i = Math.ceil(x-w); i <= x+w; i++) {
      const d = ((i-x)**2 + (j-y)**2)/(w*w);
      if (d < 1) {
        const k = ((j & 511)*n + (i & 511))*4 + channel;
        data[k] = Math.max(data[k], Math.round(255*Math.sqrt(1-d)*Math.min(1, r*1.6)));
      }
    }
  };
  function branch(x,y,a,length,r,channel,depth) {
    let curve = 0, fork = length*.27, side = random() < .5 ? 1 : -1;
    for (let t = 0; t < length; t += .55) {
      curve = .92*curve + (random()-.5)*.013;
      a += curve;
      const w = r * (1 - .92*t/length);
      stamp(x,y,w,channel);
      if (depth && t > fork) {
        branch(x,y,a+side*(.39+random()*.68),length*(.32+random()*.21),w*.65,channel,depth-1);
        side *= -1;
        fork += length*(.18+random()*.17);
      }
      x += Math.cos(a)*.55; y += Math.sin(a)*.55;
    }
  }
  for (let i=0;i<18;i++) branch(random()*n,random()*n,random()*Math.PI*2,140+random()*150,1.6+random()*2,i%2,3);
  for (let i=0;i<6600;i++) stamp(random()*n,random()*n,.5+random()**3*3.4,2);
  for (let y=0;y<n;y++) {
    const v = y*2*Math.PI/n;
    const offset = 2.9*Math.sin(v*2)+1.2*Math.sin(v*5)+.45*Math.sin(v*17);
    for (let x=0;x<n;x++) {
      const u = x*2*Math.PI/n, t = u*61 + offset + 1.3*Math.sin(u*7+v*3);
      data[(y*n+x)*4+3] = 123 + Math.sin(t)*45 + Math.sin(t*2.0+v+u*9)*22 + 24*Math.sin(u*15+offset) + (random()-.5)*65;
    }
  }
  atlas = new DataTexture(data,n,n);
  atlas.wrapS = atlas.wrapT = RepeatWrapping;
  atlas.magFilter = LinearFilter; atlas.minFilter = LinearMipmapLinearFilter;
  atlas.generateMipmaps = true; atlas.needsUpdate = true;
  return atlas;
}

// Branching vessels on the anterior surface of each organ. Coordinates are
// fractions of the organ bounds, radii are in millimetres. Negative is venous.
const vessels = {
  heart: [
    [1.65,.36,.83,.46,.67,.54,.52,.56,.35,.50,.13],
    [-1.2,.44,.80,.50,.68,.59,.51,.60,.30,.54,.18],
    [.96,.50,.58,.31,.52,.15,.39], [.86,.55,.46,.72,.44,.87,.30],
    [.82,.56,.37,.39,.30,.35,.20], [-1.15,.18,.64,.39,.65,.68,.60,.85,.52]
  ],
  lung: [
    [1.55,.24,.53,.43,.56,.52,.70,.51,.84,.58,.93],
    [-1.28,.25,.51,.48,.51,.64,.47,.87,.52],
    [1.38,.32,.53,.50,.40,.54,.25,.69,.12],
    [.91,.51,.37,.70,.31,.81,.20],[-.78,.52,.50,.64,.63,.79,.68],
    [.8,.48,.42,.32,.30,.26,.21]
  ],
  liver: [[-1.25,.52,.77,.57,.57,.43,.45,.26,.38,.16,.26],[-.81,.54,.51,.68,.45,.79,.27]],
  stomach: [[1.1,.22,.81,.18,.62,.26,.49,.43,.36,.71,.29],[.8,.32,.44,.46,.57,.62,.56]],
  brain: [[-1.1,.47,.82,.38,.68,.40,.47,.26,.30],[-1.1,.55,.80,.66,.63,.61,.48,.76,.28],
    [.8,.39,.61,.24,.55,.16,.42],[.86,.64,.57,.80,.52,.87,.43]]
};
const cache = new WeakMap();
const v = () => new Vector3();
function surface(g) {
  const p = g.pos, t = g.idx, lo = [Infinity,Infinity], hi = [-Infinity,-Infinity];
  for (let i=0;i<p.length;i+=3) for(let j=0;j<2;j++) {
    lo[j]=Math.min(lo[j],p[i+j]); hi[j]=Math.max(hi[j],p[i+j]);
  }
  // Bin faces by height to keep a newly opened chest cheap.
  const bands=Array.from({length:32},()=>[]);
  const band = y => Math.max(0,Math.min(31,Math.floor((y-lo[1])*32/(hi[1]-lo[1]))));
  for(let i=0;i<t.length;i+=3) {
    const a=t[i]*3,b=t[i+1]*3,c=t[i+2]*3;
    const first=band(Math.min(p[a+1],p[b+1],p[c+1])), last=band(Math.max(p[a+1],p[b+1],p[c+1]));
    for(let j=first;j<=last;j++) bands[j].push(i);
  }
  return (u,w) => {
    const x=lo[0]+u*(hi[0]-lo[0]), y=lo[1]+w*(hi[1]-lo[1]);
    let z=-Infinity;
    for(const i of bands[band(y)]) {
      const a=t[i]*3,b=t[i+1]*3,c=t[i+2]*3;
      const dx=x-p[a],dy=y-p[a+1],bx=p[b]-p[a],by=p[b+1]-p[a+1],cx=p[c]-p[a],cy=p[c+1]-p[a+1];
      const d=bx*cy-by*cx; if(Math.abs(d)<1e-12) continue;
      const s=(dx*cy-dy*cx)/d,h=(dy*bx-dx*by)/d;
      if(s>=0 && h>=0 && s+h<=1) z=Math.max(z,p[a+2]*(1-s-h)+p[b+2]*s+p[c+2]*h);
    }
    return Number.isFinite(z) ? new Vector3(x,y,z) : null;
  };
}

// A render-only overlay in the existing draw call. Discontinuous surfaces
// terminate a branch so a vessel never bridges empty space.
export function vascular(g, name, made) {
  const lines=vessels[name.startsWith('lung')?'lung':name];
  if (!lines) return null;
  let extra=cache.get(g);
  if (!extra) {
    const pos=[],nor=[],col=[],idx=[],uv=[],project=surface(g);
    for(const [width,...path] of lines) {
      let prev=null,axis=null,first=-1;
      const count=path.length/2-1,steps=7;
      for(let j=0;j<=count*steps;j++) {
        const i=Math.min(count-1,Math.floor(j/steps))*2, t=j/steps-i/2;
        let x=path[i]*(1-t)+path[i+2]*t;
        if(name==='lungR')x=1-x;
        const p=project(x,path[i+1]*(1-t)+path[i+3]*t);
        if(!p||!prev||p.distanceToSquared(prev)>.000088){ first=-1;axis=null;prev=p;continue; }
        const dir=p.clone().sub(prev).normalize(),r=Math.abs(width)*.001*(1-.84*j/(count*steps));
        axis=axis||v().set(0,0,1);
        axis.addScaledVector(dir,-dir.dot(axis)).normalize();
        const tangent=v().crossVectors(dir,axis),base=pos.length/3;
        for(let k=0;k<6;k++){
          const a=k*Math.PI/3,n=axis.clone().multiplyScalar(Math.cos(a)).addScaledVector(tangent,Math.sin(a));
          pos.push(p.x+r*n.x,p.y+r*n.y,p.z+r*(n.z+.12));nor.push(n.x,n.y,n.z);
          col.push(...(width<0?[30,9,21,255]:[100,6,7,255]));uv.push(1,made);
          const h=(k+1)%6;
          if(first>=0)idx.push(first+k,first+h,base+k,first+h,base+h,base+k);
        }
        first=base;prev=p;
      }
    }
    extra={pos,nor,idx,col,uv};cache.set(g,extra);
  }
  return extra;
}
