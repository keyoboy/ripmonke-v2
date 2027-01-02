// A repair describes the damaged region in the original model's coordinates.
// Only this small description travels with the replacement player. Collision,
// controls and the player's pose are already restored on the first frame.
import { BufferAttribute } from '../vendor/three.module.js';
import { PARTS, jointsFor, ROBOT } from './ape.js';
import { MADE, madeOf } from './meat.js';

const dot = (p,n) => p[0]*n[0]+p[1]*n[1]+p[2]*n[2];
const clamp = x => Math.max(0, Math.min(1,x));
const wave = .53, muscle = .64, skin = 1.28, coat = .60;
export const DURATION = skin + wave + coat + .14;

// Work from the current body, so a piece already sewn back on stays in place.
export function growthPlan(model) {
  const plan = [], linked = model.connected(0), joints = jointsFor(model.shape);
  for (const [b,part] of PARTS.entries()) {
    const B = model.body(b), parent = joints.find(j=>j.b===part);
    const spots = [];
    const whole = !B || !linked.has(b) || B.flags.smashed;
    const axis = b < 2 ? [0,1,0] : parent.axis;
    if (whole) {
      const previous = parent && plan.find(o=>o.b===PARTS.indexOf(parent.a));
      // The next bone starts when growth has reached its joint.
      const delay = previous?.axis ? previous.delay + .44 : 0;
      plan.push({ b, axis, delay });
      continue;
    }
    if (B.flags.sliced) {
      const cut = model.ops.find(o=>o.t==='slice' && o.b===b &&
        B.meshes.some(m=>m.name==='cut' && m.cid===o.id));
      if (cut) {
        const sign = dot(B.center,cut.n) > cut.d ? -1 : 1;
        plan.push({ b, axis:cut.n.map(x=>sign*x), start:cut.d*sign, delay:0 });
        continue;
      }
    }
    if (B.flags.chest || B.flags.face) {
      const inside = B.meshes.filter(m=>!m.fur && m.kind!=='gore' &&
        !(m.name==='ribs' && B.flags.cracks)).map(m=>m.name);
      plan.push({ b, flap:true, inside, delay:0 });
      continue;
    }
    for (const j of model.joints) {
      if (!j.state || (j.a!==b && j.b!==b)) continue;
      spots.push([...j.anchor, j.state===1 ? .083 : .068]);
    }
    for (const name of B.flags.cracks || []) {
      const center = model.asset.meshes.ribs.center;
      spots.push([name[3] === 'L' ? .063 : -.063, .335-Number(name[4])*.03, center[2]+.057, .069]);
    }
    if (B.flags.jaw) spots.push([0,.427,.084,.072]);
    for (const [x,y,z,r] of B.wounds) {
      const size = r>5 ? .045 : Math.min(.106,Math.max(.036,Math.abs(r)));
      spots.push([x,y,z,size]);
    }
    if (spots.length) plan.push({b,spots,delay:0});
  }
  return plan;
}

// A single scalar per vertex keeps each layer in the same draw as the rest
// of the part. Bone, muscle, dermis and coat follow one another along it.
export function growthTimes(region, list, parts) {
  const values = new Float32Array(parts.reduce((n,g)=>n+g.pos.length/3,0));
  const n = region.axis || [0,1,0];
  let low=Infinity, high=-Infinity;
  const project = (p,i) => n[0]*p[i]+n[1]*p[i+1]+n[2]*p[i+2];
  if (!region.spots) for (const {pos:p} of parts) for (let i=0;i<p.length;i+=3) {
    const d=project(p,i);
    low=Math.min(low,d); high=Math.max(high,d);
  }
  low = region.start ?? low;
  let index = 0;
  for (let k=0;k<parts.length;k++) {
    const m=list[k], p=parts[k].pos, bone=madeOf(m.name)===MADE.bone;
    const keep = region.flap && (m.fur ? !['flap','flap_inner'].includes(m.kind) : region.inside.includes(m.name));
    const delay = m.fur ? skin : bone ? 0 : m.kind==='flap_inner' ? skin-.09 : muscle;
    for (let i=0;i<p.length;i+=3) {
      let t;
      if (region.spots) {
        // Close small wounds from the perimeter inwards.
        t = -1;
        for (const [x,y,z,r] of region.spots) {
          const d = 1 - Math.hypot(p[i]-x,p[i+1]-y,p[i+2]-z)/r;
          if (d>t) t=d;
        }
      } else t = (project(p,i)-low)/Math.max(.001,high-low);
      values[index++] = keep || t<-.00001 ? -1 : delay + wave*clamp(t);
    }
  }
  return new BufferAttribute(values,1);
}

// These materials belong to one repair. The normal shaders and cached avatar
// geometries stay untouched, including the morphs used by speech and blinking.
export function growing(mat, clock, outer, shape) {
  const base = mat.onBeforeCompile, key = mat.customProgramCacheKey();
  const metal = shape===ROBOT;
  mat.customProgramCacheKey = () => key+'-grow-'+Number(metal);
  mat.onBeforeCompile = (s,r) => {
    base.call(mat,s,r);
    s.uniforms.uGrowth = clock;
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute float growAt;
      uniform float uGrowth;
      varying float vBorn;`).replace('#include <project_vertex>', `
      vBorn = growAt;
      if (growAt >= 0.) {
        float thickness = smoothstep(0., ${outer ? '.54' : '.24'}, uGrowth - growAt);
        transformed -= objectNormal * ((1. - thickness) * ${outer ? '.008' : '.0014'});
      }
      #include <project_vertex>`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying float vBorn;
      uniform float uGrowth;`).replace('#include <normal_fragment_begin>', `
      if (vBorn >= 0.) {
        vec3 restPoint = ${outer ? 'vRest' : 'vG'};
        vec4 cells = texture(uN, restPoint*18.);
        float since = uGrowth - vBorn + (cells.r-.5)*.11 + (cells.a-.5)*.028;
        if (since < 0.) discard;
        float edge = 1.-smoothstep(.0,.062,since);
        ${outer ? `
        float fiber = .5+.5*sin(dot(restPoint,vec3(354.,123.,285.))+cells.r*5.);
        vec3 middle = ${metal ? 'vec3(.19,.24,.28)' : 'vec3(.42,.043,.046)'};
        vec3 surface = ${metal ? 'vec3(.41,.50,.53)' : 'vec3(.74,.32,.235)'};
        vec3 tissue = mix(middle,surface,smoothstep(.10,.36,since));
        tissue *= .60+.37*cells.a+.25*fiber;
        if (uCheese) { float depth; tissue=cheddar(restPoint,.24+.5*cells.r,depth); }
        float cover = smoothstep(.36, ${coat.toFixed(2)}, since);
        diffuseColor.rgb = mix(tissue,diffuseColor.rgb,cover);
        edge += .36*(1.-smoothstep(.0,.067,abs(since-.49)));
        ` : ''}
        totalEmissiveRadiance += ${metal ? 'vec3(.18,.65,.92)' : 'vec3(1.,.48,.17)'} * edge;
      }
      #include <normal_fragment_begin>`);
  };
  return mat;
}
