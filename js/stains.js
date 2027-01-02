// Ground pools and contact prints are bounded independently of flying drops.
import * as T from '../vendor/three.module.js';
import { cheese, CHEDDAR } from './cheese.js';
import { goreClock, noise, BUMP, SHINE } from './gore.js';

const V = (...args) => new T.Vector3(...args);
const stain = () => new T.MeshPhongMaterial({ transparent:true, depthWrite:false,
  polygonOffset:true, polygonOffsetFactor:-3, polygonOffsetUnits:-3,
  shininess:82, specular:0x6e4a48 });
function batch(scene, geo, mat, limit) {
  const mesh = new T.InstancedMesh(geo,mat,limit);
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  mesh.count = 0;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  scene.add(mesh);
  return mesh;
}
function attribute(g, name, max, dim) {
  const attr = new T.InstancedBufferAttribute(new Float32Array(max*dim),dim);
  attr.setUsage(T.DynamicDrawUsage);
  g.setAttribute(name,attr);
  return attr;
}

const MAX = 40, LIFE = 320;
const dist = (a,b) => Math.hypot(a.x-b.x,a.z-b.z);
const radius = (l, now) => l.size*(1-.86*Math.exp(-Math.max(0, now-l.start)*.57));
const dry = age => Math.max(0, Math.min(1,(age-5)/108));

// A single surface per connected patch, with up to four spreading sources.
// Blend signed distances across the joins to avoid stacked transparent edges.
function poolMaterial() {
  const mat = stain();
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uN:noise(), uT:goreClock, uCheese:cheese });
    const vars = 'varying vec3 vPoint; varying vec4 source[4];';
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      ${vars} attribute vec4 drop0, drop1, drop2, drop3;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      vPoint = (instanceMatrix*vec4(position,1.)).xyz;
      source[0]=drop0; source[1]=drop1; source[2]=drop2; source[3]=drop3;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      ${vars} ${CHEDDAR} uniform sampler3D uN; uniform float uT;`)
      .replace('#include <color_fragment>', `
      float d=12., age=400.;
      for (int i=0; i<4; i++) {
        vec4 item=source[i];
        float a=length(vPoint.xz-item.xy)-item.z;
        float k=clamp(.5+.5*(d-a)/.085,0.,1.);
        d=mix(d,a,k)-.085*k*(1.-k);
        age=mix(age,uT-item.w,k);
      }
      vec4 q=texture(uN,vPoint*3.7);
      d+=(q.r-.5)*.072+(q.a-.5)*.014;
      float coverage=1.-smoothstep(-.005,.001,d);
      if(coverage<.01) discard;
      float depth=smoothstep(0.,.05,-d);
      float dry=smoothstep(5.,113.,age*(1.38-.38*depth));
      float wet=(1.-.96*dry)*(.75+.5*depth);
      vec3 fresh=mix(vec3(.36,.004,.009),vec3(.147,.001,.004),depth);
      vec3 c=mix(fresh,vec3(.034,.003,.0018),dry)*(.85+.27*q.a);
      diffuseColor=vec4(c,coverage*.97*(1.-smoothstep(305.,320.,age)));
      float high=depth*.0026+q.a*.00032;
      if (uCheese) {
        float dip;
        diffuseColor.rgb=cheddar(vPoint*.39,.16+.48*depth+.19*q.r,dip)*(1.-.27*dry);
        high+=dip*depth*.81;
      }`)
      .replace('#include <specularmap_fragment>','float specularStrength=wet;')
      .replace('#include <normal_fragment_maps>', BUMP)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        ${SHINE(false,'reflectedLight.indirectSpecular','.18')}`);
  };
  return mat;
}

export class Puddles {
  constructor(scene, height) {
    this.height = height;
    this.list = [];
    this.due = 0;
    const geo = new T.PlaneGeometry().rotateX(-Math.PI/2);
    this.sources = [0,1,2,3].map(i => attribute(geo,'drop'+i,MAX,4));
    this.mesh = batch(scene,geo,poolMaterial(),MAX);
  }
  clear() { this.list.length = this.mesh.count = 0; }
  contains(p, wetOnly = false) {
    const now = goreClock.value;
    return this.list.some(o => Math.abs(o.y + o.dx*(p.x-o.x) + o.dz*(p.z-o.z) - p.y)<.085 &&
      o.lobes.some(l => (!wetOnly || dry(now-l.born)<.78) && dist(p,l)<radius(l,now)));
  }
  add(p, width) {
    const now = goreClock.value, y = this.height(p.x,p.z,p.y,true);
    if (!(y > -1e6)) return;
    const lobe = { x:p.x, z:p.z, start:now, born:now, size:Math.min(.78,width*.31) };
    const slope = axis => {
      const h = this.height(p.x+(axis ? .13 : 0), p.z+(axis ? 0 : .13), p.y,true);
      return Math.abs(h-y) < .065 ? (h-y)/.13 : 0;
    };
    if (this.list.length >= MAX) this.list.shift();
    this.list.push({ x:p.x, z:p.z, y, dx:slope(true), dz:slope(false), lobes:[lobe] });
    this.due = 0;
  }
  // Fold the nearest sources together, preserving area, weighted age and
  // current spread. Repeated drops feed the puddle without restarting it.
  combine(a,b,now) {
    a.lobes.push(...b.lobes);
    const L = a.lobes;
    while (L.length > 1) {
      let best=Infinity, i, j;
      for (let x=0; x<L.length; x++) for (let y=0; y<x; y++) {
        const d=dist(L[x],L[y]);
        if (d<best) { best=d; i=x; j=y; }
      }
      if (L.length <= 4 && best > .12) break;
      const one=L[j], two=L[i], area=one.size**2+two.size**2, ratio=two.size**2/area;
      const r=Math.hypot(radius(one,now),radius(two,now));
      for (const key of ['x','z','born']) one[key]+=(two[key]-one[key])*ratio;
      one.size=Math.min(1.05,Math.sqrt(area));
      one.start=now+Math.log(Math.max(.0001,1-r/one.size)/.86)/.57;
      L.splice(i,1);
    }
  }
  update(look) {
    const now = goreClock.value;
    if (!this.list.length || this.due>now) return;
    // Once the fluid is still, the shader alone handles drying and fading.
    this.due=now+(this.list.some(o=>o.lobes.some(l=>now-l.start<11)) ? .083 : 1);
    const L=this.list;
    for (let i=L.length-1; i>=0; i--) {
      const o=L[i];
      o.lobes=o.lobes.filter(l => now-l.born<LIFE);
      if (!o.lobes.length) L.splice(i,1);
    }
    for (let i=0; i<L.length; i++) for (let j=i+1; j<L.length; j++) {
      const a=L[i], b=L[j], dx=b.x-a.x, dz=b.z-a.z;
      if (Math.abs(a.y+a.dx*dx+a.dz*dz-b.y)>.025 ||
          Math.abs(a.dx-b.dx)+Math.abs(a.dz-b.dz)>.16) continue;
      const meets = a.lobes.some(x => dry(now-x.born)<1 && b.lobes.some(y =>
        dry(now-y.born)<1 && dist(x,y)<=radius(x,now)+radius(y,now)));
      if (!meets) continue;
      const d=V(dx,b.y-a.y,dz);
      if (look && d.lengthSq()>.0001 && look(V(a.x,a.y+.04,a.z),d.clone().normalize(),d.length())) continue;
      this.combine(a,b,now);
      L.splice(j--,1);
    }
    const m=new T.Matrix4();
    L.forEach((o,i) => {
      let x0=Infinity, z0=Infinity, x1=-Infinity, z1=-Infinity;
      for (let k=0; k<4; k++) {
        const l=o.lobes[k], a=this.sources[k];
        if (!l) { a.setXYZW(i,0,0,-20,0); continue; }
        const r=radius(l,now), pad=r+.09;
        x0=Math.min(x0,l.x-pad); x1=Math.max(x1,l.x+pad);
        z0=Math.min(z0,l.z-pad); z1=Math.max(z1,l.z+pad);
        a.setXYZW(i,l.x,l.z,r,l.born);
      }
      const x=(x0+x1)/2,z=(z0+z1)/2;
      m.makeBasis(V(1,o.dx,0),V(-o.dx,1,-o.dz).normalize(),V(0,o.dz,1)).scale(V(x1-x0,1,z1-z0));
      m.setPosition(x,o.y+.005+(x-o.x)*o.dx+(z-o.z)*o.dz,z);
      this.mesh.setMatrixAt(i,m);
    });
    this.mesh.count=L.length;
    for (const attr of [...this.sources,this.mesh.instanceMatrix]) attr.needsUpdate=true;
  }
}

// The ape has two fingers and a thumb. Pressure pads and interrupted creases
// are specified in local palm coordinates and mirrored for the other hand.
function printMaterial() {
  const mat = stain();
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms,{ uN:noise(), uT:goreClock, uCheese:cheese });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute vec3 stamp; varying vec2 palm; varying vec3 ink;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      palm=position.xy*vec2(stamp.x,1.); ink=stamp;`);
    s.fragmentShader=s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec2 palm; varying vec3 ink; uniform float uT; uniform sampler3D uN; uniform bool uCheese;
      float padAt(vec2 pt,vec2 center,vec2 size,float tilt){
        vec2 p=pt-center;
        return 1.-length(vec2(p.x+tilt*p.y,p.y)/size);
      }`)
      .replace('#include <color_fragment>', `
       vec2 p=palm;
       float age=uT-ink.y;
       vec4 grain=texture(uN,vec3(p*2.,fract(ink.y)));
       float h=padAt(p,vec2(.055,-.129),vec2(.237,.233),.06);
       h=max(h,padAt(p,vec2(-.118,-.152),vec2(.121,.173),.3));
       h=max(h,padAt(p,vec2(-.292,.04),vec2(.09,.164),.61));
       h=max(h,padAt(p,vec2(-.07,.211),vec2(.085,.174),.09));
       h=max(h,padAt(p,vec2(.157,.192),vec2(.086,.156),-.22));
       h=max(h,padAt(p,vec2(-.087,.39),vec2(.08,.075),.1));
       h=max(h,padAt(p,vec2(.193,.357),vec2(.073,.079),-.1));
       float crease=abs(p.y+.087-.27*p.x+.86*p.x*p.x+.018*grain.a);
       float ridge=sin(length((p+vec2(.05,.14))*vec2(1.,.78))*312.+grain.r*4.);
       float contact=h+.19*(grain.r-.54)+.19*(grain.a-.5)-.22*(1.-ink.z);
       float alpha=smoothstep(.0,.083,contact)*(.62+.21*grain.a+.08*ridge)
        *(.42+.58*smoothstep(.001,.009,crease))*ink.z*(1.-smoothstep(135.,155.,age));
       if(alpha<.02)discard;
       float dry=smoothstep(6.,90.,age);
       diffuseColor=vec4(mix(vec3(.235,.002,.006),vec3(.038,.003,.002),dry),alpha);
       if (uCheese) diffuseColor.rgb=mix(vec3(1.,.63,.028),vec3(.81,.31,.01),dry)*(.75+.4*grain.r);`)
      .replace('#include <specularmap_fragment>','float specularStrength=.44*(1.-dry);');
  };
  return mat;
}

export class Handprints {
  constructor(scene) {
    this.max=96;
    const geo=new T.PlaneGeometry();
    this.ink=attribute(geo,'stamp',this.max,3);
    this.mesh=batch(scene,geo,printMaterial(),this.max);
    this.clear();
  }
  clear() { this.made=this.mesh.count=0; this.contacts=new WeakMap(); }
  touch(view, hand, pose, surface, pools) {
    const states=this.contacts.get(view) || [{},{}];
    this.contacts.set(view,states);
    const s=states[hand], now=goreClock.value;
    if (now<(s.due || 0)) return;
    s.due=now+.03;
    if (!(view.transfer?.[hand] >= .11) && !pools.contains(pose.p,true)) {
      s.down=false;
      return;
    }
    const hit=surface(pose.p);
    if (!hit) { s.down=false; return; }
    const { p,n }=hit;
    if (s.down && s.last.distanceToSquared(p)<.0324) return;
    if (now<(s.cool || 0)) return;
    s.last=p; s.down=true; s.cool=now+.18;
    if (n.y>.74 && pools.contains(p,true)) { view.soak(hand,.63); return; }
    const level=view.transfer?.[hand] || 0;
    if (level<.11) return;
    const fingers=V(0,0,-1).applyQuaternion(pose.q).projectOnPlane(n);
    if (fingers.lengthSq()<.04) fingers.set(0,1,0).applyQuaternion(pose.q).projectOnPlane(n);
    fingers.normalize();
    const across=V().crossVectors(fingers,n).normalize();
    const matrix=new T.Matrix4().makeBasis(across,fingers,n).scale(V(.17,.195,1));
    matrix.setPosition(p.clone().addScaledVector(n,.004));
    const i=this.made++ % this.max;
    this.ink.setXYZ(i,hand ? 1 : -1,now,.4+.6*level);
    this.mesh.setMatrixAt(i,matrix);
    this.mesh.count=Math.min(this.made,this.max);
    this.mesh.instanceMatrix.needsUpdate=this.ink.needsUpdate=true;
    view.transfer[hand]*=.69;
  }
}
