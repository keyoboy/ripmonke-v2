// Draws apes (whole, open and in pieces) and player avatars.
import * as THREE from '../vendor/three.module.js';
import { mergeGeometry } from './slice.js';
import { PARTS, SHAPES, jointsFor, S, COLORS, FLESHY, GIGA, THRAGG } from './ape.js';
import { basis } from './anim.js';
import { Lean } from './lean.js';
import { Spine } from './spine.js';
import { goreMaterial, furMaterial, setWounds, bloodied } from './gore.js';
import { isRib } from './ribs.js';
import { vascular, organSurface } from './tissue.js';
import { madeOf, MADE } from './meat.js';
import { Fingers, Whole, GIGA_HAND } from './fingers.js';
import { C, FONT, words, smear, ink } from './theme.js';
import { Cam } from './vlog.js';
import { makeEagle, recoil, fire } from './eagle.js';
import { cheese, cheesePiece } from './cheese.js';
import { growing, growthTimes, DURATION } from './regrow.js';
import { vitalTargets } from './vitals.js';
import { faceTargets } from './mood.js';
import { holes } from './gun.js';

// The arms reach into the chest and the shoulders into the head: [middle z, half width, half depth, from this height up]
const IN_CHEST = [.010, .158, .127, -1], IN_HEAD = [.026, .097, .092, .374], GIGA_CHEST = [.012, .170, .124, -2], GIGA_HEAD = [.030, .104, .096, .370];

let tex, chad, royal, goreMat; const cache = new Map(), furs = new Map(), wornFurs = [];
const dyed = shape => !shape || shape === GIGA; // the others have no purple fur to dye
/** The picture a body is painted with. */
export const coat = shape => (shape === GIGA ? chad : shape === THRAGG ? royal : tex);
const hide = (wounds, color, shape) => furMaterial(coat(shape), wounds, dyed(shape) ? color : 0, shape);
/** The fur of everybody who looks like that. worn: on a player, who must not look out through their own skin. */
const shared = (color, shape, worn) => { const k = [dyed(shape) ? color : 0, shape, +worn].join(); if (!furs.has(k)) { const m = hide([], color, shape); if (worn) m.side = THREE.FrontSide; furs.set(k, m); } return furs.get(k); };

/** Fur for something that is not an ape: a toy, say. */
export const furOf = (color, shape) => shared(color, shape, false);

export async function initApeView(base = 'assets/') {
  const load = async f => { const t = await new THREE.TextureLoader().loadAsync(base + f); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.magFilter = THREE.LinearFilter; return t; };
  const soft = f => load(f).catch(e => { console.warn(f, e); return null; });
  let classic;
  [tex, classic, chad, royal] = await Promise.all([load('amethyst.webp'), load('ape.png'), soft('giga.webp'), soft('thragg.webp')]); if (royal) royal.magFilter = THREE.NearestFilter; /* painted in big squares */ chad ||= classic; royal ||= classic;
  COLORS.forEach((_, i) => { shared(i, 0, false); wornFurs[i] = shared(i, 0, true); });
  goreMat = goreMaterial();
}

/** One of everything a body can look like, as [material, bends with bones]. */
export function looks() {
  // Keep both common repair programs warm between heals on a headset.
  const coat = hide([],0,0);
  coat.side = THREE.FrontSide;
  const clock = { value: 0 };
  return [...SHAPES.flatMap((_, s) => [[shared(0, s, true)], [shared(0, s, false)]]),
    [goreMat], [goreMat, true], [growing(coat,clock,true,0)], [growing(goreMaterial(),clock,false,0)]];
}

export function toBuffer(g) {
  const b = new THREE.BufferGeometry();
  b.setAttribute('position', new THREE.BufferAttribute(g.pos, 3)); b.setAttribute('normal', new THREE.BufferAttribute(g.nor, 3));
  b.setAttribute('uv', new THREE.BufferAttribute(g.uv, 2)); b.setAttribute('color', new THREE.BufferAttribute(g.col, 4, true));
  b.setIndex(new THREE.BufferAttribute(g.idx, 1)); return b;
}

// The shop mannequin may populate this cache before the first player spawns.
// Both paths must build the same buffers, including the facial morphs.
function intact(part, shape, meshes) {
  const key = part + shape;
  if (!cache.has(key)) {
    const geometry = toBuffer(mergeGeometry(meshes.map(m => m.geo)));
    cache.set(key, faceTargets(geometry, meshes));
  }
  return cache.get(key);
}

/** Writes on an organ or a bone what it is made of, and how much light gets to it inside an opened body. */
const surfaceType = { skull: MADE.skull, skullcap: MADE.crown, ribs: MADE.rib, liver: MADE.liver, kidneyL: MADE.kidney, kidneyR: MADE.kidney, jaw: MADE.enamel };
export function tagged(m, B) {
  if (m.fur || m.kind === 'gore') return m.geo; // cut faces know it already
  const g = B.flags.sliced ? m.geo : organSurface(m.geo,m.name);
  const n = g.pos.length / 3, uv = new Float32Array(n * 2), made = isRib(m.name) ? MADE.rib : surfaceType[m.name] ?? madeOf(m.name), deep = !B.item && !B.flags.flap && (B.flags.chest || B.flags.face);
  for (let i = 0; i < n; i++) {
    if ((made === MADE.rib || m.name === 'cage') && g.uv[i*2+1] === MADE.marrow) {
      uv[i*2] = g.uv[i*2]; uv[i*2+1] = MADE.marrow; continue;
    }
    uv[i * 2] = deep ? Math.min(1, Math.max(.30, .30 + .75 * (g.pos[i * 3 + 2] + .10) / .17)) : 1; uv[i * 2 + 1] = made; }
  const base = { ...g, uv };
  const paths = !B.flags.sliced && m.kind === 'item' && vascular(g, m.name, MADE.vessel);
  return paths ? mergeGeometry([base, paths]) : base;
}

/** Every kind of hand as it is before anybody cuts it. */
const hands = new Map(), unhurt = (model, part, side) => { const k = part + model.shape; if (!hands.has(k)) hands.set(k, new Whole(Object.values(model.shape ? model.asset.shapes[model.shape] : model.asset.meshes).filter(m => m.part === part), side, model.shape)); return hands.get(k); };

export class ApeView {
  constructor(scene, model, worn = false) { this.worn = worn; this.scene = scene; this.model = model; this.parts = new Map(); this.root = new THREE.Group(); scene.add(this.root); for (const B of model.bodies.values()) this.sync(B); this.raws(); this.loosePieces(); }
  regrow(plan, age = 0) {
    if (!plan?.length) return;
    this.growth = { plan, age };
    for (const region of plan) {
      const B = this.model.body(region.b);
      if (B && age < region.delay + DURATION) this.sync(B, region);
    }
  }

  // Send the current position in the animation to a friend joining mid-heal.
  repairing() {
    if (!this.growth) return;
    const { plan, age } = this.growth;
    const grow = plan.filter(o => this.parts.get(o.b)?.repair);
    if (grow.length) return { grow, age };
  }

  advanceGrowth(dt) {
    if (!this.growth) return;
    this.growth.age += dt;
    let active = false, finished = false;
    for (const region of this.growth.plan) {
      const P = this.parts.get(region.b);
      if (!P?.repair) continue;
      P.repair.clock.value = this.growth.age - region.delay;
      if (P.repair.clock.value < DURATION) active = true;
      else { this.sync(this.model.body(region.b)); finished = true; }
    }
    // A second hit may have detached the hand while its repair was visible.
    if (finished && this.hasPieces) this.loosePieces();
    if (finished && this.stain) for (const h of [0,1]) if (this.stain[h]) this.soak(h,0);
    if (!active) this.growth = null;
  }

  // Switch existing bodies in place. Neither the physical parts nor their
  // replay records are replaced, even during a grip or a partial heal.
  refreshCheese() {
    for (const [id,P] of this.parts) {
      const B=this.model.body(id);
      if ((P.gore || P.repair) && (B.part==='Head' || B.part==='Body')) this.sync(B,P.repair?.region);
    }
    this.raws();
    this.loosePieces();
  }

  // Connected limbs may change sides of a cut without their meshes changing.
  // Keep their real meshes for grabs, shadows and reattachment.
  loosePieces() {
    if (!cheese.value && !this.hasPieces) return;
    this.hasPieces=false;
    const linked=this.model.connected(0);
    for (const [id,P] of this.parts) {
      const B=this.model.body(id);
      const loose=cheese.value && (!linked.has(id) || B.flags.smashed || B.gib);
      if (loose) this.hasPieces=true;
      if (!!P.wedge===!!loose) continue;
      if (loose) {
        const parts=B.meshes.filter(m=>m.kind!=='gore' && m.kind!=='rag' && !(B.flags.spine && m.name==='spine'));
        const axis=!B.flags.sliced && !B.item && jointsFor(this.model.shape).find(j=>j.b===B.part)?.axis;
        const geo=toBuffer(cheesePiece(parts.length ? parts : B.meshes,axis));
        const o=P.wedge=new THREE.Mesh(geo,goreMat ||= goreMaterial());
        o.position.set(...B.center).negate();
        o.receiveShadow=true;
        P.g.add(o);
      } else this.clearWedge(P);
      for (const o of [P.fur,P.gore,P.spine?.mesh]) if (o) o.visible=!loose;
    }
  }

  clearWedge(P) {
    if (!P.wedge) return;
    P.g.remove(P.wedge);
    P.wedge.geometry.dispose();
    P.wedge=null;
  }

  sync(B, region = null) {
    let P = this.parts.get(B.id);
    if (!P) {
      P = { g: new THREE.Group(), fur: null, gore: null, own: [], p: new THREE.Vector3(), q: new THREE.Quaternion(), tp: new THREE.Vector3(), tq: new THREE.Quaternion(), fresh: true };
      this.parts.set(B.id, P); this.root.add(P.g);
    }
    this.clearWedge(P);
    if (P.repair) {
      P.mat?.dispose();
      P.mat = P.repair = null;
    }
    const clock = region && { value: this.growth.age - region.delay };
    if (region) {
      P.mat?.dispose();
      P.repair = { region, clock };
      P.mat = growing(hide(B.wounds,this.model.color,this.model.shape), clock, true, this.model.shape);
    }
    for (const o of P.own) o.dispose(); P.own = [];
    for (const k of ['fur', 'gore']) if (P[k]) { P.g.remove(P[k]); P[k] = null; }
    const mk = (list, mat) => {
      let geo;
      if (B.pristine && !region) geo = intact(B.part, this.model.shape, list);
      else {
        // The cut section must still line up with its other half. Only
        // substitute whole organs. Ribs stay individually grabbable.
        const fill=cheese.value && !B.flags.sliced && !B.gib && (B.part==='Body' || B.part==='Head');
        const parts=list.map(m=>fill && !m.fur && (m.name==='skull' ||
          (m.kind==='item' && m.name!=='ribs' && !isRib(m.name))) ? cheesePiece([m],null,true) : tagged(m,B));
        let g = mergeGeometry(parts);
        if (!g) return null;
        // A one-mesh merge returns the asset arrays. Fingers bend them in
        // place, so never let a grip change another player's resting hand.
        if (parts.length === 1 && B.part.startsWith('Hand')) g = { ...g, pos:g.pos.slice(), nor:g.nor.slice() };
        geo = toBuffer(g);
        if (list[0].fur) faceTargets(geo,list);
        else if (!fill) vitalTargets(geo,list,parts,B);
        if (region) geo.setAttribute('growAt',growthTimes(region,list,parts));
        P.own.push(geo);
      }
      const o = new THREE.Mesh(geo, mat); o.position.set(-B.center[0], -B.center[1], -B.center[2]); o.receiveShadow = true; P.g.add(o); return o;
    };
    const fur = B.meshes.filter(m => m.fur), loose = B.flags.spine ? B.meshes.find(m => m.name === 'spine') : null, gore = B.open || region ? B.meshes.filter(m => !m.fur && m !== loose) : [];
    if (fur.length) P.fur = mk(fur, P.mat || (B.wounds.length ? (P.mat = hide(B.wounds, this.model.color, this.model.shape)) : shared(this.model.color, this.model.shape, this.worn)));
    if (gore.length) {
      const mat = region ? growing(goreMaterial(),clock,false,this.model.shape) : goreMat;
      if (region) P.own.push(mat);
      P.gore = mk(gore,mat);
    }
    if (P.mat) { setWounds(P.mat, B.wounds); this.sides(P, B); }
    const old = P.spine; if (old) { this.root.remove(old.mesh); old.dispose(); P.spine = null; }
    if (loose) { P.spine = new Spine(loose.geo, toBuffer(tagged(loose, B)), goreMat, B.center, old); this.root.add(P.spine.mesh); }
    P.center = B.center;
  }
  /** Roughly the shape it has right now: a stretched ball { p, q, h } for every piece. */
  blobs() { const L = []; for (const P of this.parts.values()) { const G = (P.fur || P.gore)?.geometry; if (!G) continue; if (!G.boundingBox) G.computeBoundingBox(); const b = G.boundingBox; L.push({ p: b.getCenter(new THREE.Vector3()).sub(new THREE.Vector3(...P.center)).applyQuaternion(P.g.quaternion).add(P.g.position), q: P.g.quaternion, h: b.getSize(new THREE.Vector3()).multiplyScalar(.5).addScalar(.004) }); } return L; }
  /** This piece's own fur, for when it no longer looks like everyone else's. */
  own(B) { const P = this.parts.get(B.id); if (!P) return null; if (!P.mat) { P.mat = hide(B.wounds, this.model.color, this.model.shape); if (P.fur) P.fur.material = P.mat; } this.sides(P, B); return P.mat; }
  wound(B) { const m = this.own(B); if (m) setWounds(m, B.wounds); }
  /** Once a body is open, whatever sticks into it from outside looks like flesh in there. */
  raws() {
    const all = [...this.model.bodies.values()], open = (part, flag) => all.some(B => B.part === part && B.flags[flag]), chest = open('Body', 'chest'), face = open('Head', 'face');
    if (chest || face) for (const B of all) { const big = this.model.shape === GIGA, r = chest && B.part[0] === 'U' ? (big ? GIGA_CHEST : IN_CHEST) : face && B.part === 'Body' ? (big ? GIGA_HEAD : IN_HEAD) : null; if (r && !B.item && !B.flags.flap) this.own(B)?.userData.raw.value.set(...r); }
  }
  /** Blood on a hand. It creeps up the arm the more you do. Healing gives a fresh body, so it washes off. */
  soak(h, more) {
    this.transfer ||= [0,0];
    this.transfer[h] = Math.min(1, this.transfer[h] + more);
    const k = (this.stain ||= [0, 0])[h] = Math.min(1, this.stain[h] + more), x = h ? -1 : 1, hand = this.model.body(6 + h), arm = this.model.body(4 + h);
    if (hand && k) this.own(hand)?.userData.soak.value.set(.275 * x, -.33, .235, .055 + .16 * k); if (arm && k > .45) this.own(arm)?.userData.soak.value.set(.29 * x, -.215, .15, .04 + .26 * (k - .45));
    const all = (this.stain[0] + this.stain[1]) / 2, body = this.model.body(0), head = this.model.body(1); // then it is all over them
    if (body && all > .25) this.own(body)?.userData.soak.value.set(.03, .29, .15, .05 + .26 * (all - .25)); if (head && all > .45) this.own(head)?.userData.soak.value.set(-.03, .46, .14, .04 + .17 * (all - .45));
  }
  /** A body you wear only shows its inside once it is open, so you never look out through your own skin. */
  sides(P, B) { const s = this.worn && !B.open && !holes(B) ? THREE.FrontSide : THREE.DoubleSide; if (P.mat.side !== s) { P.mat.side = s; P.mat.needsUpdate = true; } }
  /** Refreshes what an op touched. r is the record returned by Ape.apply. */
  changed(op, r) {
    // A new injury takes priority over an unfinished repair on that part.
    if (this.growth) for (const b of [op.b, r.dislocated?.a, r.dislocated?.b]) {
      if (this.parts.get(b)?.repair && this.model.body(b) && !r.changed?.some(B=>B.id===b)) this.sync(this.model.body(b));
    }
    if (op.t === 'wound') {
      if (this.hasPieces && this.growth) this.loosePieces();
      return this.wound(this.model.body(op.b));
    }
    for (const B of r.changed || []) if (this.model.body(B.id)) this.sync(B);
    for (const B of r.added || []) { this.sync(B); const P = this.parts.get(B.id), Q = r.from && this.parts.get(r.from.id); if (Q) { P.g.position.copy(Q.g.position); P.g.quaternion.copy(Q.g.quaternion); } }
    for (const B of r.removed || []) this.drop(B.id);
    this.loosePieces(); if (r.soaked) this.wound(r.soaked); if (op.t !== 'tear') this.raws();
  }
  /** Bends the fingers of a hand that is part of a player. curl: see fingers.js. */
  fingers(P, B, curl) {
    let told = null; const side = B.part === 'HandL' ? 1 : -1;
    for (const k of ['fur', 'gore']) {
      const o = P[k]; if (!o) continue; let F = o.userData.fingers; if (!F) {
        if (!P.own.includes(o.geometry)) P.own.push(o.geometry = o.geometry.clone()); told ||= unhurt(this.model, B.part, side).numbers(B.meshes); const L = B.meshes.filter(m => (k === 'fur') === !!m.fur).map(m => told.get(m)), part = new Uint8Array(L.reduce((n, a) => n + a.length, 0)); let n = 0; for (const a of L) { part.set(a, n); n += a.length; }
        F = o.userData.fingers = new Fingers(o.geometry, side, { part, thumb: (!this.model.shape || this.model.shape === FLESHY) && this.model.asset.thumb, ...(this.model.shape === GIGA && GIGA_HAND) }); o.geometry.setAttribute('rest', new THREE.BufferAttribute(F.p0, 3)); // holes, wounds and blood stay where they are on a finger that bends
      } F.set(curl);
    }
  }
  /** Another fur colour. */
  dye(c) { if (this.model.color === c) return; this.model.color = c; if (!dyed(this.model.shape)) return; for (const [id, P] of this.parts) { P.mat?.dispose(); P.mat = null; const B = this.model.body(id); if (B) this.sync(B, P.repair?.region); } this.loosePieces(); this.raws(); if (this.stain) for (const h of [0, 1]) this.soak(h, 0); }
  drop(id) { const P = this.parts.get(id); if (!P) return; this.clearWedge(P); this.root.remove(P.g); if (P.spine) { this.root.remove(P.spine.mesh); P.spine.dispose(); } P.own.forEach(o => o.dispose()); P.mat?.dispose(); this.parts.delete(id); }
  dispose() { for (const id of [...this.parts.keys()]) this.drop(id); this.scene.remove(this.root); }
}

// ---------------------------------------------------------------- player avatars
const V = (...a) => new THREE.Vector3(...a);

/** A pose { p, q } made of real numbers. One that is not would never go away again: everything that follows it smoothly would be lost with it. */
export const sane = o => Number.isFinite(o.p.x + o.p.y + o.p.z + o.q.x + o.q.y + o.q.z + o.q.w);

export class Avatar {
  constructor(scene, asset, { local = false, name = '', bare = false } = {}) {
    this.root = new THREE.Group(); scene.add(this.root); this.parts = {}; this.local = local; this.yaw = null;
    const hand = Object.values(asset.meshes);
    for (const p of PARTS) {
      const g = this.parts[p] = new THREE.Group(); g.userData.pivot = V(...(p === 'Body' ? [0, .61 * S, 0] : [0, .80 * S, .02])); this.root.add(g); if (bare) continue;
      const geo = intact(p, 0, hand.filter(m => m.part === p && m.fur)), o = new THREE.Mesh(geo, wornFurs[0]); o.receiveShadow = true; o.frustumCulled = false; g.add(o);
    }
    this.fit(0); if (!bare) for (const g of Object.values(this.parts)) g.children[0].position.copy(g.userData.pivot).negate();
    // rest hand: fingers point down and forward. Holding a controller, the fingers point along its -Z, the palms face each other and the thumbs are up
    this.handRest = basis(V(0, -.76, .65).normalize(), V(0, .65, .76)).invert();
    this.grasp = [0, 1].map(i => basis(V(0, 0, -1), V(i ? 1 : -1, 0, 0)).multiply(this.handRest)); this.curl = [[0, .16, .16], [0, .16, .16]]; this.roll = [0, 0];
    this.blades = [0, 1].map(() => { const b = makeBlade(); b.visible = false; this.root.add(b); return b; }); this.spears = [0, 1].map(() => { const b = makeSpikes(); b.visible = false; this.root.add(b); return b; }); this.tilt = new THREE.Quaternion();
    this.plat = [0, 1].map(() => { const m = new THREE.Mesh(new THREE.BoxGeometry(.34, .03, .34), new THREE.MeshBasicMaterial({ color: 0x18b4ff, transparent: true, opacity: .75 })); m.visible = false; scene.add(m); return m; });
    if (name) this.root.add(this.tag = nameTag(name)); this.lean = new Lean(); this.guns = [null, null]; this.cam = null; this.lens = null; // a camera in the hand; lens: what its screen shows
  }
  /** Takes on the joints of a body: see SHAPES. Says whether that changed anything. */
  fit(shape) {
    if (this.shape === shape) return false; this.shape = shape; const L = jointsFor(shape), at = n => V(...L.find(j => j.name === n).anchor);
    for (const p of PARTS) if (p !== 'Body' && p !== 'Head') this.parts[p].userData.pivot.copy(at({ U: 'shoulder', F: 'elbow', H: 'wrist' }[p[0]] + p.slice(-1)));
    this.arm = ['L', 'R'].map(s => {
      const sh = at('shoulder' + s), el = at('elbow' + s), wr = at('wrist' + s), d = el.clone().sub(sh), f = wr.clone().sub(el), pole = el.clone().sub(sh.clone().add(wr).multiplyScalar(.5));
      return { s, sh: sh.clone().sub(V(0, .61 * S, 0)), l1: d.length(), l2: f.length(), r1: basis(d.normalize(), pole).invert(), r2: basis(f.normalize(), pole).invert(), f };
    }); return true;
  }
  dye(c) { for (const g of Object.values(this.parts)) for (const o of g.children) if (wornFurs.includes(o.material)) o.material = wornFurs[c] || wornFurs[0]; }
  stainBlade(i) { for (const L of [this.blades, this.spears]) if (L[i].visible) { const b = L[i].userData.blood; b.value = Math.min(1, b.value + .5); } }
  fire(i) { if (this.guns[i]?.visible) fire(this.guns[i]); }
  /** Where a piece of this player's body is: c is its rest-space centre. */
  place(part, c) { const g = this.parts[part]; return { p: V(...c).sub(g.userData.pivot).multiply(g.scale).applyQuaternion(g.quaternion).add(g.position), q: g.quaternion, s: g.scale.x }; }
  /** head/hands are world poses {p,q}; hands are the wrists' target positions. */
  pose(head, hands, opt = {}, dt = .016) {
    if (![head, ...hands].every(sane)) return; // it stays where it was
    const turn = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), Math.PI);
    if (opt.tilt && Number.isFinite(opt.tilt.x + opt.tilt.y + opt.tilt.z + opt.tilt.w)) this.tilt.slerp(opt.tilt, this.local ? 1 : 1 - Math.exp(-dt * 18)); else this.tilt.identity(); // rolled over in the air
    const fwd = V(0, 0, -1).applyQuaternion(this.tilt.clone().invert().multiply(head.q)); let yaw = Math.atan2(fwd.x, fwd.z);
    if (Math.abs(fwd.y) > .93) yaw = this.yaw ?? yaw;
    if (this.yaw === null) this.yaw = yaw;
    let dy = Math.atan2(Math.sin(yaw - this.yaw), Math.cos(yaw - this.yaw)); this.yaw += dy * (1 - Math.exp(-dt * 13));
    const bq = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), this.yaw).premultiply(this.tilt); bq.multiply(this.lean.step(head, bq, dt));
    const neck = head.p.clone().add(V(0, -.105, this.local ? -.10 : -.04).applyQuaternion(bq));
    if (this.parts.Head) { this.parts.Head.position.copy(head.p); this.parts.Head.quaternion.copy(head.q).multiply(turn); }
    this.parts.Body.position.copy(neck); this.parts.Body.quaternion.copy(bq);
    this.arm.forEach((A, i) => {
      const armed = !!opt.gun?.[i] && !opt.gone?.[i], G0 = armed ? this.guns[i] || this.root.add(this.guns[i] = makeEagle()) && this.guns[i] : this.guns[i], H = armed ? recoil(G0, hands[i], dt) : hands[i], full = armed || !!opt.full?.[i]; /* no blade grows out of a hand that holds a hammer */ if (G0) { G0.visible = armed; if (armed) { G0.position.copy(H.p); G0.quaternion.copy(H.q); } }
      const hq = H.q.clone(), sh = A.sh.clone().applyQuaternion(bq).add(neck);
      const wrist = H.p.clone().add(V(0, 0, .05).applyQuaternion(hq));
      const to = wrist.clone().sub(sh), dist = Math.max(.02, to.length()), k = Math.max(1, dist / ((A.l1 + A.l2) * .995)), l1 = A.l1 * k, l2 = A.l2 * k;
      to.divideScalar(dist);
      const x = Math.min(l1, Math.max(-l1, (dist * dist + l1 * l1 - l2 * l2) / (2 * dist))), y = Math.sqrt(Math.max(0, l1 * l1 - x * x));
      const pole = V((A.s === 'L' ? 1 : -1) * .75, -.35, -.55).applyQuaternion(bq); pole.addScaledVector(to, -pole.dot(to)).normalize();
      const el = sh.clone().addScaledVector(to, x).addScaledVector(pole, y);
      const U = this.parts['UpperArm' + A.s], F = this.parts['Forearm' + A.s], G = this.parts['Hand' + A.s];
      U.position.copy(sh); U.quaternion.copy(basis(el.clone().sub(sh).normalize(), pole)).multiply(A.r1); U.scale.setScalar(k);
      F.position.copy(el); F.quaternion.copy(basis(wrist.clone().sub(el).normalize(), pole)).multiply(A.r2); F.scale.setScalar(k);
      G.position.copy(wrist); G.quaternion.copy(hq).multiply(this.grasp[i]);
      // the forearm turns along with the wrist, like real arm bones do
      { const r = F.quaternion.clone().invert().multiply(G.quaternion), f = A.f; let a = 2 * Math.atan2(r.x * f.x + r.y * f.y + r.z * f.z, r.w); while (a - this.roll[i] > Math.PI) a -= 2 * Math.PI; while (a - this.roll[i] < -Math.PI) a += 2 * Math.PI; if (Math.abs(a) > 4.4) a -= Math.sign(a) * 2 * Math.PI; this.roll[i] = a; F.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(f, a * .55)); }
      const b = this.blades[i]; b.visible = !!opt.blades && !full && !opt.gone?.[i]; if (!opt.blades) b.userData.blood.value = 0; const r = this.spears[i]; r.visible = !!opt.spear && !full && !opt.gone?.[i]; if (!opt.spear) r.userData.blood.value = 0; r.position.copy(H.p); r.quaternion.copy(hq);
      const dis = opt.dis; if (dis) { const n = 1 + i * 3, a = dis[n] === 1 ? .045 : 0, e = dis[n + 1] === 1 ? .05 : 0, w = dis[n + 2] === 1 ? .035 : 0; U.position.y -= a; F.position.y -= a * .6 + e; G.position.y -= e * .4 + w; } b.position.copy(H.p); b.quaternion.copy(hq);
    });
    if (this.tag) this.tag.position.copy(head.p).add(V(0, .3, 0));
    const c = opt.cam >= 0 && !opt.gone?.[opt.cam] ? opt.cam : -1; if (c >= 0) (this.cam ||= new Cam(this.root, this.lens)).pose(hands[c], c ? 1 : -1, opt.flip, head, V(0, 1, 0).applyQuaternion(this.tilt), opt.rec, dt); else if (this.cam) this.cam.g.visible = false;
  }
  dispose() { this.root.parent?.remove(this.root); this.plat.forEach(p => p.parent?.remove(p)); }
}

export function makeBlade() {
  const pos = [], idx = []; const N = 14;
  for (let i = 0; i <= N; i++) {
    const t = i / N, z = -(.05 + .63 * t), w = .058 * (1 - t ** 2.4) + .001, y = .05 * Math.sin(t * 2.1) - .05 * t * t, th = .016 * (1 - t * .85);
    pos.push(0, y + w, z, th, y + w * .2, z, 0, y - w * 1.1, z, -th, y + w * .2, z);
  }
  for (let i = 0; i < N; i++) for (let k = 0; k < 4; k++) { const a = i * 4 + k, b = i * 4 + (k + 1) % 4; idx.push(a, b, a + 4, b, b + 4, a + 4); }
  let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g = g.toNonIndexed(); g.computeVertexNormals();
  const out = new THREE.Group(), m = new THREE.MeshPhongMaterial({ color: 0x77818f, shininess: 140, specular: 0xffffff, emissive: 0x141c28, side: THREE.DoubleSide });
  out.userData.blood = bloodied(m); out.add(new THREE.Mesh(g, m)); return out;
}

/** What polished steel mirrors: a bright sky, a hard horizon and dark ground. */
let mirror = null; const chrome = () => mirror ||= (() => {
  const face = stops => { const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 32); stops.forEach(([t, s]) => g.addColorStop(t, s)); x.fillStyle = g; x.fillRect(0, 0, 32, 32); return x.getImageData(0, 0, 32, 32); };
  const wall = [[0, '#8fa9bf'], [.40, '#cbd6df'], [.49, '#ffffff'], [.52, '#2a3036'], [1, '#07090b']], t = new THREE.CubeTexture([wall, wall, [[0, '#8fa9bf'], [1, '#7f9ab2']], [[0, '#07090b'], [1, '#050607']], wall, wall].map(face)); t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t;
})();

/** Bare steel spikes out of the knuckles: a long one that skewers, with short ones around it. SPEAR.tip in spear.js is as long. */
export function makeSpikes() {
  const pos = [], col = [], dark = new THREE.Color(0x12161b), pale = new THREE.Color(0x606b78), c = new THREE.Color();
  const spike = (from, dir, len, r, turn) => {
    const q = new THREE.Quaternion().setFromUnitVectors(V(0, 0, -1), dir.normalize()), rings = [[0, .7], [.09, 1], [.5, .66], [.86, .27], [1, .01]].map(([t, w]) => ({ t, p: [0, 1, 2, 3].map(i => V(Math.cos(turn + i * Math.PI / 2) * r * w, Math.sin(turn + i * Math.PI / 2) * r * w * .8, -t * len).applyQuaternion(q).add(from)) }));
    for (let k = 1; k < rings.length; k++) for (let i = 0; i < 4; i++) { const A = rings[k - 1], B = rings[k], n = (i + 1) % 4; for (const [R, m] of [[A, i], [A, n], [B, i], [A, n], [B, n], [B, i]]) { pos.push(...R.p[m].toArray()); c.copy(dark).lerp(pale, .15 + .85 * R.t).multiplyScalar(i % 2 ? .82 : 1.05); col.push(c.r, c.g, c.b); } }
  };
  spike(V(0, 0, .01), V(0, 0, -1), 1.06, .030, 0); for (const e of [-1, 1]) spike(V(e * .036, .002, .005), V(e * .13, .015, -1), .44, .019, .4 * e); spike(V(0, .034, .005), V(0, .12, -1), .36, .018, 0); spike(V(0, -.032, .005), V(0, -.13, -1), .27, .016, 0);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
  const out = new THREE.Group(), m = new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 130, specular: 0xffffff, envMap: chrome(), combine: THREE.MixOperation, reflectivity: .5, side: THREE.DoubleSide }); out.userData.blood = bloodied(m); out.add(new THREE.Mesh(g, m)); return out;
}

/** A name over a head, or with `said` a message on a wipe of old blood. */
export function nameTag(text, said = false) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 96; const x = c.getContext('2d'), map = new THREE.CanvasTexture(c);
  ink(() => { x.clearRect(0, 0, 512, 96); if (said) { x.font = `700 58px ${FONT}`; const w = Math.min(500, x.measureText(text).width + 70); smear(x, 256 - w / 2, 256 + w / 2, 48, 96, '#170403d9'); smear(x, 262 - w / 2, 250 + w / 2, 88, 7, '#a3160fcc'); } words(x, text, 256, 47, 60, C.text, { max: said ? 440 : 490, edge: '#1d0302e6', thick: 12 }); map.needsUpdate = true; });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false })); s.scale.set(.5, .094, 1); return s;
}
