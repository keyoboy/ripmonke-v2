// All targets are relative to the same rest-space anatomy as the cut tools.
// The blood vessels are already part of each organ when the targets are made.
import { BufferAttribute, Vector3 } from '../vendor/three.module.js';

export function vitalTargets(geometry, list, parts, B) {
  if (B.flags.sliced) return geometry;
  const targets = new Map();
  let offset = 0;
  for (let i=0; i<list.length; i++) {
    const name = list[i].name, p = parts[i].pos, start = offset;
    offset += p.length;
    const mode = name === 'heart' ? 'pulse' :
      !B.gib && /^lung[LR]$/.test(name) ? 'breath' :
      !B.gib && (name === 'jaw' || name === 'tongue') ? 'hinge' : null;
    if (!mode) continue;
    if (!targets.has(mode)) {
      const buffer = new BufferAttribute(new Float32Array(geometry.attributes.position.array.length),3);
      buffer.name = mode;
      targets.set(mode, buffer);
    }
    const out = targets.get(mode).array;
    for (let k=0; k<p.length; k+=3) {
      const x=p[k], y=p[k+1], z=p[k+2], j=start+k;
      if (mode === 'pulse') {
        // Systole shortens the ventricles towards the roots of the arteries.
        const force = Math.min(1, Math.max(0, (.281-y)*21));
        out[j] = (.013-x)*.115*force;
        out[j+1] = (.278-y)*.105*force;
        out[j+2] = (.012-z)*.13*force;
      } else if (mode === 'breath') {
        out[j] = (x-Math.sign(x)*.017)*.07;
        out[j+1] = (y-.303)*.091;
        out[j+2] = (z+.024)*.105;
      } else {
        // Hinge just below the ear. The tongue follows part of the rotation.
        const angle = name === 'tongue' ? .32 : .54, s=Math.sin(angle), c=Math.cos(angle)-1;
        out[j+1] = c*(y-.455) - s*(z-.003);
        out[j+2] = s*(y-.455) + c*(z-.003);
      }
    }
  }
  if (targets.size) {
    geometry.morphTargetsRelative = true;
    geometry.morphAttributes.position = [...targets.values()];
  }
  return geometry;
}

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo,v));
function swing(view, head, dt) {
  const o = head.g, j = view.mandible ||= {
    angle: .18, velocity: 2, last: o.position.clone(), speed: new Vector3()
  };
  const up = new Vector3(0,1,0).applyQuaternion(o.quaternion);
  const travel = o.position.clone().sub(j.last);
  const speed = travel.lengthSq() < .16 ? travel.divideScalar(Math.max(dt,.001)) : new Vector3();
  const kick = clamp((speed.dot(up)-j.speed.dot(up))*1.7,-4,4);
  j.last.copy(o.position); j.speed.copy(speed);
  j.velocity += kick;
  for (let t=Math.min(.08,dt); t>0; t-=1/120) {
    const step = Math.min(t,1/120);
    j.velocity += (37*up.y + 15 - 74*j.angle - 5.4*j.velocity)*step;
    j.angle += j.velocity*step;
    if (j.angle > 1 || j.angle < 0) {
      j.angle = clamp(j.angle,0,1);
      j.velocity *= -.24;
    }
  }
  return j.angle;
}

export function updateVitals(view, dt, time) {
  const { model, parts } = view, head = parts.get(1), face = head?.fur;
  const key = face?.morphTargetDictionary?.jaw;
  let open = key == null ? 0 : face.morphTargetInfluences[key];
  if (head && model.body(1)?.flags.jaw) {
    open = Math.max(open, swing(view, head, dt));
    if (key != null) face.morphTargetInfluences[key] = open;
  } else view.mandible = null;
  const t = time + model.id*.137;
  for (const [id,P] of parts) {
    const obj = P.gore, keys = obj?.morphTargetDictionary;
    if (!keys) continue;
    const weights = obj.morphTargetInfluences;
    if (keys.hinge != null) weights[keys.hinge] = id === 1 ? open : 0;
    if (keys.breath != null) {
      const target = model.alive ? .5 - .5*Math.cos(t*1.72) : 0;
      weights[keys.breath] += (target - weights[keys.breath])*(1-Math.exp(-dt*6));
    }
    if (keys.pulse != null) {
      const B = model.body(id);
      if (B.item === 'heart') P.isolated = (P.isolated || 0)+dt;
      const energy = B.item === 'heart' ? Math.max(0, 1-P.isolated/5) : +model.alive;
      const phase = (t*1.24)%1, wave = x => Math.exp(-x*x);
      weights[keys.pulse] = energy*(wave((phase-.17)*11)+.36*wave((phase-.39)*15));
    }
  }
}
