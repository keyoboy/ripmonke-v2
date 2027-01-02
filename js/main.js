// Ripmonke: ties the forest, apes, hands, menus and friends together.
import { findHeadset, headsetHelp, onQuest, onPC, vrTrouble } from './headset.js'; import { pads } from './pads.js';
import * as T from '../vendor/three.module.js';
import { loadApe, loadParts } from './assets.js';
import { makeWorld } from './physics.js';
import { cheese, cheeseControls } from './cheese.js';
import { bleedOn, goreClock } from './gore.js';
import { Flesh } from './flesh.js';
import { updateVitals } from './vitals.js';
import { setMood } from './mood.js';
import { scanner } from './scanner.js';
import { reportBoard } from './report.js';
import { Account } from './account.js';
import { gesture, ease } from './fingers.js';
import { again, byHand } from './refusal.js';
import { launch, scene, renderer, camera, openVR, early, curtain, power, watch, adapt, keep, patience } from './stage.js';
import { Pace } from './power.js';
import { SERVER } from './config.js';
import { ApeSim, SELF } from './apesim.js';
import { Hands } from './interact.js';
import { CARRY, Carry, headroom, toss } from './carry.js';
import { Pull } from './pull.js'; import { HAMMER, Stamp, headAt, headOf, touches } from './hammer.js'; import { opMenu } from './opmenu.js'; import { managerMenu, Banner, LONG } from './manager.js';
import { bullet, GUN, MUZZLE } from './gun.js';
import { Shots } from './eagle.js';
import { CLIPS, Soundboard } from './soundboard.js';
import { Ape, COLORS, FLESHY, ROBOT, GIGA, THRAGG, HELLO, cleanColor, cleanShape, isHull, headless, carried } from './ape.js';
import { shapes, cloak, loadRobot, loadGiga, loadThragg } from './models.js';
import { initApeView, ApeView, Avatar, nameTag, looks, sane } from './apeview.js';
import { meanwhile } from './meanwhile.js';
import { buildForest, height } from './forest.js';
import { Locomotion, FLY } from './locomotion.js';
import { Fx, Sound } from './fx.js';
import { Storm, CHARGE, HOLD, GONE } from './storm.js';
import { Panel, C } from './panel.js';
import { coolskiMenu, lobbyBoard } from './menu.js';
import { Arena } from './arena.js';
import { Wallet, ITEMS, goodGift, EARLY, LATE } from './wallet.js';
import { buildShop } from './shop.js'; import { Torches, samples as spots } from './torch.js'; import { MINI } from './mini.js';
import { dress, showOutfit, blindfold } from './cosmetics.js';
import { Grips } from './chains.js'; import { Pockets, drawHeld, beamOf, HELD, kindOf } from './props.js'; import { swipe, SWIPE } from './pick.js';
import { pin, cleanRank } from './badge.js';
import { Glue, GLUE } from './glue.js';
import { NAMES, areaAt, known, TOP, sign } from './areas.js';
import { Tripods } from './tripod.js';
import { Camera, videoList } from './camera.js';
import { Radio, Voice, voicePanel } from './voice.js';
import { computer } from './backrooms.js';
import { Frost, settle, samples } from './frost.js'; import { HELLO as HI, Hellos, Tune, grave, samples as smoky } from './hello.js';
import { Net, BanList, cleanText, packPose, readPose, packPoses, readPoses, packBodies, readBodies } from './net.js';

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), UP = V(0, 1, 0), $ = i => document.getElementById(i);
const STEP = 1 / 72, HEAD = V(0, 1.5, 0);
const store = (() => { try { localStorage.setItem('rm2', '1'); return localStorage; } catch { return null; } })();
let refreshCheese = () => {};
const toggleCheese = cheeseControls(store,document.querySelectorAll('.cheese'),()=>refreshCheese());
let rank = cleanRank(+(store?.getItem('rm2-rank') || 0)) || +(/[?&]debug\b/.test(location.search) && !/[?&]ask\b/.test(location.search) && location.hostname === 'localhost'); // which badge this moderator picked
const params = new URLSearchParams(location.search);

renderer.shadowMap.enabled = power.now.shadow > 0; renderer.shadowMap.type = T.PCFShadowMap; renderer.toneMapping = T.ACESFilmicToneMapping;
const rig = new T.Group(); rig.add(camera); scene.add(rig);
const size = () => { if (renderer.xr.isPresenting) return; renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }; addEventListener('resize', size);
const pace = new Pace(r => { if (!renderer.xr.isPresenting) renderer.setPixelRatio(r); }, 1), lighten = () => { const P = power.now; pace.ratio = Math.min(devicePixelRatio, P.ratio); renderer.setPixelRatio(pace.ratio); size(); }; lighten();

const soft = p => p.catch(e => { console.warn(e); return null; }); // the game goes on without it
const [asset, phys, , monster, ...bodies] = await Promise.all([loadApe(), makeWorld(), initApeView(), soft(loadParts('fleshy')), soft(loadRobot()), soft(loadGiga()), soft(loadThragg())]); asset.shapes = shapes(asset, monster, ...bodies); asset.cloak = bodies[2] && cloak(bodies[2]);
const lobby = new T.Group(); scene.add(lobby); // everything that belongs to the forest
const forest = buildForest(scene, phys, lobby, asset); let arena = null; const floorAt = (x, z, y, exact) => arena ? arena.floor(x, z, y, exact) : height(x, z);
const shadows = () => { const n = power.now.shadow; renderer.shadowMap.enabled = n > 0; scene.traverse(o => { if (o.isDirectionalLight && o.castShadow && n && o.shadow.mapSize.x > n) { o.shadow.mapSize.setScalar(n); o.shadow.map?.dispose(); o.shadow.map = null; } }); renderer.shadowMap.needsUpdate = true; };
/** Everything painted comes back from its copies. When it went wrong so early that some have none, only starting again helps. */
const repaint = () => { const { moving } = power; return keep?.back().then(n => { if (n && !moving && net.role === 'solo') again(); }).catch(e => console.warn('painting again', e)); }; // moving: on the way into VR, no time to start again
const rest = {}, NONE = new Set(), isPC = onPC(navigator.userAgent); // rest: the shaders of everything that is not in the first picture, see warm()
renderer.shadowMap.autoUpdate = false; shadows(); power.apply = () => { lighten(); shadows(); repaint(); }; power.where = () => (document.body.dataset.ready ? (arena?.area || 'forest') + (input.vr ? ' in VR' : '') : 'loading'); renderer.domElement.addEventListener('webglcontextlost', () => { Object.assign(rest, { done: false, list: null, wait: [] }); const s = renderer.xr.getSession(); if (s && watch.pc && !power.moving) { s.end().catch(() => {}); $('note').textContent = 'Your graphics card stopped for a moment. Click Enter VR to go back in.'; } }); // nothing can be shown in the headset any more
const sound = new Sound(), wallet = new Wallet(store), shop = buildShop(lobby, phys, asset, wallet, i => {
  attire(true);
  const { id, slot } = ITEMS[i] || {};
  if (id === 'mini' && wallet.on(i)) say(input.vr ? 'GRIP MINI FLESHY ON YOUR LEFT SHOULDER' : 'PRESS P TO PICK UP MINI FLESHY', 5);
  if ((slot === 'left' || slot === 'right') && wallet.on(i)) say(input.vr ? 'SQUEEZE IT WITH YOUR OTHER HAND TO HOLD IT' : 'PRESS G TO HOLD IT', 5);
}, sound, (text, seconds) => say(text, seconds)); phys.step(STEP);
const fx = new Fx(scene, floorAt, sound); fx.look = phys.look; fx.much = power.level > 1 ? .5 : power.level || /Quest (2|Pro)/.test(navigator.userAgent) ? .7 : 1; fx.metal = (a, b) => { const B = model(a)?.body(b); return !!B && isHull(B); }; const flesh = new Flesh(scene, asset); const message = t => { const o = nameTag(t, true); o.material.depthTest = false; o.material.fog = false; o.renderOrder = 51; /* above every veil */ o.scale.multiplyScalar(1.5); return o; }; scene.add(meanwhile([...looks(), [flesh.mat, false, 3]], [message(''), nameTag(''), ...samples(), ...smoky(), ...spots()]));
fx.eyes = ['eyeL', 'eyeR'].map(n => { const [x, y] = asset.meshes[n].center, P = asset.meshes.face_skin.geo.pos; let z = -9; for (let i = 0; i < P.length; i += 3) if (Math.hypot(P[i] - x, P[i + 1] - y) < .05) z = Math.max(z, P[i + 2]); return [x, y - .012, (z > 0 ? z : asset.meshes[n].center[2] + .03) + .004]; }); // where tears start

const storm = new Storm({ scene, sound, buzz, floor: (x, z, y) => floorAt(x, z, y), sparks: fx.sparks });

// ---------------------------------------------------------------- apes: simulated here (solo/host) or mirrored (friend)
const carry = new Carry({ pose: id => (id === net.me ? me : players.get(id)?.ready ? players.get(id).cur : null), tell: m => net.cast(m), on: m => handed(m), free: headroom(phys) });
const sim = new ApeSim(phys, asset), hands = new Hands(sim, carry), views = new Map(), mirror = new Map();
sim.ward = id => !!(id === net.me ? acct.ward : net.peers.get(id)?.ward); // the moderators made them invincible
sim.safe = id => sim.ice(id) || ghost(id); // nothing gets through to HELLO HELLO
sim.ice = id => !!(id === net.me ? acct.ice : (net.role === 'client' ? net.roster : net.peers).get(id)?.ice); // the moderators froze them
const model = id => (net.role === 'client' ? mirror.get(id) : sim.get(id)?.model);
let told = -1e9;
function showOp(id, op, r) {
  if (op.t === 'spawn' || op.t === 'remove') flesh.forget(id);
  if (op.t === 'tear') flesh.tear(id, r.torn, model(id)); if (op.t === 'slice' || op.t === 'burst') flesh.cut(id, op.b); if (op.t === 'join') { flesh.mend(id, r.joined); fx.spurts = fx.spurts.filter(s => s.a !== id || (s.b !== r.joined.a && s.b !== r.joined.b)); } if (op.t === 'merge') { flesh.moved(id, op.id, op.b); fx.ropes = fx.ropes.filter(o => o.a !== id || o.c !== op.id); } if (op.t === 'remove' || op.t === 'spawn') fx.frozen.delete(id);
  if (op.t === 'spawn') {
    views.get(id)?.dispose();
    const view = new ApeView(scene, model(id), id >= SELF);
    views.set(id, view);
    if (id >= SELF) { paint(id - SELF); view.regrow(op.grow, op.age); }
    return;
  }
  if (op.t === 'remove') {
    // A replacement body reuses these IDs. Old injuries must stop bleeding.
    fx.spurts = fx.spurts.filter(o=>o.a!==id);
    fx.ropes = fx.ropes.filter(o=>o.a!==id);
    fx.arcs = fx.arcs.filter(o=>o.a!==id);
    fx.weep.delete(id);
    views.get(id)?.dispose(); views.delete(id); return;
  }
  views.get(id)?.changed(op, r);
  if (id === SELF + net.me && ['tear', 'flap', 'slice', 'burst', 'dis'].includes(op.t) && !headless(model(id)) && performance.now() - told > 15000) { told = performance.now(); say(`PRESS ${pads.name('heal', input.vr)} TO HEAL`, 5); }
  if (id === SELF + net.me && op.t === 'pop') { told = performance.now(); say(`THEY ARE INVINCIBLE! YOUR HAND EXPLODED. PRESS ${pads.name('heal', input.vr)} TO HEAL`, 6); }
  if (op.t === 'burst') {
    fx.ropes = fx.ropes.filter(o => o.a !== id || (o.b !== op.b && o.c !== op.b));
    fx.spurts = fx.spurts.filter(o => o.a !== id || o.b !== op.b);
  }
  if (op.t === 'item' && op.name === 'guts') { const B = r.from, N = r.added[0]; fx.ropes.push({ a: id, b: B.id, c: N.id, r: [.02, .062, .105], s: N.center }); if (fx.ropes.length > 4) fx.ropes.shift(); }
  if (op.t === 'slice' && r.added?.[0]) { const B = model(id).body(op.b), N = r.added[0], g = asset.meshes.guts.center, k = op.d - op.n.reduce((t, x, i) => t + x * g[i], 0), at = g.map((x, i) => x + op.n[i] * k); if ([B, N].every(o => o?.meshes.some(m => m.name === 'guts'))) { fx.ropes.push({ a: id, b: B.id, c: N.id, r: at, s: at, len: 1.1 }); if (fx.ropes.length > 4) fx.ropes.shift(); } } // cut in two, but the guts still hold on
}
const MESS = { rip: .7, smash: 1, slice: .4, squelch: .6, join: .3, slam: .5 };
const near = y => !arena || areaAt(y) === arena.area; // in the same map as you
const shots = new Shots(scene, floorAt, p => sound.play('case', p, .5));
/** Somebody fired a gun. */
function bang(f) { if (!near(f.p[1])) return; const p = V(...f.p), e = V(...f.e), n = f.n ? V(...f.n) : null; avatarOf(f.who)?.fire(f.h); shots.shot(p, V(...f.d), e, n); sound.play('gun', p, 1.3); if (n) { sound.play('chip', e, .8); fx.sparks.burst(e, n.multiplyScalar(.8), 9, 2.2); } if (f.who === net.me) buzz(f.h, 1, 90); }
/** Your own arm came off, and it was you who pulled it: that counts for an achievement. */
function ownArm(f) { if (f.k !== 'rip' || f.who !== net.me || f.a !== SELF + net.me || !f.b?.some(b => b > 1 && b < 6)) return; const i = wallet.did('arm'); if (i >= 0) { sound.play('unlock'); say(`ACHIEVEMENT: ${ITEMS[i].feat.text}. IT WAITS IN A SECRET PLACE`, 9); } else if (wallet.feats.arm < ITEMS[wallet.feat('arm')].feat.n && wallet.feats.arm % 25 === 0) say(`${wallet.feats.arm} OF YOUR OWN ARMS RIPPED OFF…`, 4); }
function show(f) { ownArm(f); if (f.k === 'snap') { if (near(f.p[1])) snapped(V(...f.p)); return; } if (f.k === 'smite') return struck(f); if (f.k === 'ban') return bonk(f); if (f.k === 'shot') { if (net.role !== 'client' || f.who !== net.me) bang(f); /* your own you have already seen */ return; } if (f.p && !near(f.p[1])) fx.far(f); else fx.event(f, (a, b) => model(a)?.body(b)?.center); if (f.who !== undefined && f.h !== undefined) { const k = f.far || f.tin || (f.b && f.b.every(b => fx.metal(f.a, b))) ? 0 : f.k === 'punch' ? (f.bloody ? .3 : 0) : MESS[f.k]; if (k) { views.get(SELF + f.who)?.soak(f.h, k); if (f.k === 'slice') avatarOf(f.who)?.stainBlade(f.h); } }
  if (f.who === net.me && f.h !== undefined) { if (f.k === 'grab') input.holding[f.h] = true; buzz(f.h, { punch: .7, crack: 1, rip: 1, smash: 1, slice: .8, squelch: .6, slam: 1, grab: .3, join: .9 }[f.k] || .3, f.k === 'rip' || f.k === 'smash' ? 160 : 60); } }
sim.onop = (id, op, r) => { showOp(id, op, r); net.cast({ t: 'op', a: id, o: op }); };
sim.onfx = f => { const g = { ...f }; show(g); for (const k of ['p', 'd', 'n', 'r']) if (g[k]) g[k] = g[k].map(x => Math.round(x * 1e3) / 1e3); net.cast({ t: 'fx', f: g }); };
sim.players = () => [me.head.p, ...[...players.values()].filter(p => p.ready).map(p => p.cur.head.p)];
const bodyAt = (a, b, rest) => { const P = views.get(a)?.parts.get(b), B = model(a)?.body(b); if (!P || !B || !near(P.g.position.y)) return null; return V(...rest).sub(V(...B.center)).multiply(P.g.scale).applyQuaternion(P.g.quaternion).add(P.g.position); };
const fleshAt = (a, b, rest) => (views.get(a)?.parts.get(b)?.g.visible && views.get(a).root.visible ? bodyAt(a, b, rest) : null);
const snapped = p => { fx.burst(p, V(0, .25, 0), 16, 1.5); sound.play('snap', p, .8); me.hands.forEach((h, i) => { if (input.grip[i] && h.p.distanceTo(p) < .8) buzz(i, .55, 25); }); };
let creak = 0;
function stretchFlesh(dt) {
  flesh.update(dt, views, fleshAt, floorAt, snapped); creak -= dt;
  if (creak < 0) { const t = flesh.list.find(t => t.on && t.left && t.speed > .12 && t.reach < 1); if (t) { creak = .28; const p = fleshAt(t.id, t.a, t.rim.A.c); if (p) sound.play('stretch', p, .7); } }
}

/** Where an ape can appear for somebody whose head is here: in front of them on firm ground, or else as close to that as there is room. null: there is nothing below them. */
function roomFor(head) {
  const f = V(0, 0, -1).applyQuaternion(head.q), yaw = Math.atan2(f.x, f.z) + (Math.random() - .5) * .4, all = (net.role === 'client' ? [...views].filter(([id]) => id < SELF).map(([, v]) => v.parts.get(0)?.g.position) : [...sim.apes.values()].map(a => a.rb.get(0)?.translation())).filter(Boolean), stand = (p, g) => p.setY(p.y - g + (g > 2.6 ? g - .4 : .55)); // far above the ground it drops from where you are
  for (const [deep, free] of [[2.6, true], [2.6, false], [40, false]]) for (const L of [[0, .5, -.5, 1, -1], [1.6, -1.6, 2.4, -2.4, Math.PI]]) for (const d of [1.7, 1.2, .8, .55]) for (const a of L) {
    const to = V(Math.sin(yaw + a), 0, Math.cos(yaw + a)).multiplyScalar(d); if (phys.cast(head.p, to, .2)) continue; const p = head.p.clone().add(to), g = phys.ground(p, deep); if (g === null || (free && all.some(o => Math.hypot(o.x - p.x, o.z - p.z) < .55 && Math.abs(o.y - p.y + g - .5) < 1))) continue;
    if ([[.16, 0], [-.16, 0], [0, .16], [0, -.16]].some(([x, z]) => { const h = phys.ground({ x: p.x + x, y: p.y, z: p.z + z }, deep); return h === null || Math.abs(h - g) > .3; })) continue; if (phys.cast(p, V(0, -Math.max(.01, Math.min(g, 2.6) - .32), 0), .22)) continue; return stand(p, g);
  }
  const g = phys.ground(head.p, 40); return g === null ? null : stand(head.p.clone(), g);
}
/** any: a moderator may put apes in every map, and up on things. */
function spawnFor(head, color, any) {
  const spot = any && roomFor(head); if (spot) { sim.spawn(spot, Math.atan2(head.p.x - spot.x, head.p.z - spot.z), undefined, color); sim.onfx({ k: 'spawn', p: spot.toArray() }); return; }
  if (areaAt(head.p.y) !== 'forest') return;
  const f = V(0, 0, -1).applyQuaternion(head.q); f.y = 0; if (f.lengthSq() < .01) f.set(0, 0, -1); f.normalize();
  const p = head.p.clone().addScaledVector(f, 1.7).add(V((Math.random() - .5) * .8, 0, (Math.random() - .5) * .8)); if (head.p.distanceTo(forest.spawnBtn.p) < 1.8) p.set(.2 + (Math.random() - .5) * 1.4, 0, -.7 + (Math.random() - .5) * 1.2); // the button drops apes in the clearing
  forest.place(p, head.p).y += .55; sim.spawn(p, Math.atan2(head.p.x - p.x, head.p.z - p.z), undefined, color); sim.onfx({ k: 'spawn', p: p.toArray() });
}
const asked = []; // apes for moderators in a map that is still being built here
function bringApes() { while (asked.length) { const [id, c] = asked[0], P = id === net.me ? me : players.get(id)?.ready && players.get(id).cur; if (P && !arena.ready(areaAt(P.head.p.y), P.head.p.y, P.head.p)) return; asked.shift(); if (P) spawnFor(P.head, c, true); } }
const setStill = on => { sim.still = on; net.cast({ t: 'ai', still: on }); };
/** A moderator moves this player somewhere. */
function warp(place, mine) { if (!known(place) || acct.ice) return; menu.mesh.visible = false; arena.visit(place); if (!mine) say(`A MODERATOR TOOK YOU TO: ${NAMES[place]}`, 4); }
/** Only whoever runs the room gets here, with orders from a moderator: the net only passes those on. */
function admin(id, m) {
  if (m.do === 'spawn') { if (asked.length < 8) asked.push([id, Number.isInteger(m.c) && m.c >= 0 && m.c < COLORS.length ? m.c : undefined]); bringApes(); }
  else if (m.do === 'still') setStill(m.on === true);
  else if (m.do === 'clear') clearAll();
  else if (m.do === 'model') reshape(id, m.s);
  else if (m.do === 'sound') { const x = { t: 'clip', id, n: Number.isInteger(m.n) && m.n >= 0 && m.n < CLIPS.length ? m.n : -1 }; net.cast(x); heard(x); }
  else if (m.do === 'move') { if (!known(m.a)) return; for (const o of net.everyone()) if (m.to === -1 || o.id === m.to) o.id === net.me ? warp(m.a, id === net.me) : net.tell(o.id, { t: 'warp', by: id, a: m.a }); }
  else if (m.do === 'coins') { const g = typeof m.inf === 'boolean' ? { inf: m.inf } : goodGift(m.n) ? { n: m.n } : null; if (!g) return; if (m.to === net.me) gift(g); else net.tell(m.to, { t: 'coins', by: id, ...g }); }
}
/** Only whoever runs the room gets here: a community manager shows a message to everybody (to: -1) or to one player. */
function announce(by, m) { const text = cleanText(m.text, LONG); if (!text) return; for (const o of net.everyone()) if (m.to === -1 || o.id === m.to) o.id === net.me ? proclaim(text, by) : net.tell(o.id, { t: 'announce', by, text }); }
function proclaim(text, by) { if (!input.playing) return; banner.show(text, net.everyone().find(o => o.id === by)?.name || 'MONKE'); sound.play('bell', null, .7); for (const i of [0, 1]) buzz(i, .4, 120); }
/** Gives a player another body: see SHAPES. */
const reshape = (id, s) => { const a = sim.selves.get(SELF + id), p = id === net.me ? me.head.p : players.get(id)?.cur.head.p; if (!a || !p || a.model.shape === cleanShape(s)) return; sim.addSelf(id, cleanShape(s)); sim.onfx({ k: 'morph', p: p.clone().add(V(0, -.38, 0)).toArray(), who: id, h: 1 }); };
const shapeOf = id => model(SELF + id)?.shape || 0, ghost = id => shapeOf(id) === HELLO;
/** What a player is without having picked a body in the mod menu: whoever the moderators turned into Gigamonk, Thragg or HELLO HELLO on their website, is one. */
const SUITS = [0, GIGA, THRAGG, HELLO], born = id => SUITS[(id === net.me ? acct?.suit : net.peers.get(id)?.suit) || 0] || 0, mine = () => state.shape ?? born(net.me);
const order = m => { net.role === 'client' ? net.send({ t: 'admin', ...m }) : admin(net.me, m); };
function gift(g, mine = false) { const text = wallet.gift(g); if (!text) return text; shop.refresh(); sound.play('coin'); if (!mine) say(`A MODERATOR GAVE YOU: ${text}`.replace('GAVE YOU: NO MORE', 'TOOK AWAY YOUR'), 4); return text; }
/** Somebody plays a sound from the soundboard, or stops it. */
const heard = m => (m.n < 0 ? clips.stop(m.id) : clips.play(m.id, m.n)), clips = new Soundboard({ sound, me: () => net.me, where: id => { const p = players.get(id); return p?.ready && near(p.cur.head.p.y) ? p.cur.head.p : null; }, muted: id => { const o = net.others().find(o => o.id === id); return !!o && !!voice?.isMuted(o); }, changed: () => { if (menu?.shown()) menu.refresh(); } });
const wantSpawn = () => { net.role === 'client' ? net.send({ t: 'spawn' }) : spawnFor(me.head); }, clearAll = () => { shots.clear(); sim.clear(); fx.clear(); flesh.clear(); net.cast({ t: 'fx', f: { k: 'clear' } }); }, wantClear = () => { net.role === 'client' ? net.send({ t: 'clear' }) : clearAll(); };

// ---------------------------------------------------------------- players
const pose0 = () => ({ p: V(0, 1, 0), q: new T.Quaternion() });
const me = { head: pose0(), hands: [pose0(), pose0()] }, state = { platforms: false, fly: false, speed: false, longArms: false, superPunch: false, headSmash: false, blades: false, spear: false, hurt: false, bar: false, effortless: false, takePlayers: false, slam: false, gunL: false, gunR: false, unlocked: false, shape: null /* the body picked in the mod menu */, pull: false, frost: false /* your hands freeze whom they touch */, hammer: -1 /* from the OP menu, hammer: the hand it is in */ };
let myAvatar = new Avatar(scene, asset, { local: true, bare: true });
const players = new Map();
class Smooth { // spreads each new sample over the time until the next one
  constructor() { this.head = pose0(); this.hands = [pose0(), pose0()]; this.goal = null; this.left = 0; this.slip = V(); /* how far from there they are drawn: only in somebody's hand, and for a moment after that */ }
  aim(g, over) { if (![g.head, ...g.hands].every(sane)) return; if (!this.goal) { this.slip.set(0, 0, 0); this.each(g, (a, b) => { a.p.copy(b.p); a.q.copy(b.q); }); } this.goal = g; this.left = over; }
  each(g, f) { f(this.head, g.head); f(this.hands[0], g.hands[0]); f(this.hands[1], g.hands[1]); }
  step(dt) { if (!this.goal) return; const k = this.left <= dt ? 1 : dt / this.left, was = this.slip.clone(); this.left -= dt; this.slip.multiplyScalar(Math.exp(-dt * 7)); this.each(this.goal, (a, b) => { a.p.sub(was).lerp(b.p, k).add(this.slip); a.q.slerp(b.q, k); }); }
  /** Goes along with a cart of the mine train. */
  along(c) { const f = o => { o.p.applyMatrix4(c.step); o.q.premultiply(c.spin); }; for (const o of [this.head, ...this.hands, ...(this.goal ? [this.goal.head, ...this.goal.hands] : [])]) f(o); }
  /** Draws all of this player where their head is at p. */
  put(p) { const d = p.clone().sub(this.head.p); this.slip.add(d); for (const o of [this.head, ...this.hands]) o.p.add(d); }
}
const glue = new Glue(), tripods = new Tripods(scene); /* cameras that friends left standing somewhere */ const mySmooth = new Smooth(), myHands = hands.add(0);
const addPlayer = (id, name) => { if (players.has(id)) return; players.set(id, { id, avatar: new Avatar(scene, asset, { name, bare: true }), cur: new Smooth(), flags: {}, ready: false, hs: net.role === 'client' ? null : hands.add(id) }); players.get(id).avatar.root.visible = false; if (net.role === 'host') sim.addSelf(id, born(id)); };
const dropPlayer = id => { glue.drop(id); arena?.gone(id); const p = players.get(id); if (!p) return; p.avatar.dispose(); hands.drop(id); carry.forget(id); clips.stop(id); tripods.drop(id); players.delete(id); sim.remove(SELF + id); };
const avatarOf = owner => (owner === net.me ? myAvatar : players.get(owner)?.avatar);
/** Clothes and fur colour of a player. */
const furs = new Map(), look = (owner, w, x = 0) => { const av = avatarOf(owner); if (!av) return; dress(av, w & EARLY | x << LATE, asset); av.rank = cleanRank(w >> 28 & 7); furs.set(owner, cleanColor(w >> 24 & 15)); paint(owner); };
const paint = owner => views.get(SELF + owner)?.dye(furs.get(owner) || 0);
/** What you have on: clothes, fur colour and, for moderators, the badge. */
const outfit = () => wallet.look | (acct?.mod || state?.unlocked ? rank << 28 : 0), attire = again => { const w = outfit(), x = wallet.extra; if (!again && w === net.worn && x === net.more) return; net.wear(w, x); look(net.me, w, x); };
/** The front of the body is still there to pin something on. */
const chest = id => { const B = model(SELF + id)?.body(0); return !!B && B.meshes.some(m => m.kind === 'flap'); };
/** Everybody has to know what hangs in which hand, to draw it there. */
const tellHold = h => { const H = h.hold?.what.kind === 'part' && h.hold.a.rb.get(h.hold.id)?.isDynamic() ? h.hold : null, key = H ? `${H.a.model.id} ${H.id} ${H.rest}` : ''; if (key === (h.told || '')) return; h.told = key; const r3 = x => Math.round(x * 1e4) / 1e4, o = H && { a: H.a.model.id, b: H.id, r: H.rest.map(r3), q: H.rel.toArray().map(r3) }; glue.set(h.player, h.i, o); net.cast({ t: 'hold', id: h.player, h: h.i, H: o }); };
/** Whoever is the monster wears its body instead of their own, and nobody can hurt that. */
const monsterNow = () => (arena?.info.monster.ph === 'play' ? arena.info.monster.who : -1); hands.safe = monsterNow; hands.killed = id => arena?.slain(id);
/** This player lost their head: the body lies about like a dead ape, and they can do nothing until they heal or somebody puts the head back. */
const limp = owner => { const m = owner !== monsterNow() && model(SELF + owner); return !!m && headless(m); };
const broken = owner => { const m = model(SELF + owner), on = m && carried(m); return { gone: [!!on && !on.has(6), !!on && !on.has(7)], dis: m?.joints.map(j => j.state) }; };
const healFor = id => { const p = id ? players.get(id)?.cur.head.p : me.head.p; if (!p || !sim.heal(id)) return; sim.onfx({ k: 'heal', p: p.toArray(), who: id, h: 1 }); };
/** From now on nothing can hurt this player, and what already did is undone. */
const shield = id => { carry.drop(id); healFor(id); };
/** Whoever runs the room hears that somebody froze: they are out of every round and every hand, and in one piece. */
const stiffen = id => { arena?.gone(id); for (const o of carry.load(id)) carry.drop(o); shield(id); };
const heal = () => { if (!limp(net.me) && arena.burst()) return; net.role === 'client' ? net.send({ t: 'heal' }) : healFor(0); };
// ---- players in somebody's hand
/** Somebody was picked up (m.by), or let go (m.v: how fast they fly). Only the monster and moderators may do that with you. */
function handed(m) { // m.f: from far away, with the OP menu
  const own = m.id === net.me; if (m.by === undefined) { if (own) loco.unhand(m.v && V(...m.v).clampLength(0, CARRY.most)); return; }
  const c = carry.of(m.id), beast = m.by === monsterNow(); if (m.by === net.me && beast && performance.now() - handed.told > 25000) { handed.told = performance.now(); say(`NOW HIT THEM WITH ${input.vr ? 'YOUR OTHER FIST, OR BITE' : 'A PUNCH'}`, 4); } if (!own) return;
  const go = () => { c.ok = true; const who = net.everyone().find(o => o.id === m.by)?.name; say(m.f ? `${who || 'SOMEBODY'} PULLS YOU OVER` : beast ? 'THE MONSTER GRABBED YOU!' : `${who || 'A MODERATOR'} PICKED YOU UP`, 3); sound.play(m.f ? 'pull' : beast ? 'growl' : 'grab', null, 1.2); for (const i of [0, 1]) buzz(i, .8, 200); };
  if (net.role !== 'client' || (beast && !m.f)) go(); else acct.read(net.roster.get(m.by)?.card).then(o => { if ((m.f ? o?.o : o?.m) && carry.of(net.me) === c) go(); });
} handed.told = -1e9;
// ---- the OP menu, for whoever runs the room
/** May player `by` use the OP menu? */
const isOp = by => !!(by === net.me ? acct.op : net.peers.get(by)?.op);
/** Is that pull still possible? c: { by, h }. Not without that hand, not from one map into another, and nothing moves an invincible player. */
const reaches = (id, c) => { const P = carry.pose(c.by), O = carry.pose(id); return !!P && !!O && isOp(c.by) && !limp(c.by) && !broken(c.by).gone[c.h] && !limp(id) && !sim.ward(id) && !sim.ice(id) && areaAt(P.head.p.y) === areaAt(O.head.p.y); };
/** Somebody points at a player who has to stop and come over (m.id), or lets go. */
function drag(by, m) {
  const h = m.h ? 1 : 0; for (const id of carry.load(by)) { const c = carry.of(id); if (c.pull && c.h === h) carry.drop(id, toss(hands.list.find(o => o.player === by && o.i === h)?.fast || V())); } if (!Number.isInteger(m.id) || !isOp(by)) return;
  if (sim.ward(m.id) || sim.ice(m.id)) { const ice = sim.ice(m.id); by === net.me ? unmoved(ice) : net.tell(by, { t: 'warded', ice }); return; } if (reaches(m.id, { by, h })) carry.take(m.id, by, h, null, true);
}
const unmoved = ice => say(ice ? 'THEY ARE FROZEN. NOTHING MOVES THEM' : 'THEY ARE INVINCIBLE. NOTHING MOVES THEM', 3);
/** Somebody's ban hammer touched a player, and the server was asked. An invincible player breaks the hand that holds it. Everybody else is out, if the server says so. */
async function hammered(by, m) {
  if (!isOp(by) || m.id === by) return; const P = net.peers.get(m.id), at = carry.pose(m.id)?.head.p, H = hands.list.find(o => o.player === by && o.i === (m.h ? 1 : 0)); if (!at) return; if (sim.ward(m.id)) { if (H) hands.burst(H, H.vel.clone().negate()); return; }
  const show = () => sim.onfx({ k: 'ban', who: m.id, p: at.toArray() }); if (m.id === net.me) { if (acct.state === 'banned' || (await acct.check([]), acct.state === 'banned')) show(); return; }
  if (!P?.pid || !(await acct.check([P.pid])).gone.includes(P.pid) || net.peers.get(m.id) !== P) return; show(); setTimeout(() => net.expel([P.pid]), 700);
}
/** Draws everybody in the hand that holds them, before their own game has even heard about it. */
const inHand = dt => { for (const [id, c] of carry.list) { const p = id !== net.me && players.get(id), at = p?.ready && !limp(id) && carry.drawn(c, p.cur.head.p, dt); if (at) p.cur.put(at); } };
/** Whoever runs the room lets go of players who are not really there any more. */
const slipped = dt => { for (const [id, c] of [...carry.list]) { if (c.pull && !reaches(id, c)) { carry.drop(id); continue; } const at = carry.spot(c), p = id === net.me ? me.head.p : players.get(id)?.cur.goal?.head.p; c.lag = !at || !p || p.distanceTo(at) > CARRY.lost ? c.lag + dt : 0; if (c.lag > 1) carry.drop(id); } };
const setPose = (id, o) => { const many = (net.role === 'client' ? net.roster.size : net.peers.size + 1) > 7, p = players.get(id); if (!p) return; const c = t => arena.caves.incoming(o.cart, { p: V(...t.p), q: new T.Quaternion(...t.q) }), head = c(o.head); if (o.jump) { p.cur.goal = null; p.moved = true; if (p.hs) hands.jumped(p.hs); const c = p.hs && carry.of(id), at = c && carry.spot(c); if (at && at.distanceTo(head.p) > CARRY.lost) carry.drop(id); /* a portal, for example */ } p.cur.aim({ head, hands: o.hands.map(c) }, many ? 1 / 16 : 1 / 26); o.tilt = new T.Quaternion(...o.tilt); p.flags = o; p.ready = true; };

// ---------------------------------------------------------------- friends
const device = (() => { let d = store?.getItem('rm2-device'); if (!d) { d = Array.from(crypto.getRandomValues(new Uint32Array(4)), x => x.toString(36)).join('-'); try { store?.setItem('rm2-device', d); } catch { /* full */ } } return d; })();
/** Proves to the server, and only to the server, that this is the same browser as last time. The device id above is no secret: room hosts see it. */
const secret = (() => { let k = ''; try { k = store?.getItem('rm2-key') || ''; if (!k) store?.setItem('rm2-key', k = Array.from(crypto.getRandomValues(new Uint32Array(6)), x => x.toString(36).padStart(7, '0')).join('')); } catch { /* private mode */ } return k; })();
const prefs = { name: store?.getItem('rm2-name') || 'MONKE' + (100 + Math.floor(Math.random() * 900)), setName(n) { this.name = net.name = n; try { store?.setItem('rm2-name', n); } catch { /* full */ } } };
const broker = params.get('broker'), options = broker ? { host: broker.split(':')[0], port: +broker.split(':')[1], path: '/' } : {};
/** HELLO HELLO. on: he got you. touch(by, m), and boo itself: he got somebody, for whoever runs the room. */
const boo = (by, m) => boo.touch(by, m); boo.on = false; boo.touch = (by, { id }) => {
  const A = carry.pose(by), B = carry.pose(id); if (!ghost(by) || ghost(id) || id === by || !A || !B || taken.has(id) || !A.hands.some(h => h.p.distanceTo(B.head.p) < HI.near)) return;
  taken.add(id); setTimeout(() => taken.delete(id), 5000); if (id === net.me) scare(); else net.tell(id, { t: 'boo', by });
};
const banner = new Banner(scene); let film = null, voice = null, talk, op = null, cm = null /* the community manager menu */, managing = false /* you have it */, desktop, board, menu, pad, reports, ready = false, asking = false, /* the moderators have yet to say whether you may use the menu */ suited = 0, /* you are Gigamonk or Thragg */ warded = false, /* you are invincible */ opped = false, /* you have the OP menu */ iced = false, /* you are frozen */ leaving = 0; let ice = null; /* the moderators' lightning hit you, see callDown() */ const door = { goal: null, held: -1, was: [false, false], shown: 0 };
const wipe = () => { asked.length = 0; carry.clear(); clips.clear(); sim.clear(); for (const id of [...sim.selves.keys()]) sim.remove(id); for (const v of views.values()) v.dispose(); views.clear(); mirror.clear(); fx.clear(); flesh.clear(); };
const over = () => { for (const id of [...players.keys()]) dropPlayer(id); wipe(); sim.still = false; sim.addSelf(0, mine()); furs.clear(); look(0, outfit()); arena.reset(); }; // back from somebody else's room
const net = new Net({
  changed: () => { if (ready) meet(); for (const p of [board, menu, arena?.places.monster?.pc, desktop, talk, cm]) p?.later(); }, call: c => { if (voice) (c.metadata?.air ? radio : voice).ring(c); else c.close(); }, joined: (id, name) => addPlayer(id, name), left: id => { if (!ice) dropPlayer(id); }, pose: setPose, wear: look,
  heal: healFor, shoot: (id, m) => { const p = players.get(id), sane = a => Array.isArray(a) && a.length === 3 && a.every(Number.isFinite), h = m.h ? 1 : 0; if (!p?.ready || !p.flags[h ? 'gunR' : 'gunL'] || limp(id) || broken(id).gone[h] || !sane(m.p) || !sane(m.d) || V(...m.d).length() < .5 || V(...m.p).distanceTo(p.cur.head.p) > 3.5) return; bullet(hands, { p: V(...m.p), d: V(...m.d), player: id, i: h, hurt: p.flags.hurt }); }, game: (id, m) => arena.asked(id, m),
  spawn: id => { const p = players.get(id); if (p?.ready) spawnFor(p.cur.head); }, clear: clearAll,
  cam: (id, m) => { tripods.hear(id, m); net.cast(tripods.all.has(id) ? { t: 'cam', d: m.d, s: m.s, f: m.f, r: m.r, id } : { t: 'cam', id }); },
  smitten: async id => { const P = net.peers.get(id); if (P?.pid && (await acct.check([P.pid])).struck.includes(P.pid)) smite(id); }, // they say so, but the server knows
  admin, announce, boss: P => acct.mod || acct.manager && !P.mod, boo, pull: drag, hammer: hammered, deopped: id => { for (const o of carry.load(id)) if (carry.of(o).pull) carry.drop(o); }, demoted: id => { reshape(id, born(id)); admin(id, { do: 'sound', n: -1 }); }, suited: id => reshape(id, born(id)), warded: id => shield(id), iced: (id, on) => { if (on) stiffen(id); }, state: () => ({ still: sim.still, held: carry.snapshot(), holds: [...glue.holds.values()].filter(H => H.on).map(({ who, i, a, b, r, q }) => [who, i, { a, b, r, q }]), games: arena.snapshot(), apes: sim.all().map(a => ({ id: a.model.id, c: a.model.color, s: a.model.shape, f: fx.frozen.get(a.model.id), ops: a.model.ops, ...views.get(a.model.id)?.repairing() })) }),
  welcome: m => { for (const id of [...players.keys()]) dropPlayer(id); wipe(); net.role = 'client'; sim.still = m.still === true; for (const a of m.apes || []) { mirrorOp(a.id, { t: 'spawn', c: a.c, s: a.s, grow:a.grow, age:a.age }); for (const o of a.ops) mirrorOp(a.id, o); if (a.f === 'cry' || a.f === 'scream') fx.frozen.set(a.id, a.f); } flesh.clear(); arena.reset(); for (const g of m.games || []) arena.on(g); for (const h of m.held || []) carry.news(h); furs.clear(); for (const [who, i, H] of m.holds || []) glue.set(who, i, H); look(net.me, outfit()); if (state.shape !== null) order({ do: 'model', s: state.shape }); },
  ended: () => { if (ice) ice.owed = true; else over(); },
  msg: m => {
    if (ice?.still || boo.on) return;
    if (m.t === 'boo') { acct.read(net.roster.get(m.by)?.card).then(o => { if (o?.g === 3) scare(); }); return; } // only from somebody the server calls HELLO HELLO
    if (m.t === 'op') mirrorOp(m.a, m.o);
    else if (m.t === 'ai') { sim.still = m.still === true; if (menu.shown()) menu.refresh(); }
    else if (m.t === 'held') carry.news(m);
    else if (m.t === 'cam') { if (players.has(m.id)) tripods.hear(m.id, m); }
    else if (m.t === 'hold') glue.set(m.id, m.h, m.H);
    else if (m.t === 'clip') { if (Number.isInteger(m.n)) heard(m); }
    else if (m.t === 'warded') unmoved(m.ice === true);
    else if (m.t === 'out') menu.answer(m), cm.answer(m); else if (m.t === 'no') menu.answer({ why: 'no' }), cm.answer({ why: 'no' }), say(acct.mod ? 'THE ROOM COULD NOT CONFIRM YOU ARE A MODERATOR' : 'THE ROOM COULD NOT CONFIRM WHO YOU ARE', 4);
    else if (m.t === 'announce') { const text = cleanText(m.text, LONG); if (text) acct.read((net.everyone().find(o => o.id === m.by) || {}).card).then(o => { if (o?.c) proclaim(text, m.by); }); } // only from somebody the server calls a community manager
    else if (m.t === 'coins') acct.read(net.roster.get(m.by)?.card).then(o => { if (o?.m) gift(m); }); // only from someone the server calls a moderator
    else if (m.t === 'warp') { if (m.by === net.me) warp(m.a, true); else acct.read(net.roster.get(m.by)?.card).then(o => { if (o?.m) warp(m.a); }); }
    else if (['g', 'out', 'won', 'tiles', 'hit', 'hound', 'roar', 'cave', 'mine', 'rift', 'kart'].includes(m.t)) arena.on(m);
    else if (m.t === 'fx') { if (m.f.k === 'clear') { shots.clear(); fx.clear(); flesh.clear(); } else show(m.f); }
    else if (m.t === 'b') for (const o of readBodies(m.d)) { const P = views.get(o.a)?.parts.get(o.b); if (P) { P.tp.set(...o.p); P.tq.set(...o.q).normalize(); if (P.fresh) { P.g.position.copy(P.tp); P.g.quaternion.copy(P.tq); P.fresh = false; } } }
    else if (m.t === 'p') for (const [id, d] of readPoses(m.d)) if (id !== net.me) { const o = readPose(d); if (o) setPose(id, o); }
  },
}, { name: prefs.name, device, bans: new BanList(store), Peer: window.Peer, options });
sim.addSelf(0); net.worn = wallet.look; net.more = wallet.extra; look(0, wallet.look, wallet.extra);
// who you are, according to the server
const inApp = launch.app, local8 = ['localhost', '127.0.0.1'].includes(location.hostname), acct = new Account({ url: local8 ? params.get('server') || '' : SERVER, store, device, secret, name: prefs.name, login: launch.login, why: launch.why, changed: () => {
  const fresh = !!acct.card && acct.card !== net.card; prefs.locked = !!acct.name; net.name = acct.name || prefs.name; if (fresh && net.role === 'client') net.send({ t: 'card', card: acct.card }); net.card = acct.card; net.pid = acct.pid; if (fresh && net.role === 'host') net.sendRoster(); /* cards run out: the friends of a host need the new one, or they stop believing them */ if (acct.state === 'banned') { const later = acct.smite && input.playing && ['host', 'client'].includes(net.role); /* the others get to see the lightning first */ if (acct.forever && net.role !== 'solo' && net.role !== 'busy' && input.playing) { if (!leaving) { leaving = setTimeout(() => { leaving = 0; if (acct.state === 'banned' && net.role !== 'solo') { net.leave(); net.say(acct.stop, true); } }, 1100); say(acct.reason === 'COMMUNITY MANAGER' ? 'A COMMUNITY MANAGER BANNED YOU' : 'THE BAN HAMMER HIT YOU. YOU ARE BANNED', 8); } } /* the others get to see it first */ else if (net.role !== 'solo' && !later) { net.leave(); if (!acct.smite) say(acct.reason === 'COMMUNITY MANAGER' ? 'A COMMUNITY MANAGER BANNED YOU' : 'YOU WERE REPORTED AND BANNED', 6); } net.say(acct.stop, true); } if (['ok', 'banned'].includes(acct.state) && !acct.mod) { if (state.unlocked && door.goal !== null && !acct.smite) say('THE MODERATORS TOOK THE MENU BACK', 6); shutMenu(); door.goal = door.goal ? 0 : door.goal; }
  if (suited !== acct.suit && acct.state === 'ok') { suited = acct.suit; state.shape = null; if (net.role !== 'client') reshape(net.me, mine()); if (input.playing) say(acct.turned ? 'YOU ARE HELLO HELLO NOW. DO NOT TOUCH YOUR FRIENDS' : suited ? `A MODERATOR TURNED YOU INTO ${['', 'GIGAMONK', 'THRAGG', 'HELLO HELLO'][suited]}!` : 'YOU ARE AN APE AGAIN', 5); } // a room hears it from your card
  if (warded !== acct.ward && acct.state === 'ok') { warded = acct.ward; if (warded && net.role !== 'client') shield(net.me); if (input.playing) say(warded ? 'A MODERATOR MADE YOU INVINCIBLE!' : 'YOU ARE NOT INVINCIBLE ANY MORE', 5); }
  net.ice = acct.ice; if (iced !== acct.ice && acct.state === 'ok') { iced = acct.ice; if (iced) freeze(); else if (input.playing) { say('YOU THAWED. YOU CAN MOVE AGAIN', 5); sound.play('crack', me.head.p, .5); } if (net.role === 'host') net.sendRoster(); op?.refresh(); }
  if (opped !== acct.op) { opped = acct.op; if (!opped) shutOp(); if (input.playing && acct.state === 'ok') say(opped ? `A MODERATOR GAVE YOU THE OP MENU! PRESS ${pads.name('menu', input.vr)}` : 'THE MODERATORS TOOK THE OP MENU BACK', 8); op?.refresh(); }
  if (managing !== acct.manager) { managing = acct.manager; if (!managing && cm) cm.mesh.visible = false; if (input.playing && acct.state === 'ok') say(managing ? `YOU ARE A COMMUNITY MANAGER NOW! PRESS ${pads.name('menu', input.vr)}` : 'THE MODERATORS TOOK THE COMMUNITY MANAGER MENU BACK', 8); } cm?.later();
  if (asking && acct.mod) letIn(); else if (asking && acct.asked === 'no') { say(acct.last ? 'THE MODERATORS SAID NO. THAT WAS YOUR LAST REQUEST' : 'THE MODERATORS SAID NO. YOU CAN ASK ONE MORE TIME', 6); sound.play('deny'); } asking = acct.asked === 'ask' && !acct.mod; attire(); for (const p of [board, reports, pad]) p?.later();
} });
// a card that somebody copied opens nothing, and an old one may say more than its owner may still do
if (acct.on) { net.gate = async (c, ask) => { const o = await acct.read(c); if (!o) return null; const { gone, off, deop, decm, cold } = await acct.check([o.p], o.m ? [o.p] : [], o.o ? [o.p] : [], o.c ? [o.p] : []); if (deop.length) o.o = 0; if (decm.length) o.c = 0; if (cold) o.f = +cold.includes(o.p); if (gone.includes(o.p) || (o.pub && !await acct.owns(o, ask, net.peer?.id))) return null; return { ...o, m: o.pub && !off.includes(o.p) ? o.m : 0, o: o.pub ? o.o : 0, c: o.pub ? o.c : 0 }; }; net.prove = (n, room) => acct.sign(`${n} ${room}`); net.hooks.barred = () => acct.start(); net.blocked = () => acct.stop; }
/** The moderators said yes on their website while you were waiting. */
const letIn = () => { door.goal = 1.9; door.wait = .9; sound.play('unlock'); state.unlocked = true; say(`A MODERATOR LET YOU IN! PRESS ${pads.name('menu', input.vr)} FOR THE MENU`, 9); };
const shutMenu = () => { state.unlocked = false; attire(); if (menu) menu.mesh.visible = false; for (const k of ['platforms', 'fly', 'speed', 'longArms', 'superPunch', 'headSmash', 'blades', 'spear', 'hurt', 'bar', 'effortless', 'takePlayers', 'slam', 'gunL', 'gunR']) state[k] = false; if (net.role !== 'client' && clips.now(net.me)) order({ do: 'sound', n: -1 }); if (state.shape !== null) { state.shape = null; order({ do: 'model', s: born(net.me) }); } };
/** Without the OP menu there is no hammer and no pull. */
const shutOp = () => { state.pull = state.frost = false; state.hammer = -1; pull?.clear(); if (op) op.mesh.visible = false; };
const become = s => { state.shape = s; order({ do: 'model', s }); };
const meet = () => { if (!acct?.on || net.role === 'solo' || net.role === 'busy') return; acct.met(net.everyone().filter(o => o.id !== net.me).map(o => ({ name: o.name, card: o.card, key: o.card.split('.')[0] && (pidOf(o.card) || o.card) }))); reports?.later(); };
const pidOf = c => { try { return JSON.parse(atob(c.split('.')[0].replace(/-/g, '+').replace(/_/g, '/'))).p; } catch { return ''; } };
setInterval(async () => { if (acct.on && ['host', 'client'].includes(net.role)) { const all = [...net.peers.values()].filter(P => P.pid), { gone, struck, off, deop, decm, cold } = await acct.check(all.map(P => P.pid), all.filter(P => P.mod).map(P => P.pid), all.filter(P => P.op).map(P => P.pid), all.filter(P => P.cm).map(P => P.pid)), plain = gone.filter(p => !struck.includes(p)); if (plain.length) net.expel(plain); for (const P of all) if (struck.includes(P.pid)) smite(P.id); if (off.length) net.demote(off); if (deop.length) net.deop(deop); if (decm.length) net.decm(decm); if (cold && net.role === 'host') net.chill(cold); } }, params.has('debug') && local8 ? 3000 : 45000);
function mirrorOp(id, op) {
  if (op.t === 'spawn') { mirror.set(id, new Ape(asset, id, op.c, op.s)); showOp(id, op); } else if (op.t === 'remove') { showOp(id, op); mirror.delete(id); } else { const a = mirror.get(id), r = a?.apply(op); if (r) showOp(id, op, r); }
}

// ---------------------------------------------------------------- panels
board = lobbyBoard(net, prefs); const hang = (panel, { p, look, wide }) => { panel.mesh.position.copy(p); panel.mesh.lookAt(look); panel.mesh.scale.setScalar(wide / panel.sx); lobby.add(panel.mesh); }; hang(board, forest.home.board); // on the wall inside the giant tree
const crowd = sign('PLAYING NOW', '', C.blood, .9); crowd.position.set(0, .52, 0); crowd.visible = false; board.mesh.add(crowd); const showCrowd = () => { const n = acct.playing; crowd.visible = !!n; if (n) crowd.write(n === 1 ? '1 PLAYER' : `${n.toLocaleString('en-US')} PLAYERS`); };
setInterval(() => { acct.listen(input.playing || acct.smite > 0); if (input.playing) acct.here().then(showCrowd); }, 2000);
const help = new Panel(700, 850, .62); help.draw = p => { const key = n => pads.name(n); p.title('HOW TO PLAY', 50); [['MOVE', 'PUSH OFF THINGS WITH YOUR HANDS'], ['TURN', `${key('right')}. IN THE AIR IT ROLLS YOU OVER`], ['SPAWN APES', 'THE RED BUTTON, OUT IN THE CLEARING'], ['PUNCH', 'SWING AT AN APE'], ['GRAB', 'SQUEEZE GRIP'], ['HEAL', `PRESS ${key('heal')}. WITH NO HEAD YOU GO LIMP`], ['CAMERA', `PRESS ${key('camera')}. FLIP IT TO FILM YOURSELF`], ['SETTINGS', `PRESS ${key('talk')} FOR VOICE AND CHEESE MODE`], ['PLAY ONLINE', 'USE THE COMPUTER IN THIS TREE'], ['DISLOCATE', 'TWIST A LIMB, OR HOLD THE BODY AND PULL'], ['RIP OFF', 'KEEP PULLING'], ['PUT BACK', 'HOLD THE PIECE WHERE IT CAME FROM'], ['OPEN CHEST', 'GRAB THE GREY BELLY AND PULL'], ['ORGANS', 'RIBS FIRST, THEN HEART AND LUNGS'], ['GAME MODES', 'GO THROUGH THE BLUE PORTAL. PARKOUR IS THERE TOO']].forEach(([a, b], i) => { p.text(a, 50, 142 + i * 47, 26, a === 'GAME MODES' ? C.gold : C.blood, 'left', 200); p.text(b, 262, 142 + i * 47, 21, C.text, 'left', 392); }); }; help.refresh(); pads.changed = () => { help.refresh(); menu?.refresh(); };
hang(help, forest.home.help);
{ // the keypad sits on the trunk on the handle side of the door, on a block of wood that reaches into the bark
  const a = Math.atan2(forest.doorFace.z, forest.doorFace.x) + .80, n = V(Math.cos(a), 0, Math.sin(a)), at = forest.doorAt.clone().add(V(0, .80, 0)).addScaledVector(n, 1.62);
  const no = text => ({ ok: false, text }), yes = () => ({ ok: true, text: acct.name || prefs.name }), code = () => (acct.code ? `YOUR CODE IS ${acct.code}. ` : '') + 'A MODERATOR HAS TO LET YOU IN';
  const ask = async () => { try { const s = await acct.ask(); return acct.mod ? yes() : s === 'ask' ? { wait: true, text: code() + (inApp && !acct.name && acct.why ? '. ' + acct.why : '') } : no(s === 'no' ? "THE MODERATORS SAID NO. YOU CAN'T ASK AGAIN" : 'NO ANSWER FROM THE SERVER'); } catch (e) { return no(e.told ? e.message : 'NO ANSWER FROM THE SERVER'); } };
  const who = () => acct.mod ? yes() : !acct.on ? no('THE SERVER IS NOT SET UP YET') : acct.state === 'banned' ? no(acct.stop) : acct.state !== 'ok' ? no('NO ANSWER FROM THE SERVER') : ask();
  pad = scanner(() => door.goal > .5, who, (ok, text, wait) => { if (ok) { door.goal = 1.9; door.wait = .9; sound.play('unlock', at); } else sound.play(wait ? 'click' : 'deny', at); }, () => sound.play('click', at, .6), () => (acct.asked === 'ask' && !acct.mod ? { title: 'WAITING', text: code() } : null)); pad.mesh.position.copy(at); pad.mesh.lookAt(at.clone().add(n).add(V(0, .12, 0)).addScaledVector(forest.doorFace, .25));
  const wood = new T.Mesh(new T.BoxGeometry(.42, .59, .34), new T.MeshLambertMaterial({ color: 0x5b3d26 })); wood.position.z = -.19; wood.receiveShadow = true; pad.mesh.add(wood); lobby.add(pad.mesh);
}
reports = reportBoard(acct, sound); hang(reports, forest.home.report);
desktop = computer(lobby, phys, net, forest.home.desk.p, forest.home.desk.yaw, 'MEET OTHER APES HERE IN THE FOREST');
menu = coolskiMenu(state, net, { playing: () => !!arena?.playing, leave: () => { menu.mesh.visible = false; arena.leave(); } }, {
  area: () => arena?.area ?? 'forest', where: id => (id === net.me ? arena?.area ?? 'forest' : players.get(id)?.ready ? areaAt(players.get(id).cur.head.p.y) : ''), touring: () => !!arena?.touring, visit: a => warp(a, true), send: (to, a) => { order({ do: 'move', to, a }); return `${to < 0 ? 'EVERYBODY' : net.others().find(o => o.id === to)?.name || 'MONKE'}: ${NAMES[a]}`; }, purse: () => wallet.purse, still: () => sim.still,
  rank: () => rank, wearRank: r => { rank = cleanRank(r); try { store?.setItem('rm2-rank', rank); } catch { /* full */ } attire(); sound.play('unlock', null, .5); },
  arm: i => { const k = i ? 'gunR' : 'gunL'; state[k] = !state[k]; if (state[k]) { if (state.hammer === i) state.hammer = -1; op?.refresh(); sound.play('unlock', me.hands[i].p, .4); buzz(i, .8, 80); say(input.vr ? 'PULL THE TRIGGER TO SHOOT' : 'CLICK TO SHOOT', 4); } },
  shape: () => shapeOf(net.me), become, play: n => order({ do: 'sound', n }), playing: () => clips.now(net.me), spawn: c => { if (arena.area !== 'forest' && !roomFor(me.head)) { say('THERE IS NO GROUND FOR AN APE HERE', 3); return; } order({ do: 'spawn', c }); }, clear: () => order({ do: 'clear' }), setStill: on => { sim.still = on; order({ do: 'still', on }); },
  coins: (to, g) => { if (to === net.me) return gift(g, true); order({ do: 'coins', to, ...g }); const who = net.others().find(o => o.id === to)?.name || 'MONKE'; return 'inf' in g ? `${g.inf ? 'INFINITE COINS FOR' : 'NO MORE INFINITE COINS FOR'} ${who}` : `${g.n.toLocaleString('en-US')} COINS FOR ${who}`; },
}); menu.mesh.visible = false; scene.add(menu.mesh); board.refresh(); menu.refresh();
op = opMenu(state, { vr: () => input.vr, alone: () => !state.unlocked /* the community manager menu has no button for it while this one is there */, playing: () => !!arena?.playing, leave: () => { shutMenus(); arena.leave(); },
  frozen: () => acct.ice, self: () => iceSelf(!acct.ice), touch: () => { state.frost = !state.frost; if (state.frost) { sound.play('crack', me.head.p, .5); say('FREEZE TOUCH IS ON. WHOEVER YOUR HANDS TOUCH FREEZES', 4); } },
  pull: () => { if (acct.ice) return say('YOU ARE FROZEN', 3); state.pull = !state.pull; if (!state.pull) pull.clear(); else if (!net.others().length) say('NOBODY ELSE IS HERE YET', 3); },
  hammer: i => { if (acct.ice) return say('YOU ARE FROZEN', 3); state.hammer = state.hammer === i ? -1 : i; smack.wait = HAMMER.rest; if (state.hammer < 0) return; state[i ? 'gunR' : 'gunL'] = false; menu.refresh(); sound.play('clang', me.hands[i].p, .8); buzz(i, .9, 120); say('CAREFUL: WHOEVER IT TOUCHES IS BANNED', 4); },
}); op.mesh.visible = false; scene.add(op.mesh); const shutMenus = () => { menu.mesh.visible = op.mesh.visible = cm.mesh.visible = false; }, told2 = e => (e.told ? e.message : 'NO ANSWER FROM THE SERVER');
cm = managerMenu(net, { vr: () => input.vr, alone: () => !state.unlocked && !acct.op, playing: () => !!arena?.playing, leave: () => { shutMenus(); arena.leave(); }, suit: () => acct.suit, mine: () => acct.turned,
  ban: async ({ id }, days) => { const o = net.everyone().find(o => o.id === id); if (!o?.card) return 'THE SERVER DOES NOT KNOW THEM'; try { await acct.exile(o, days); } catch (e) { return told2(e); } setTimeout(() => { if (net.everyone().some(x => x.id === id && x.card === o.card)) net.role === 'client' ? net.ask(id, 'BANNED', 0) : net.kick(id, 'BANNED', 0); }, 2500); return ''; }, // their own game leaves. One that doesn't is thrown out
  say: (text, to) => { const t = performance.now(); if (!net.others().length) return 'NOBODY ELSE IS HERE'; if (t - (cm.spoke || -1e9) < 2500) return 'WAIT A MOMENT'; cm.spoke = t; net.role === 'client' ? net.send({ t: 'announce', text, to }) : announce(net.me, { text, to }); return ''; },
  entity: async on => { if (!acct.token) return 'THE SERVER DOES NOT KNOW YOU'; try { await acct.entity(on); } catch (e) { return told2(e); } setTimeout(() => { if ((acct.suit === 3) !== on) acct.start(); }, 2500); return ''; },
}); cm.mesh.visible = false; scene.add(cm.mesh);
addEventListener('keydown', e => { if (input.playing && !input.vr && !acct.ice && !boo.on && !e.ctrlKey && !e.metaKey && !e.altKey && cm.key(e.key)) { e.preventDefault(); e.stopImmediatePropagation(); } }, true); // typing an announcement
let hint = null; const unsay = () => { scene.remove(hint); hint.material.map.dispose(); hint.material.dispose(); hint = null; }, say = (t, s = 6) => { if (hint) unsay(); hint = message(t); hint.userData.t = s; scene.add(hint); };
/** Panel p stands beside panel a like the page of an open book, turned towards you. s: 1 on the right, -1 on the left. */
const wing = (p, a, s) => { const x = V(s, 0, 0).applyQuaternion(a.mesh.quaternion).multiplyScalar(a.sx / 2 + .008), q = p.mesh.quaternion.copy(a.mesh.quaternion).multiply(new T.Quaternion().setFromAxisAngle(UP, (input.vr ? -.5 : -.3) * s)); p.mesh.position.copy(a.mesh.position).add(x).add(V(s * p.sx / 2, 0, 0).applyQuaternion(q)); };
/** The OP menu to the right of the mod menu, and the community manager menu to the left of whatever else there is. */
const beside = () => { if (op.twin) wing(op, menu, 1); if (cm.twin) wing(cm, menu.mesh.visible ? menu : op, -1); };
function toggleMenu() {
  if (acct.ice && !(acct.op && acct.froze === 'self')) return; if (!state.unlocked && !acct.op && !acct.manager) { if (arena.playing) { arena.quit(); return; } say('MODERATORS ONLY: USE THE HAND SCANNER ON THE TREE', 3); return; } film.hide(); talk.mesh.visible = false; const on = !(menu.mesh.visible || op.mesh.visible || cm.mesh.visible); sound.play('click', null, .8); shutMenus(); op.twin = cm.twin = false; if (!on) return;
  const mods = state.unlocked && !acct.ice; if (mods) { menu.home(); menu.refresh(); menu.mesh.visible = true; acct.opened(); } if (acct.op) { op.refresh(); op.mesh.visible = true; } if (acct.manager && !acct.ice) { cm.refresh(); cm.mesh.visible = true; } op.twin = mods && acct.op; cm.twin = cm.mesh.visible && (mods || acct.op); // side by side
  if (!input.vr) { const f = V(0, 0, -1).applyQuaternion(me.head.q); for (const { mesh } of [menu, op, cm]) { mesh.position.copy(me.head.p).addScaledVector(f, .55); mesh.quaternion.copy(me.head.q); } beside(); }
}

// ---------------------------------------------------------------- input
const loco = new Locomotion(phys.cast, floorAt, p => (arena?.area === 'forest' ? forest.fence(p) : null)), input = { roll: [0, 0], fly: [0, 0, 0] /* aside, ahead, up */, vr: false, playing: false, turn: 0, grip: [false, false], squeeze: [false, false], trig: [false, false], feel: [{}, {}], healDown: false, holding: [false, false], pads: [null, null], keys: new Set(), yaw: Math.PI * .0, pitch: 0, snap: false, menuDown: false };
loco.soft = p => { const l = pad.mesh.worldToLocal(p.clone()); return Math.abs(l.x) < .24 && Math.abs(l.y) < .32 && l.z > -.16 && l.z < .2; };
loco.teleport(forest.spawnPoint, HEAD);
const yawTo = (yaw, p) => { if (input.vr) input.turn = yaw - yawOf(local.head.q); else { input.yaw = yaw; input.pitch = 0; } loco.teleport(p, local.head.p.clone().applyAxisAngle(UP, input.vr ? input.turn : 0)); };
function buzz(h, power, ms) { const G = input.pads[h], a = G?.hapticActuators?.[0], k = Math.min(1, power); try { if (a?.pulse) a.pulse(k, ms); else G?.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: k, weakMagnitude: k })?.catch?.(() => {}); } catch { /* no rumble */ } }
const local = { head: { p: HEAD.clone(), q: new T.Quaternion() }, hands: [pose0(), pose0()] };

/** Gets the shaders of everything except `skip` ready for the light that is on right now: one a frame, so that nobody feels it. Call it until it says true. W remembers how far it is. */
const warm = (W, skip) => {
  const P = renderer.info.programs, wait = W.wait ||= []; if (!W.list) { const had = new Set(); W.list = []; for (const o of scene.children) if (!skip.has(o)) o.traverse(m => { const k = m.material && `${m.material.uuid} ${!!m.isInstancedMesh} ${!!m.isSkinnedMesh}`; if (k && !had.has(k)) { had.add(k); W.list.push(m); } }); }
  const i = wait.findIndex(p => !P.includes(p) || !patience.on || p.isReady()); /* some browsers never say that one is ready */ if (i >= 0) { const [p] = wait.splice(i, 1); if (P.includes(p)) patience.first(p); /* the first use of a shader takes a moment */ }
  if (wait.length < 4 && W.list.length) { const had = new Set(P), n = P.length; renderer.compile({ traverse: f => { while (W.list.length && P.length === n) f(W.list.pop()); }, traverseVisible: () => { /* the lights come from the scene */ } }, camera, scene); for (const p of P) if (!had.has(p)) wait.push(p); }
  return !W.list.length && !wait.length;
};
arena = new Arena({ whole: fresh => { if (fresh) { patience.quiet = 0; Object.assign(rest, { done: false, list: null, since: performance.now(), skip: new Set([lobby, ...Object.values(arena.places).map(P => P.g)].filter(g => !g.visible)) }); } /* another map has other lights, and every shader is made for its lights */ return patience.calm && (isPC || rest.done || patience.on && performance.now() - rest.since > 3000); /* each one costs a headset a picture, so there it stays dark a little longer for those you don't see yet. Without patience the game stands still for every one, so then it waits for all of them */ }, inView: v => inView(v), avatar: id => avatarOf(id), scene, asset, lobby, carry, gate: forest.home.gate, sight: forest.look, phys, loco, net, me, local, input, state, players, sound, fx, say, buzz, hands, height, wallet, pockets: () => pockets, limp: () => limp(net.me), turnTo: yawTo, smash: (id, d, by) => { const a = sim.selves.get(SELF + id); return sim.smash(a, 1, d, by, 1); }, ward: id => sim.ward(id) || sim.safe(id), renew: id => { if (sim.selves.has(SELF + id)) sim.addSelf(id); }, flood: (...a) => sim.flood(...a), bathe: (...a) => sim.bathe(...a), haul: (...a) => sim.haul(...a), pass: (...a) => sim.pass(...a), warm, apes: () => [...views].flatMap(([id, v]) => id < SELF && v.root.visible ? v.blobs() : []), moved: () => { if (!input.vr) { film?.hide(); if (talk) talk.mesh.visible = false; if (op) op.mesh.visible = false; if (cm) cm.mesh.visible = false; } if (!menu.mesh.visible) return; if (input.vr) menu.refresh(); else menu.mesh.visible = false; }, yaw: () => yawOf(me.head.q) });
function yawOf(q) { const f = V(0, 0, -1).applyQuaternion(q); return Math.atan2(-f.x, -f.z); }
// the camera sees your whole body, hats and all, but not the things that only float in front of you
film = new Camera({ renderer, scene, me, sound, say, vr: () => input.vr, cast: phys.cast, here: p => areaAt(p.y) === arena.area, tell: m => { if (net.role === 'client') net.send(m); else if (net.role === 'host') net.cast({ ...m, id: 0 }); }, hand: () => (loco.off[0] ? (loco.off[1] ? -1 : 1) : 0), up: () => UP.clone().applyQuaternion(loco.tilt), cam: () => (myAvatar.cam?.g.visible ? myAvatar.cam : null), dress: view => {
  const undo = [], set = (o, v) => { if (o && o.visible !== v) { undo.push([o, o.visible]); o.visible = v; } }, own = views.get(SELF + net.me), monster = arena.info.monster.ph === 'play' && arena.info.monster.who === net.me && arena.area === 'monster';
  for (const o of [hint, arena.hud, arena.karts.dash?.panel, arena.veil, storm.veil, storm.sign?.mesh, menu.mesh, op.mesh, cm.mesh, banner.mesh, talk.mesh, myAvatar.cam?.g]) set(o, false);
  if (view !== 'first' && input.playing) { if (myAvatar.bar?.userData.on) set(myAvatar.bar, true); if (monster) set(arena.suit.view.parts.get(1).g, true); else if (own && !ghost(net.me)) { const on = carried(own.model); for (const [b, P] of own.parts) if (on.has(b) && own.model.body(b).part === 'Head' && !own.model.body(b).flags.smashed) { set(P.g, true); if (own.model.shape !== FLESHY) for (const o of myAvatar.outfit || []) if (o.userData.mine && !o.userData.under) set(o, true); } } }
  return () => { for (const [o, v] of undo) o.visible = v; };
} });
myAvatar.lens = film.lens.screen; videoList($('videos'), film.shelf);
/** The hand with the camera in it does nothing else. */
const holdCam = i => { input.grip[i] = input.squeeze[i] = input.trig[i] = false; input.feel[i] = { squeeze: 1, thumb: true }; };
/** Does this hand hold a gun right now? A camera in it, or no hand at all, and it does not. */
const gunIn = i => state.unlocked && state[i ? 'gunR' : 'gunL'] && film.hand !== i && !loco.off[i];
const fired = [-1e9, -1e9], pulled = [false, false];
/** The gun in this hand goes off. */
function shoot(i) {
  const now = performance.now(); if (!gunIn(i) || limp(net.me) || now - fired[i] < GUN.every * 1000) return; fired[i] = now; const H = me.hands[i], p = MUZZLE.clone().applyQuaternion(H.q).add(H.p), d = V(0, 0, -1).applyQuaternion(H.q);
  if (!input.vr) { const f = V(0, 0, -1).applyQuaternion(me.head.q); d.copy(me.head.p).addScaledVector(f, Math.max(.8, Math.min(aim(GUN.range) ?? GUN.range, phys.look(me.head.p, f, GUN.range)?.d ?? GUN.range))).sub(p).normalize(); } // to where the dot is
  const arm = p.clone().sub(me.head.p), l = arm.length(), w = phys.look(me.head.p, arm.divideScalar(l), l); if (w) p.copy(me.head.p).addScaledVector(arm, Math.max(0, w.d - .02)); // not from behind a wall
  if (net.role !== 'client') { bullet(hands, { p, d, player: net.me, i, hurt: state.hurt }); return; } const e = phys.look(p, d, GUN.range), r = a => a.toArray().map(x => Math.round(x * 1e4) / 1e4); net.send({ t: 'shoot', h: i, p: r(p), d: r(d) }); bang({ p: p.toArray(), d: d.toArray(), e: p.clone().addScaledVector(d, e?.d ?? GUN.range).toArray(), n: e?.n.toArray(), who: net.me, h: i });
}
/** Does this hand hold the ban hammer right now? */
const hammerIn = i => !!acct.op && state.hammer === i && film.hand !== i && !loco.off[i];
const smack = { wait: 0, was: null, done: new Map() }; // wait: how long it does nothing yet, was: where its head was, done: whom it touched, and until when that counts
/** The head of your hammer goes through the players around you. */
function swing(dt) {
  const i = [0, 1].find(hammerIn); if (i === undefined || !input.playing || input.away || limp(net.me)) { smack.was = null; smack.wait = Math.max(smack.wait, .2); return; } const now = headOf(me.hands[i], i), was = smack.was || now, t = performance.now(); smack.was = now; if ((smack.wait -= dt) > 0 || was[0].distanceTo(now[0]) > 1.5) return;
  for (const p of players.values()) { const v = views.get(SELF + p.id); if (!p.ready || !v?.root.visible || !near(p.cur.head.p.y) || smack.done.get(p.id) > t) continue; const on = v.model.connected(0); if (touches(was, now, [...v.parts].filter(([b]) => on.has(b)).map(([b, P]) => ({ part: v.model.body(b).part, p: P.g.position, q: P.g.quaternion })))) { smack.done.set(p.id, t + 4000); ban(p.id, i); } }
}
/** You touched somebody with it. The server bans them, if you may do that, and then whoever runs the room shows it and throws them out. */
async function ban(id, h) {
  const o = net.everyone().find(o => o.id === id); sound.play('clang', me.hands[h].p, 1); buzz(h, 1, 200); let why = ''; if (!o?.card) return say('THE SERVER DOES NOT KNOW THEM', 3); try { await acct.hammer(o); } catch (e) { why = e.told ? e.message : 'NO ANSWER FROM THE SERVER'; }
  if (why && !/INVINCIBLE/.test(why)) return say(why, 4); const m = { t: 'hammer', h, id }; net.role === 'client' ? net.send(m) : hammered(net.me, m);
}
const chilly = { was: [null, null], done: new Map(), busy: false }; // was: where your hands were, done: whom they touched, and until when that counts
/** Your hands go through the players around you. C: { was, done } of whoever wants to know, ok(i): does this hand count, r: how thick it is, hit(id, i): one of them was touched, and not a moment ago already. */
function feel(C, ok, r, hit) {
  const t = performance.now();
  for (const i of [0, 1]) {
    const was = C.was[i], now = C.was[i] = ok(i) && !loco.off[i] ? me.hands[i].p.clone() : null; if (!now || !was || was.distanceTo(now) > 1.5) continue;
    for (const p of players.values()) { const v = views.get(SELF + p.id); if (!p.ready || !v?.root.visible || p.cur.head.p.distanceTo(now) > 2.5) continue; const on = v.model.connected(0); if (!touches([was, was], [now, now], [...v.parts].filter(([b]) => on.has(b)).map(([b, P]) => ({ part: v.model.body(b).part, p: P.g.position, q: P.g.quaternion })), r)) continue; const again = C.done.get(p.id) > t; C.done.set(p.id, t + 1500); if (!again) hit(p.id, i); }
  }
}
/** Freeze touch: your hands go through the players around you. Whoever they touch freezes, and who was frozen like that thaws. Nothing happens again until the hand was away for a moment. */
function chillTouch() { const able = !!acct.op && state.frost && input.playing && !input.away && !acct.ice && !limp(net.me) && !arena.karts.track; feel(chilly, i => able && !hammerIn(i), .07, nip); }
/** You touched somebody with it. */
async function nip(id, h) {
  const o = net.everyone().find(o => o.id === id), on = !sim.ice(id), at = me.hands[h].p.clone(); buzz(h, .9, 120); if (!o?.card) return say('THE SERVER DOES NOT KNOW THEM', 3);
  try { await acct.frost(o, on); } catch (e) { return say(e.told ? e.message : 'NO ANSWER FROM THE SERVER', 4); } sound.play('crack', at, .7); fx.mist.puff(at, V(0, .3, 0), 4, .12); say(`${o.name} ${on ? 'IS FROZEN' : 'THAWS'}`, 3);
}
/** FREEZE YOURSELF. The server tells your game, like with everything the moderators choose. */
async function iceSelf(on) {
  if (chilly.busy) return; if (!acct.token) return say('THE SERVER DOES NOT KNOW YOU', 3); chilly.busy = true;
  try { await acct.frost(null, on); setTimeout(() => { if (acct.ice !== on) acct.start(); }, 2500); } catch (e) { say(e.told ? e.message : 'NO ANSWER FROM THE SERVER', 4); } chilly.busy = false;
}
/** Somebody was banned with it. */
function bonk(f) { const p = V(...f.p), name = net.everyone().find(o => o.id === f.who)?.name || 'MONKE'; if (f.who !== net.me) say(`${name} WAS BANNED`, 5); if (!near(p.y)) return; stamp.hit(p, name); sound.play('ban', p, 1.4); fx.sparks.burst(p, V(0, 1, 0), 60, 4); fx.mist.puff(p, V(0, .6, 0), 6, .22); }
/** What every hand points at, and pulls over. A hand that does that does nothing else. */
const pull = new Pull({ scene, me, id: () => net.me, carry, sound, buzz: (...a) => buzz(...a), send: m => (net.role === 'client' ? net.send(m) : drag(net.me, m)), hand: (by, h) => carry.pose(by)?.hands[h].p, body: id => carry.pose(id)?.head.p,
  list: () => [...players.values()].filter(p => p.ready && near(p.cur.head.p.y) && !limp(p.id) && !carry.of(p.id)).map(p => ({ id: p.id, p: p.cur.head.p })), clear: (a, b) => { const d = b.clone().sub(a), l = d.length(); return l < .01 || !phys.look(a, d.divideScalar(l), Math.max(.01, l - .15)); } }), stamp = new Stamp(scene);
const pulling = dt => {
  const able = !!acct.op && state.pull && !acct.ice && input.playing && !input.away && !limp(net.me) && !carry.of(net.me), ok = i => able && !scoot.on[i] && !hammerIn(i) && !gunIn(i) && film.hand !== i && !loco.off[i] && !pockets.held[i] && !input.holding[i] && !grips.on[i] && door.held !== i && arena.caves.held(i) < 0, vr = input.vr, one = vr ? -1 : [1, 0].find(i => pull.busy(i) || ok(i)) ?? -1, eye = V(0, 0, -1).applyQuaternion(me.head.q);
  pull.tick(dt, [0, 1].map(i => ok(i) && (vr || i === one)), vr ? input.trig : [input.tug, input.tug], i => (vr ? { p: me.hands[i].p, d: V(0, 0, -1).applyQuaternion(me.hands[i].q) } : { p: me.head.p, d: eye }));
  if (vr) for (const i of [0, 1]) if (pull.busy(i)) { input.trig[i] = input.grip[i] = input.squeeze[i] = false; input.feel[i] = { squeeze: 1, point: true, thumb: true }; }
};
/** A hand with a gun in it grabs nothing. */
const holdGuns = () => { for (const i of [0, 1]) { if (hammerIn(i)) { input.grip[i] = input.squeeze[i] = input.trig[i] = false; input.feel[i] = { squeeze: 1, trigger: 1, thumb: true }; } const t = input.trig[i], on = gunIn(i); if (on) { input.grip[i] = false; input.feel[i] = { squeeze: 1, trigger: 1, thumb: true }; } if (input.vr && on && t && !pulled[i] && !input.away) shoot(i); pulled[i] = t; } };
/** What hangs on your arms, and what you took off them: a hand with something in it does nothing else. */
const miniIn = i => myAvatar.mini?.hand === i;
const pick = arena.caves.mines.pick, pockets = new Pockets({ av: () => myAvatar, hands: me.hands, sound, buzz: (...a) => buzz(...a), more: i => (arena.area === 'caves' ? pick.reach(i) : 0), tool: () => pick.have }), spare = i => !loco.off[i] && film.hand !== i && !gunIn(i) && !hammerIn(i) && !pull.busy(i) && !input.holding[i] && door.held !== i && arena.caves.held(i) < 0, scoot = arena.caves.scoot, idle = i => spare(i) && !scoot.on[i] && !miniIn(i);
const FIST = { squeeze: 1, trigger: 1, thumb: true }, busy = () => { for (const i of [0, 1]) { if (pockets.held[i]) { input.grip[i] = input.squeeze[i] = input.trig[i] = false; input.feel[i] = { ...FIST }; } if (scoot.on[i] && !input.vr) input.feel[i] = { ...FIST, trigger: +scoot.press }; } };
/** A sea scooter from the Rift, in one hand or in both. */
const holdScoot = dt => { if (input.away || !input.playing || limp(net.me) || carry.of(net.me) || arena.area !== 'caves') { scoot.drop(); scoot.press = false; } else scoot.tick(dt, input.vr ? input.squeeze : null, input.trig, [0, 1].map(i => spare(i) && !miniIn(i) && !pockets.held[i] && !grips.on[i])); };
const holdThings = dt => { if (input.away || !input.playing || limp(net.me)) pockets.clear(); else pockets.tick(dt, input.squeeze, input.trig, [idle(0), idle(1)], input.vr); busy(); };
/** Swinging on the chains in the caves. */
const grips = new Grips({ loco, input, sound, say: (...a) => say(...a), buzz: (...a) => buzz(...a) }), chains = () => (arena.area === 'caves' ? arena.caves.chains : null);
const holdChains = (dt, hp, hs, tq) => {
  const vr = input.vr, q = tq.clone().multiply(local.head.q), look = vr ? null : { p: hp.clone().add(loco.offset), d: V(0, 0, -1).applyQuaternion(q), near: () => aim(2.4) }; grips.tick(dt, chains(), hp, hs, input.away ? grips.on.map(Boolean) : vr ? [0, 1].map(i => input.squeeze[i] || input.trig[i]) : desk.map(d => d.want), [0, 1].map(i => idle(i) && !pockets.held[i]), yawOf(q), look);
  for (const i of [0, 1]) if (grips.on[i]) { input.feel[i] = { ...FIST }; if (!vr) local.hands[i].q.setFromEuler(new T.Euler(.5, input.yaw, 0, 'YXZ')); }
};
const torches = new Torches(scene, phys.look);
/** Every flashlight that is on, the nearest first. Nothing shines in the blackout. */
function shine() { const L = []; if (arena.area !== 'blackout') for (const av of [myAvatar, ...[...players.values()].filter(p => p.ready).map(p => p.avatar)]) if (av.root.visible) for (const F of av.fist || []) if (F?.id === 'flashlight' && F.on) L.push(beamOf(F.o)); torches.tick(L.sort((a, b) => a.p.distanceToSquared(me.head.p) - b.p.distanceToSquared(me.head.p))); }
/** Whoever comes by a small one on the shoulder of player `of`, so that it can wave. */
function passer(at, of) { let best = null, d = MINI.far; for (const [id, p] of [[net.me, input.playing ? me.head.p : null], ...[...players.values()].map(p => [p.id, p.ready ? p.cur.head.p : null])]) if (id !== of && p && at.distanceTo(p) < d) { d = at.distanceTo(p); best = p; } return best; }
/** Something in somebody's hand goes off: the flag jumps out of the toy gun, or a plush squeaks. */
const NOISE = { toygun: 'pop', duck: 'duck', walkie: 'radio' }, goesOff = at => (i, id, on) => { if (!near(at.hands[i].p.y)) return; if (id === 'flashlight') sound.play('click', at.hands[i].p, .8); else if (on) sound.play(NOISE[id] || 'squeak', at.hands[i].p, id === 'walkie' ? .5 : .9); else if (id === 'walkie') sound.play('over', at.hands[i].p, .5); };
const toggleCamera = () => { menu.mesh.visible = op.mesh.visible = cm.mesh.visible = talk.mesh.visible = false; film.toggle(); };
// voices: only from players in the same place, and each from its own head
voice = new Voice({ net, sound, store, say, me: () => me.head.p, hint: () => `WANT TO TALK? PRESS ${pads.name('talk', input.vr)}`, ask: () => (input.vr && watch.pc ? 'YOUR BROWSER ASKS ON THE MONITOR: ALLOW THE MICROPHONE' : ''), key: o => (o.card && pidOf(o.card)) || `${net.code} ${o.id} ${o.name}`, where: id => { const p = players.get(id); return p?.ready && areaAt(p.cur.head.p.y) === areaAt(me.head.p.y) ? p.cur.head.p : null; }, changed: () => { if (talk?.mesh.visible) talk.refresh(); } });
const WALKIE = ITEMS.findIndex(o => o.id === 'walkie');
/** What everybody with a walkie talkie hears, however far apart they are. */
const radio = new Radio({ voice, mine: () => wallet.on(WALKIE), has: o => !!(o.more >> WALKIE - LATE & 1), holds: () => pockets.calling, click: on => sound.play(on ? 'radio' : 'over', null, .5), sends: id => { const p = players.get(id); return !!p?.ready && !!p.flags.held?.some((n, i) => n >> 4 === 1 && [HELD.left, HELD.right].includes(kindOf(n)) && p.avatar.arms?.[kindOf(n) - 1]?.id === 'walkie'); } });
talk = voicePanel(voice, toggleCheese); scene.add(talk.mesh);
refreshCheese = () => {
  for (const view of views.values()) view.refreshCheese();
  if (cheese.value) for (const id of sound.voices?.keys() || []) sound.quiet(id);
  talk.later();
};
function toggleTalk() { shutMenus(); film.hide(); const m = talk.mesh; m.visible = !m.visible; talk.refresh(); sound.play('click', null, .8); if (m.visible && !input.vr) { m.position.copy(me.head.p).addScaledVector(V(0, 0, -1).applyQuaternion(me.head.q), .55); m.quaternion.copy(me.head.q); } }
const panels = () => (limp(net.me) ? [menu, op, cm, film.panel, talk] : [menu, op, cm, film.panel, talk, board, desktop, pad, reports, ...shop.active, arena.karts.board, arena.places.monster?.pc, ...arena.caves.ores.shops]).filter(Boolean);
/** Turns an offset from your head so that it is in front of you, also when you hang in the air upside down. */
const inView = v => v.applyAxisAngle(UP, yawOf(loco.tilt.clone().invert().multiply(me.head.q))).applyQuaternion(loco.tilt);
/** The mod menu lets you fly, as long as you are in one piece. */
const flying = () => state.fly && state.unlocked && input.playing && !limp(net.me);
// Mini Fleshy rides the same hand transforms locally and on other players.
// Reconstruct the walk on each client from the owner's smoothed route.
function miniFloor(p) {
  const from = p.clone(); from.y += .23;
  const d = phys.ground(from, 4);
  if (d !== null) return from.y - d;
  const y = floorAt(p.x, p.z, p.y, true);
  return Number.isFinite(y) && Math.abs(p.y - y) < 4 ? y : null;
}
function miniContext(av, id) {
  if (!av.mini) return null;
  const remote = id === net.me ? null : players.get(id);
  if (remote) {
    const f = remote.flags, i = f.held?.findIndex(n => kindOf(n) === HELD.mini) ?? -1;
    av.mini.move(i, i < 0 && !!f.follow);
  }
  const pose = remote?.cur || stand();
  return { head: pose.head, hands: pose.hands, floor: miniFloor, wall: phys.look };
}
const miniFree = i => spare(i) && !scoot.on[i] && !grips.on[i] && !pockets.held[i];
const canCarryMini = () => !limp(net.me) && !ghost(net.me) && chest(net.me) &&
  shapeOf(net.me) !== FLESHY && monsterNow() !== net.me && !arena.karts.track;
function holdMini(seen) {
  const m = myAvatar.mini;
  if (!m || !input.playing || input.away || acct.ice || !canCarryMini()) return;
  const i = m.grip(me.hands, input.squeeze, seen.map((ok, j) => ok && miniFree(j)), miniFloor);
  if (i >= 0) {
    buzz(i, .35, 55);
    sound.play('grab', me.hands[i].p, .45);
    if (m.hand >= 0 && !m.taughtVR) {
      say('TIP YOUR PALM TO DANGLE • LOWER AN OPEN HAND TO SET DOWN', 3);
      m.taughtVR = true;
    }
  }
  if (m.hand >= 0) {
    const h = m.hand;
    input.grip[h] = input.squeeze[h] = input.trig[h] = false;
    input.feel[h] = { point: true };
  }
}
function deskMini(home) {
  const m = myAvatar.mini;
  if (!m) return say('EQUIP MINI FLESHY IN THE UNDERGROUND MALL', 3);
  if (!canCarryMini()) return;
  if (home) m.move();
  else if (m.hand >= 0) m.move(-1, true);
  else {
    const i = [1, 0].find(miniFree);
    if (i === undefined) return say('FREE A HAND FOR MINI FLESHY', 2);
    m.move(i);
    if (!m.taught) say('HOLD R TO TIP • P TO SET DOWN • SHIFT + P FOR SHOULDER', 3);
    m.taught = true;
  }
}
function readXR(frame, dt) {
  const ref = renderer.xr.getReferenceSpace(), vp = ref && frame.getViewerPose(ref); if (!vp) return false; const set = (o, t) => { o.p.set(t.position.x, t.position.y, t.position.z); o.q.set(t.orientation.x, t.orientation.y, t.orientation.z, t.orientation.w); };
  set(local.head, vp.transform); input.away = frame.session.visibilityState !== 'visible'; input.grip = [false, false]; input.squeeze = [false, false]; input.trig = [false, false]; input.feel = [{}, {}]; input.fly = [0, 0, 0]; let stick = 0, up = 0, m = false, cam = false, fix = false, chat = false; const seen = [false, false];
  if (!input.away) for (const s of frame.session.inputSources) {
    const h = s.handedness === 'left' ? 0 : s.handedness === 'right' ? 1 : -1; if (h < 0) continue; const g = s.gripSpace && frame.getPose(s.gripSpace, ref), r = frame.getPose(s.targetRaySpace, ref); if (!g && !r) continue; seen[h] = true;
    set(local.hands[h], (r || g).transform); if (g) local.hands[h].p.set(g.transform.position.x, g.transform.position.y, g.transform.position.z);
    const G = s.gamepad; input.pads[h] = G; if (!G) continue; let P = pads.read(h, G, s.profiles, h ? (input.stick || (loco.air > FLY ? 'air' : '')) === 'air' : flying() || loco.wet > .5 || loco.hang.some(Boolean)); if (acct.ice) P = { ...P, squeeze: false, trig: false, feel: {}, x: h ? P.x : 0, y: 0, heal: false, menu: P.menu && acct.froze === 'self', camera: false }; /* frozen: you can turn around and talk, and thaw if you did it yourself */ input.squeeze[h] = P.squeeze; input.trig[h] = P.trig; input.grip[h] = P.squeeze || P.trig; input.feel[h] = P.feel; if (h) { stick = P.x; up = P.y; fix = P.heal; chat = P.talk; } else { input.fly[0] = P.x; input.fly[1] = P.y; m = P.menu; cam = P.camera; }
  }
  seen.forEach((ok, h) => { if (!ok) { local.hands[h].p.copy(local.head.p).add(V(h ? .22 : -.22, -.4, -.12).applyAxisAngle(UP, yawOf(local.head.q))); local.hands[h].q.copy(local.head.q); } });
  if (arena.karts.track) { arena.karts.xr(m, fix, up > .72); return true; }
  holdMini(seen);
  film.carry(input.squeeze.map((s, i) => s && !loco.off[i])); { const c = film.hand, t = input.trig[Math.max(0, c)]; if (c >= 0 && t && !input.flipDown) { film.turn(); buzz(c, .5, 40); } input.flipDown = t; if (c >= 0) holdCam(c); } // its trigger turns the camera around
  holdScoot(dt); holdGuns(); pulling(dt); holdThings(dt);
  // flying: either trigger rises, either grip sinks, unless that hand needs the button for something else
  for (const i of [0, 1]) if (!input.holding[i] && door.held !== i && film.hand !== i) input.fly[2] += (input.trig[i] && !gunIn(i) && !(i && arena.area === 'blackout') ? 1 : 0) - (input.squeeze[i] ? 1 : 0); input.fly[2] = Math.sign(input.fly[2]);
  // the right stick turns you on the ground and rolls you over in the air. A stick that is already pushed waits until it is let go first
  const pushed = Math.hypot(stick, up) > .4; if (!pushed) input.stick = null; else input.stick ??= loco.air > FLY ? 'air' : 'floor'; if (input.stick === 'air') input.snap = true; input.roll = input.stick === 'air' ? [stick, up] : [0, 0];
  if (Math.abs(stick) > .7 && !input.snap && !loco.levelling) { input.snap = true; turnBy(-Math.sign(stick) * Math.PI / 4); } else if (!pushed) input.snap = false; if (m && !input.menuDown) toggleMenu(); input.menuDown = m; if (cam && !input.camDown) toggleCamera(); input.camDown = cam; if (chat && !input.chatDown) toggleTalk(); input.chatDown = chat; if (fix && !input.healDown) heal(); input.healDown = fix; return true;
}
function turnBy(a) { const q = new T.Quaternion().setFromAxisAngle(UP, input.turn), before = local.head.p.clone().applyQuaternion(q); input.turn += a; loco.jumps++; const after = local.head.p.clone().applyAxisAngle(UP, input.turn), d = before.sub(after); loco.offset.add(d); for (const h of loco.hands) { h.last = null; h.touching = false; } loco.lastHead = null; }

// mouse and keyboard, so the game can be tried without a headset
const desk = [0, 1].map(i => ({ punch: 0, reach: 0, dist: .7, want: false, pull: 0, twist: 0, cam: 0, flip: 0, swing: 0, dig: false, side: i ? 1 : -1 })); let lastDesk = 1; const ray = new T.Raycaster();
function aim(max) { ray.set(me.head.p, V(0, 0, -1).applyQuaternion(me.head.q)); ray.far = max; const L = []; const men = state.takePlayers || state.hurt || state.slam || arena.hunting; for (const [id, v] of views) { if (id < SELF || (men && id !== SELF + net.me && v.root.visible)) { L.push(v.root); continue; } const on = carried(v.model); for (const [b, P] of v.parts) if (!on.has(b) || (b === 0 && id === SELF + net.me)) L.push(P.g); } const h = ray.intersectObjects(L, true)[0]; return h ? h.distance : null; }
function aimPanel() { ray.set(me.head.p, V(0, 0, -1).applyQuaternion(me.head.q)); ray.far = 2.6; for (const p of panels()) { if (!p.shown()) continue; const h = ray.intersectObject(p.mesh, false)[0]; if (h) { const l = p.mesh.worldToLocal(h.point.clone()); return [p, p.at(l.x, l.y)]; } } return null; }
function readDesk(dt) {
  input.trig = [false, false]; holdScoot(dt); pulling(dt); holdThings(dt);
  film.carry(desk.map((d, i) => d.want && d.reach > .93 && !loco.off[i] && !miniIn(i)), ['KeyQ', 'KeyE'].map((c, i) => input.keys.has(c) && !loco.off[i] && !miniIn(i))); const k = input.keys, q = new T.Quaternion().setFromEuler(new T.Euler(input.pitch, input.yaw, 0, 'YXZ')); local.head.p.copy(HEAD); local.head.q.copy(q);
  const key = n => (k.has(n) ? 1 : 0); input.roll = [key('ArrowRight') - key('ArrowLeft'), key('ArrowUp') - key('ArrowDown')];
  input.fly = [key('KeyD') - key('KeyA'), key('KeyW') - key('KeyS'), key('Space') - key('KeyZ')]; if (!flying() && !(loco.wet > .5) && !loco.hang.some(Boolean)) { const w = V((k.has('KeyD') ? 1 : 0) - (k.has('KeyA') ? 1 : 0), 0, (k.has('KeyS') ? 1 : 0) - (k.has('KeyW') ? 1 : 0)).applyAxisAngle(UP, input.yaw); if (w.lengthSq()) w.setLength((k.has('ShiftLeft') ? 5 : 3) * (state.speed ? 1.8 : arena.hunting ? 1.12 : 1)); const blend = loco.shoved > -.35 ? .015 : 1 - Math.exp(-dt * (loco.grounded ? 12 : 5)); loco.vel.x += (w.x - loco.vel.x) * blend; loco.vel.z += (w.z - loco.vel.z) * blend; if (k.has('Space') && loco.grounded) loco.vel.y = Math.min(loco.maxJump, state.speed ? 7 : 4.6); }
  desk.forEach((d, i) => {
    if (miniIn(i)) {
      d.want = d.was = input.grip[i] = input.squeeze[i] = false;
      d.reach = d.punch = 0;
      d.flip += (key('KeyR') - d.flip) * (1 - Math.exp(-12 * dt));
      local.hands[i].p.copy(V(.19 * d.side, -.245 + .29 * d.flip, -.51).applyQuaternion(q).add(HEAD));
      local.hands[i].q.copy(q).multiply(new T.Quaternion().setFromAxisAngle(UP, .88 * d.side * d.flip))
        .multiply(new T.Quaternion().setFromAxisAngle(V(0, 0, 1), -d.side * Math.PI * (.5 - d.flip)));
      return;
    }
    d.flip = 0;
    const cam = film.hand === i; d.cam += ((cam ? 1 : 0) - d.cam) * (1 - Math.exp(-dt * 14)); d.want = !cam && !gunIn(i) && !hammerIn(i) && !pull.busy(i) && !pockets.held[i] && !scoot.on[i] && k.has(i ? 'KeyE' : 'KeyQ'); if (d.want && !d.was) { d.dist = film.ahead() ?? Math.min(state.longArms ? 2.2 : 1.35, aim(2.2) ?? .7) + .03; d.pull = d.twist = 0; lastDesk = i; } d.was = d.want; d.reach += ((d.want ? 1 : 0) - d.reach) * (1 - Math.exp(-dt * 24)); if (d.want && d.twist !== 0 && !k.has('KeyR')) d.twist *= Math.exp(-dt * 4); if (d.want && k.has('KeyR') && i === lastDesk) d.twist += dt * 2.6; input.grip[i] = input.squeeze[i] = d.want && d.reach > .93;
    const rest = V(.20 * d.side, -.20, -.36).lerp(film.open ? V(.29 * d.side, -.18, -.38) : film.flip ? V(.15 * d.side, -.19, -.52) : V(.21 * d.side, -.19, -.50), d.cam), hq = q.clone(); let p = rest.clone();
    if ((gunIn(i) || pull.busy(i)) && !d.want) { p.set(.15 * d.side, -.17, pull.busy(i) ? -.56 : -.44); hq.multiply(new T.Quaternion().setFromUnitVectors(V(0, 0, -1), V(0, 0, -12).sub(p).normalize())); }
    else if (kindOf(pockets.held[i]) === HELD.pick) { const was = d.swing; if (was > 0 || d.dig) { d.swing = Math.min(1, was + dt / SWIPE.time); if (was < SWIPE.at && d.swing >= SWIPE.at) pick.strike(me.head.p, V(0, 0, -1).applyQuaternion(q), i); if (d.swing >= 1) d.swing = d.dig ? 1e-6 : 0; } const w = swipe(d.swing, d.side); p.copy(w.p); hq.multiply(new T.Quaternion().setFromEuler(new T.Euler(w.a, w.y, 0))); }
    else if (pockets.held[i] && !(d.punch > 0)) { p.set(.16 * d.side, -.17, -.43); if (pockets.id(i) === 'toygun') hq.multiply(new T.Quaternion().setFromUnitVectors(V(0, 0, -1), V(0, 0, -12).sub(p).normalize())); }
    else if (d.want) { p.lerp(V(0, 0, -d.dist), d.reach); p.add(V(d.side * d.pull * .75, 0, d.pull * .6)); hq.multiply(new T.Quaternion().setFromAxisAngle(V(.25 * d.side, -.8, -.5).normalize(), d.twist)); }
    else if (hammerIn(i)) { d.swing = d.punch > 0 || d.swing > 0 ? Math.min(1, (d.swing || 1e-6) + dt / SWIPE.time) : 0; d.punch = 0; if (d.swing >= 1) d.swing = 0; const w = swipe(d.swing, d.side); p.copy(w.p).add(V(0, .03, 0)); hq.multiply(new T.Quaternion().setFromEuler(new T.Euler(w.a, w.y * .4, 0))); }
    else if (d.punch > 0) { d.punch = Math.max(0, d.punch - dt / (state.spear && d.punch < .58 && d.held ? 1.3 : .3)); const t = 1 - d.punch; if (state.blades) { const a = d.side * (1.25 - 2.6 * Math.min(1, t * 1.35)); p.set(-Math.sin(-a) * .42, -.10 - .1 * Math.sin(t * 3), -Math.cos(a) * .42); hq.multiply(new T.Quaternion().setFromAxisAngle(UP, -a)); } else { const e = t < .42 ? (t / .42) ** 2 : 1 - (t - .42) / .58; p.lerp(V(.02 * d.side, -.02, state.longArms ? -1.9 : -1.12), e); } }
    local.hands[i].p.copy(p.applyQuaternion(q).add(HEAD)); local.hands[i].q.copy(hq);
  });
}
const canvas = renderer.domElement;
canvas.addEventListener('mousedown', e => { if (!input.playing || input.vr) return; if (document.pointerLockElement !== canvas) { lock(); return; } if (arena.karts.track || boo.on) return; const h = aimPanel(); if ((limp(net.me) || acct.ice) && !h) return; if (!h && e.button === 0 && pull.aim.some(x => x !== null)) { input.tug = true; return; } if (arena.area === 'blackout' && !h) { const g = [1, 0].find(gunIn); if (e.button === 2) { if (g !== undefined) shoot(g); else arena.burst(); } else input.scan = true; return; } if (h) { if (h[0].press(h[1])) sound.play('click', null, .8); return; } if (e.button === 0 && arena.area === 'forest' && nearDoor()) { if (door.goal > .5) door.goal = 0; else locked(); return; } const b = nearButton(); if (e.button === 0 && b) { b(); return; } if (scoot.n >= 0) { if (e.button === 0) scoot.press = true; return; } const g = [e.button === 2 ? 1 : 0, 1].find(gunIn); if (g !== undefined) { shoot(g); return; } const w = [e.button === 2 ? 1 : 0, 1].find(i => pockets.works(i)); if (w !== undefined) { pockets.use(w); pockets.down = true; return; } const ham = [0, 1].find(hammerIn); if (ham !== undefined) { desk[ham].punch = 1; return; } const P = pick.held.lastIndexOf(true); if (P >= 0) { desk[P].dig = true; desk[P].swing ||= 1e-6; return; } const D = desk[e.button === 2 || film.hand === 0 || desk[0].want ? 1 : 0]; D.punch = 1; D.held = true; });
addEventListener('mouseup', e => { if (!(e.buttons & 3)) pockets.down = false; if (e.button === 0) input.scan = input.tug = scoot.press = false; if (!(e.buttons & 3)) for (const d of desk) d.dig = false; if (!(e.buttons & 1)) desk[0].held = false; if (!(e.buttons & (film.hand === 0 || desk[0].want ? 3 : 2))) desk[1].held = false; });
canvas.addEventListener('contextmenu', e => e.preventDefault());
addEventListener('mousemove', e => { if (document.pointerLockElement !== canvas || performance.now() < input.calm) return; input.yaw -= e.movementX * .0023; input.pitch = Math.max(-1.5, Math.min(1.5, input.pitch - e.movementY * .0023)); });
addEventListener('wheel', e => { const d = desk[lastDesk]; if (d.want) d.pull = Math.max(-.3, Math.min(1.4, d.pull + Math.sign(e.deltaY) * .07)); }, { passive: true });
addEventListener('keydown', e => { if (!input.playing || input.vr || e.repeat || boo.on) return; if (acct.ice && e.code !== 'KeyT' && e.code !== 'KeyM') { e.preventDefault(); return; } input.keys.add(e.code); if (arena.karts.track) { e.preventDefault(); arena.karts.action(e.code); return; } if (e.code === 'KeyP') deskMini(e.shiftKey); if (e.code === 'KeyF') wantSpawn(); if (e.code === 'KeyG' && scoot.n >= 0) scoot.drop(); else if (e.code === 'KeyG' && !limp(net.me) && !pockets.next([idle(0), idle(1)])) say('GET SOMETHING TO HOLD IN THE UNDERGROUND MALL', 3); if (e.code === 'KeyM') toggleMenu(); if (e.code === 'KeyH') heal(); if (e.code === 'KeyC') toggleCamera(); if (e.code === 'KeyT') toggleTalk(); if (e.code === 'KeyV') film.look(); if (e.code === 'KeyB') film.record(); if (e.code === 'KeyX' && (film.open || film.rec || film.put)) film.turn(); if (['Space', 'KeyQ', 'KeyE', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault(); });
addEventListener('keyup', e => input.keys.delete(e.code)); addEventListener('blur', () => input.keys.clear());
const lock = () => { try { const p = canvas.requestPointerLock(); p?.catch?.(() => {}); } catch { /* not allowed here */ } };
document.addEventListener('pointerlockchange', () => { input.calm = performance.now() + 120; /* the first move after a click is a jump, not a look */ $('paused').hidden = document.pointerLockElement === canvas || !input.playing || input.vr || boo.on; });

// ---------------------------------------------------------------- frozen by the moderators
const frost = new Frost((x, z, y) => floorAt(x, z, y)); let cold = null; // how you stand: { wait: pictures until then, at and q: your head, hands: as seen from your head, vy: how fast you still fall, live: where your real hands are }
/** From now on you can't move. First out of whatever would move you, or wait for you. */
function freeze() {
  cold = null; if (arena?.karts.track) arena.karts.leave(); else if (arena?.playing) arena.leave(); else if (arena?.mine) arena.drop(); if (net.role !== 'client') stiffen(net.me); scoot.drop(); film.hide(); shutMenus(); talk.mesh.visible = false; grips.clear(); input.keys.clear(); input.scan = input.tug = scoot.press = false; for (const d of desk) Object.assign(d, { punch: 0, swing: 0, dig: false, held: false });
  if (input.playing) { say(acct.froze === 'self' ? `YOU FROZE YOURSELF. PRESS ${pads.name('menu', input.vr)} TO THAW` : `${acct.froze ? 'SOMEBODY' : 'A MODERATOR'} FROZE YOU. YOU CAN LOOK AROUND AND TALK`, 8); sound.play('crack', me.head.p, .7); }
}
/** Where your head has to stay, or null while you are not frozen. down: you are lying on the ground, and about to get up. */
function solid(dt, down) {
  if (!acct.ice || !input.playing) { cold = null; return null; } input.grip = [false, false]; input.squeeze = [false, false]; input.trig = [false, false]; input.fly = [0, 0, 0]; input.roll = [0, 0]; if (down) return null; cold ||= { wait: 12, area: arena.area }; if (cold.at && cold.area !== arena.area) cold = { wait: 12, area: arena.area };
  if (!cold.at) { loco.vel.x = loco.vel.z = 0; if (--cold.wait > 0) return null; const back = loco.tilt.clone().invert(); Object.assign(cold, { at: me.head.p.clone(), q: back.clone().multiply(me.head.q), hands: me.hands.map(h => ({ p: h.p.clone().sub(me.head.p).applyQuaternion(back), q: back.clone().multiply(h.q) })), vy: Math.min(0, loco.vel.y), live: me.hands.map(h => ({ p: h.p.clone(), q: h.q.clone() })) }); }
  cold.vy = settle(cold.at, cold.vy, dt, phys.cast, arena.caves.sea(cold.at)); return cold.at;
}
/** Your hands stay where they froze, whatever you do with them. */
function keepStill() { if (!cold?.at) return; me.hands.forEach((h, i) => { cold.live[i].p.copy(h.p); cold.live[i].q.copy(h.q); h.p.copy(cold.hands[i].p).add(cold.at); h.q.copy(cold.hands[i].q); }); }
/** You as the others see you. */
const stand = () => (cold?.at ? { head: { p: cold.at, q: cold.q }, hands: me.hands } : me);
/** The hands that press buttons, for the voice chat. */
const reach = () => (cold?.at ? cold.live : me.hands);

// ---------------------------------------------------------------- HELLO HELLO
const hellos = new Hellos(scene), tune = new Tune(sound), clutch = { was: [null, null], done: new Map() }, taken = new Set();
/** You are him, and your hands find somebody. */
function hug() { const able = acct.suit === 3 && ghost(net.me) && net.role !== 'solo' && input.playing && !input.away && !acct.ice && !arena.karts.track; feel(clutch, () => able, HI.reach, (id, h) => { if (ghost(id)) return; buzz(h, 1, 300); net.role === 'client' ? net.send({ t: 'boo', id }) : boo.touch(net.me, { id }); }); }
/** Your game stands still, and only a headset still follows your head, because a picture that sticks to your face makes people sick. */
function haunted(xr) {
  const at = input.vr && xr?.getViewerPose(renderer.xr.getReferenceSpace())?.transform; if (at) { local.head.p.copy(at.position); local.head.q.copy(at.orientation); } if (net.role === 'client') net.beat(); renderer.render(scene, camera);
}
/** He got you. */
function scare() {
  if (boo.on || ice || !input.playing) return; boo.on = true; for (const o of [menu, op, cm, talk, banner]) o.mesh.visible = false; arena.hud.visible = false; if (hint) hint.visible = false; input.keys.clear(); if (film.rec) film.stop(); if (document.pointerLockElement) document.exitPointerLock(); $('paused').hidden = $('dot').hidden = true; voice.drop(); voice.hangAll(); radio.clear(); for (const h of [0, 1]) buzz(h, 1, 1200);
  const alone = net.role !== 'client'; net.hooks = {}; if (alone) net.stop(); /* whoever runs the room can't do that while standing still: the others play on without it */ tune.whisper(crash);
}
/** The end of this game, but only of this game: everything it runs is switched off, and the page says so. */
function crash() {
  boo.over = true; renderer.setAnimationLoop(null); acct.listen(false); clearTimeout(acct.timer); net.stop(); { const c = sound.c; sound.c = null; sound.start = () => {}; /* leaving VR wants it back */ c?.close().catch(() => {}); } renderer.xr.getSession()?.end().catch(() => {}); input.playing = false; grave();
}

// ---------------------------------------------------------------- the moderators' lightning
/** Black as coal, or not any more. */
const char = (id, on = true) => { const v = views.get(SELF + id); if (v) for (const B of [...v.model.bodies.values()]) v.own(B)?.color.setScalar(on ? .07 : 1); };
const doomed = new Set();
/** Whoever runs the room shows everybody the lightning. Then the one it hit has to go. */
function smite(id) {
  const P = net.peers.get(id), p = id === net.me ? me.head.p : players.get(id)?.ready && players.get(id).cur.head.p; if (doomed.has(id)) return; if (!p) { if (P) net.expel([P.pid]); return; }
  doomed.add(id); sim.onfx({ k: 'smite', who: id, p: p.toArray(), s: Math.floor(Math.random() * 1e6) }); setTimeout(() => { doomed.delete(id); if (P && net.peers.get(id) === P) net.expel([P.pid]); }, (CHARGE + GONE) * 1000);
}
/** Somebody in your room gets smitten. */
function struck(f) {
  if (f.who === net.me) return; say(`${net.everyone().find(o => o.id === f.who)?.name || 'MONKE'} WAS SMITTEN`, 5); if (!near(f.p[1])) { setTimeout(() => sound.play('thunder', null, .2), CHARGE * 1000); return; }
  let p = V(...f.p); storm.call(() => { const o = players.get(f.who); if (o?.ready) p = o.cur.head.p.clone(); return p; }, { seed: f.s, done: () => char(f.who) });
}
/** You get smitten: it comes down in front of you, and then your game stands still until the ban is over or lifted. */
function callDown() {
  const spot = () => { // where there is the most room in front of you
    const h = me.head.p, yaw = yawOf(me.head.q), way = a => V(-Math.sin(yaw + a), 0, -Math.cos(yaw + a)); let to = 0, far = 0; for (const a of [0, .3, -.3, .6, -.6]) { const d = Math.min(...[-.17, 0, .17].map(b => phys.look(h, way(a + b), 3.2)?.d ?? 3.2)); if (d > far + .3) { far = d; to = a; } if (far > 2.8) break; }
    const p = h.clone().addScaledVector(way(to), Math.max(.9, Math.min(2.5, far - .4))), y = floorAt(p.x, p.z, p.y); return p.setY(Math.abs(p.y - y) < 3.4 ? y : p.y - 1.5);
  };
  ice = { t: 0, still: false, owed: false }; storm.call(spot, { own: true, seed: Math.floor(Math.random() * 1e6), hands: me.hands, done: () => { loco.upright(local.head.p.clone().applyAxisAngle(UP, input.vr ? input.turn : 0)); char(net.me); } }); if (net.role === 'host') smite(net.me); else net.send({ t: 'smitten' });
}
/** Nothing moves any more. Only a headset still follows your head, because a picture that sticks to your face makes people sick. */
function standStill(dt, xr, wait) {
  if (!ice.still) { ice.still = true; menu.mesh.visible = op.mesh.visible = cm.mesh.visible = banner.mesh.visible = talk.mesh.visible = arena.hud.visible = false; film.hide(); input.keys.clear(); if (hint) hint.visible = false; if (document.pointerLockElement) document.exitPointerLock(); $('paused').hidden = $('dot').hidden = true; }
  const at = input.vr && xr?.getViewerPose(renderer.xr.getReferenceSpace())?.transform; if (at) { local.head.p.copy(at.position); local.head.q.copy(at.orientation); } const eye = { p: local.head.p.clone().applyQuaternion(rig.quaternion).add(rig.position), q: rig.quaternion.clone().multiply(local.head.q) };
  storm.hold(dt, eye, { until: acct.smite, ban: acct.until, vr: input.vr, pc: watch.pc }); voice.tick(dt, true); radio.tick(true); if (film.rec) { if (ice.t > CHARGE + GONE + 1) film.stop(); else film.tick(dt, wait, yawOf(eye.q)); }
  if (net.role !== 'solo' && ice.t > CHARGE + (net.role === 'host' ? GONE : 8)) { net.leave(); net.say(acct.stop, true); } // the others have seen it
  if (ice.t > CHARGE + 6 && sound.c?.state === 'running') sound.c.suspend(); renderer.render(scene, camera); watch.tick(dt, eye);
}
function thaw() {
  const was = ice; ice = null; storm.thaw(); if (net.role !== 'solo' && (was.still || acct.smite)) net.leave(); else if (was.owed) over(); for (const id of [...players.keys()]) if (!net.everyone().some(o => o.id === id)) dropPlayer(id);
  char(net.me, false); for (const h of loco.hands) { h.last = null; h.touching = false; } loco.lastHead = null; acc = 0; mySmooth.goal = null; hands.jumped(myHands); sound.c?.resume(); $('dot').hidden = false; if (!input.playing) return;
  net.say(''); say('THE LIGHTNING IS OVER. PLAY ON!', 6); sound.play('heal'); if (!input.vr) $('paused').hidden = document.pointerLockElement === canvas;
}
for (const e of ['keydown', 'mousedown', 'mouseup', 'mousemove', 'wheel']) addEventListener(e, x => { if (ice?.still && input.playing) x.stopImmediatePropagation(); }, true);

// ---------------------------------------------------------------- the door, buttons and platforms
const knob = () => forest.hinge.userData.knob.getWorldPosition(V());
const lookAtPoint = (p, r) => { const d = p.clone().sub(me.head.p), l = d.length(); return l < 2.4 && V(0, 0, -1).applyQuaternion(me.head.q).multiplyScalar(l).add(me.head.p).distanceTo(p) < r; };
const nearDoor = () => { const u = forest.hinge.userData; return lookAtPoint(forest.hinge.localToWorld(V(u.width / 2, u.height / 2, 0)), .5); };
const nearButton = () => (arena.area === 'caves' ? arena.caves.aimed(lookAtPoint) : arena.area !== 'forest' ? (b => b && (() => { b.down = 1; b.fire(); }))(arena.buttons().find(b => lookAtPoint(b.p, .3))) : lookAtPoint(forest.spawnBtn.p, .17) ? () => { forest.spawnBtn.down = 1; wantSpawn(); } : lookAtPoint(forest.clearBtn.p, .1) ? () => { forest.clearBtn.down = 1; wantClear(); } : null);
const locked = () => { sound.play('deny', forest.hinge.position); say('MODERATORS ONLY. USE THE HAND SCANNER', 3); };
function useDoor(dt) {
  const H = forest.hinge, u = H.userData; let open = u.open;
  // only the hand scanner opens it. Grip the open door to shut it, which locks it again.
  const able = input.vr && !limp(net.me); { const i = pad.tick(dt, able ? me.hands.map(h => h.p) : null); if (i >= 0 && able) buzz(i, .25, 30); }
  let grab = -1, touch = false; door.wait = Math.max(0, (door.wait || 0) - dt);
  if (able) me.hands.forEach((h, i) => {
    const real = local.hands[i].p.clone().applyAxisAngle(UP, input.turn).add(loco.offset), near = Math.min(...[h.p, real].map(p => { const q = H.worldToLocal(p.clone()); return Math.hypot(q.x - Math.max(0, Math.min(u.width, q.x)), q.y - Math.max(0, Math.min(u.height, q.y)), q.z); })); // distance to the door panel
    if (near < .12) touch = true; const g = input.grip[i]; if (g && !door.was[i] && (near < .28 || h.p.distanceTo(knob()) < .35)) grab = i; if (!g || near < .28) door.was[i] = g;
  });
  if (door.held >= 0 && !input.grip[door.held]) door.held = -1;
  if (!door.wait && open > .9 && grab >= 0) { door.held = grab; door.goal = 0; door.wait = .9; buzz(grab, .6, 80); }
  else if (!door.wait && !(door.goal > .5) && (grab >= 0 || touch)) { locked(); door.wait = 2.5; buzz(Math.max(0, grab), .4, 60); }
  if (door.goal !== null) open += (door.goal - open) * Math.min(1, dt * 3.2);
  if (Math.abs(open - u.open) > .0008) { u.open = open; forest.placeDoor(); if (Math.abs(open - door.shown) > .12) { door.shown = open; sound.play('creak', H.position); } }
  if (open > .8 && door.goal > .5 && !state.unlocked && acct.mod) { state.unlocked = true; sound.play('unlock'); say(`COOLSKI MENU UNLOCKED! PRESS ${pads.name('menu', input.vr)}`, 8); buzz(0, 1, 300); }
}
function pressButtons(dt) { const able = input.vr && !limp(net.me); for (const [b, f] of arena.area === 'forest' ? [[forest.spawnBtn, wantSpawn], [forest.clearBtn, wantClear]] : arena.buttons().map(b => [b, b.fire])) { b.down = Math.max(0, b.down - dt * 3); const on = able && me.hands.some((h, i) => { const d = h.p.clone().sub(b.p), hit = Math.hypot(d.x, d.z) < b.r + .05 && d.y > -.08 && d.y < .075; if (hit && !b.was) buzz(i, .8, 60); return hit; }); if (on && !b.was) { b.down = 1; sound.play('click', b.p); f(); } b.was = on; b.top.position.y = .065 - .04 * Math.min(1, b.down * 2); } }
const plats = [null, null];
function platforms() { for (const i of [0, 1]) { const want = state.platforms && !loco.fly && !loco.off[i] && input.squeeze[i] && !input.holding[i] && door.held !== i; if (want && !plats[i] && !plats.wait?.[i]) { const p = me.hands[i].p.clone().add(V(0, -.075, 0)); plats[i] = phys.addBox(p, [.17, .015, .17]); const m = myAvatar.plat[i]; m.position.copy(p); m.visible = true; sound.play('click', p, .5); } if (!want && plats[i]) { phys.remove(plats[i]); plats[i] = null; myAvatar.plat[i].visible = false; } } }

// ---------------------------------------------------------------- without a head
const EYES = V(0, .48, .10), BACK = V(0, .60, .06), own = { moved: false, lost: 0, t: 0, hint: null, next: 0 }; // where the eyes are on a whole body, and where they drift to: far enough from the neck to see yourself lying there
/** Your own torso, wherever it lies. */
const torso = () => { const v = views.get(SELF + net.me), P = v?.parts.get(0), B = v?.model.body(0); return P && B ? { p: P.g.position, q: P.g.quaternion, eye: EYES.clone().lerp(BACK, Math.min(1, own.t)).sub(V(...B.center)) } : { p: me.head.p, q: me.head.q, eye: V() }; };
/** Says what to do, again and again for as long as it takes, and shows that something happened to you. */
function goLimp(on) {
  if (on) { own.t = 0; arena.veil.material.color.set(0x7a0008); arena.veil.material.opacity = .7; for (const i of [0, 1]) buzz(i, 1, 300); input.scan = false; }
  if (arena.home === null) { say(`YOU LOST YOUR HEAD! PRESS ${pads.name('heal', input.vr)} TO HEAL`, 5); own.hint = hint; own.next = 6; }
}
/** Whoever runs the room looks after the limp bodies: when their player is put somewhere else, they have to come along. */
function tend(a, av, dt) {
  const mine = a.owner === net.me, P = mine ? own : players.get(a.owner), at = mine ? me : P.cur, T = a.rb.get(0), far = at.head.p.distanceTo(T.translation()); P.lost = far > 4 + V().copy(T.linvel()).length() * .4 /* falling fast, their view comes after it */ ? (P.lost || 0) + dt : 0;
  if ((P.moved && far > 1) || P.lost > .5) { if (!mine) av.pose(at.head, at.hands, {}, 1); sim.lay(a, B => av.place(B.part, B.center)); P.lost = 0; } P.moved = false;
}

// ---------------------------------------------------------------- frame
let last = 0, acc = 0, sendPose = 0, sendBodies = 0, full = 0, blades = false, jumps = 0, jumpSent = true;
const TIP = V(0, .02, -.112); // where the index finger ends, seen from the controller
/** What your hands hold, as numbers: see HELD. */
const armful = () => pockets.told.map((n, i) => (miniIn(i) ? HELD.mini : hammerIn(i) ? HELD.hammer : n));
const flags = () => ({ follow: !!myAvatar.mini?.following, fistL: input.feel[0].squeeze > .5, fistR: input.feel[1].squeeze > .5, pointL: !!input.feel[0].point, pointR: !!input.feel[1].point, thumbL: !!input.feel[0].thumb, thumbR: !!input.feel[1].thumb, gripL: input.grip[0] && arena.caves.held(0) < 0 && !grips.on[0], gripR: input.grip[1] && arena.caves.held(1) < 0 && !grips.on[1], cart: arena.caves.seat, blades: state.blades, spear: state.spear, hurt: state.hurt, bar: state.bar, cam: film.hand, flip: film.flip, rec: !!film.rec, tilt: loco.tilt, power: state.superPunch, smash: state.headSmash, take: state.takePlayers, light: state.effortless, slam: state.slam, gunL: !!gunIn(0), gunR: !!gunIn(1), trigL: input.trig[0], trigR: input.trig[1], platL: !!plats[0], platR: !!plats[1], pack: pick.stowed, held: armful().map((n, i) => scoot.held(i) || grips.held(i) || n) });
let drawn = 0;
// mouse and keyboard: hold 1 to point, 2 for thumbs up, 3 for a fist
function deskFeel() { const k = input.keys, g = k.has('Digit1') ? { squeeze: 1, point: true, thumb: true } : k.has('Digit2') ? { squeeze: 1, trigger: 1 } : k.has('Digit3') ? { squeeze: 1, trigger: 1, thumb: true } : null; desk.forEach((d, i) => { input.feel[i] = g || (input.squeeze[i] || d.punch > 0 ? { squeeze: 1, trigger: 1, thumb: true } : {}); }); if (film.hand >= 0) holdCam(film.hand); holdGuns(); busy(); }
// high fives: two hands that meet with some speed clap, your own two or a friend's
const claps = { wait: 0, near: new Map() };
function clap(dt) {
  claps.wait -= dt; if (!input.playing || input.away) return; const all = [[-1, me.hands[1], loco.off[1]]]; for (const p of players.values()) if (p.ready) { const gone = broken(p.id).gone; p.cur.hands.forEach((h, i) => all.push([p.id * 2 + i, h, gone[i]])); }
  me.hands.forEach((h, i) => { if (!loco.off[i]) for (const [id, o, gone] of all) { if (gone || o === h) continue; const key = id * 2 + i, d = h.p.distanceTo(o.p), was = claps.near.get(key) ?? d; claps.near.set(key, d); if (d < .13 && (was - d) / Math.max(dt, .005) > .7 && claps.wait < 0) { claps.wait = .3; sound.play('slap', h.p.clone().lerp(o.p, .5), 1); buzz(i, .9, 60); if (id < 0) buzz(1, .9, 60); } } });
}
/** The ban hammer in hand i, for what it does to apes: the middle of its head as seen from the hand. */
const tool = (f, i) => (kindOf(f.held?.[i] || 0) === HELD.hammer ? headAt(i) : null);
function frame(now, xr, spare) {
  if (!spare) drawn = performance.now();
  const dt = Math.min(.1, Math.max(.001, (now - last) / 1000)); last = now; forest.time.value += dt; input.vr = renderer.xr.isPresenting;
  const wait = input.vr && renderer.xr.getSession()?.visibilityState !== 'visible'; if (!input.vr) input.away = false;
  if (boo.on) { haunted(xr); return; }
  { const hit = acct.smite > 0 && input.playing; if (hit && !ice && !wait) callDown(); else if (!hit && ice) thaw(); if (ice && (ice.t += dt) > CHARGE + HOLD) { standStill(dt, xr, wait); return; } }
  // the Quest menu is open: friends play on, but alone everything stands still
  if (wait !== !!input.wait) { input.wait = wait; if (!wait) { for (const h of loco.hands) { h.last = null; h.touching = false; } loco.lastHead = null; } hush(); }
  if (wait && net.role === 'solo') { myAvatar.root.visible = false; const own = views.get(SELF + net.me); if (own) own.root.visible = false; film.tick(dt, true); renderer.render(scene, camera); watch.tick(dt, me.head); return; }
  loco.handsSolid = input.vr; const fast = arena.hunting; loco.maxJump = state.speed ? 11.5 : fast ? 7.6 : 6.5; loco.jumpMul = state.speed ? 1.5 : fast ? 1.26 : 1.12; loco.armLength = state.longArms ? 2.3 : 1.15;
  const mine = broken(net.me), down = input.playing && limp(net.me); loco.off = mine.gone;
  const mini = myAvatar.mini;
  if (mini && mini.hand >= 0 && (!canCarryMini() || !miniFree(mini.hand))) mini.move();
  arena.caves.roll(dt); if (arena.caves.seat >= 0 && arena.caves.rolling) loco.maxJump = 2.5; // you don't leap out of a moving cart
  let ok = true; if (input.vr) ok = xr && readXR(xr, dt); else if (input.playing) { if (!arena.karts.track) readDesk(dt); } else { local.head.q.setFromEuler(new T.Euler(-.02, Math.sin(now * .00012) * .5 + .25, 0, 'YXZ')); input.grip = [false, false]; }
  const C = input.playing && !down && carry.of(net.me); let ride = C?.ok ? carry.spot(C, dt) : null; const stuck = solid(dt, down); if (stuck) ride = stuck; if (!ride) loco.unhand();
  if (ok && arena.karts.track && !down && !ride) {
    grips.clear(); arena.karts.drive(dt, rig, camera);
  } else if (ok) {
    { const y = input.vr ? input.turn : 0, h = local.head.p.clone().applyAxisAngle(UP, y); if (down) { if (!loco.limp) { loco.upright(h); goLimp(true); } } else if (ride) { if (!loco.held) loco.upright(h); } else loco.flip(dt, ...(input.playing ? input.roll : [0, 0]), h, y + yawOf(local.head.q)); }
    const tq = new T.Quaternion().setFromAxisAngle(UP, input.vr ? input.turn : 0).premultiply(loco.tilt), hp = local.head.p.clone().applyQuaternion(tq), hs = local.hands.map(h => { const p = h.p.clone().applyQuaternion(tq); return state.longArms && input.vr ? p.sub(hp).multiplyScalar(1.75).add(hp) : p; });
    // two half steps when the frame is long keeps hands from skipping through thin branches
    if (down || ride || !input.playing) grips.clear(); loco.tow = down || ride ? null : scoot.pull(); loco.full = scoot.on;
    if (down) { own.t += dt; if (loco.lie(dt, hp, hs, torso())) own.moved = true; if (!hint && (own.next -= dt) < 0) goLimp(false); } else { if (loco.limp) { loco.rise(hp); if (hint && hint === own.hint) hint.userData.t = 0; } if (ride && !loco.ride(dt, hp, hs, ride)) { ride = null; if (stuck) cold = null; else if (net.role === 'client') carry.forget(net.me); else carry.drop(net.me); } if (!ride) { const on = flying(); if (on && !loco.fly) say(input.vr ? `FLYING. ${pads.name('left')}: WHERE YOU LOOK. TRIGGER: UP. GRIP: DOWN` : 'FLYING. WASD: WHERE YOU LOOK. SPACE AND Z: UP AND DOWN', 5); loco.soar(on, ...input.fly, new T.Quaternion().copy(tq).multiply(local.head.q), state.speed || (!input.vr && input.keys.has('ShiftLeft')), hp.clone().add(loco.offset), TOP[arena.area]); loco.swim(arena.caves.sea(hp.clone().add(loco.offset)), input.fly[0], input.fly[1], input.vr ? 0 : input.fly[2], tq.clone().multiply(local.head.q), state.speed || (!input.vr && input.keys.has('ShiftLeft')), input.vr ? local.hands.map((h, i) => V(i ? -1 : 1, 0, 0).applyQuaternion(h.q).applyQuaternion(tq)) : null); holdChains(dt, hp, hs, tq); if (!input.vr) arena.caves.mines.boulder.press(dt, ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space'].some(k => input.keys.has(k)) || desk.some(d => d.want || d.punch > 0), hp, hs, tq, local.hands); loco.update(dt, hp, hs); } } if (!arena.caves.cross(hp.clone().add(loco.offset)) && arena.area === 'forest' && loco.offset.y + hp.y < -12) loco.teleport(forest.spawnPoint, hp);
    for (const e of loco.events) if (e.speed > 1.2) { sound.play('slap', e.p, Math.min(1, e.speed * .16)); buzz(e.hand, Math.min(.6, e.speed * .1), 30); }
    rig.position.copy(loco.offset); rig.quaternion.copy(tq); if (!input.vr) { camera.position.copy(local.head.p); camera.quaternion.copy(local.head.q); } rig.updateMatrixWorld(true);
    me.head.p.copy(hp).add(loco.offset); me.head.q.copy(tq).multiply(local.head.q); me.hands.forEach((h, i) => { h.p.copy(loco.hands[i].pos); h.q.copy(tq).multiply(local.hands[i].q); }); keepStill(); scoot.ride(dt);
  }
  input.grip.forEach((g, i) => { if (!g) input.holding[i] = false; });
  if ((state.blades || state.spear) !== blades) { blades = state.blades || state.spear; if (blades) sound.play('blades', me.hands[1].p); }
  arena.caves.swing(dt, grips.holds()); arena.tick(dt); arena.hud.visible = !!arena.hud.was && !menu.mesh.visible; if (arena.area === 'school') arena.ahead(5); else if (menu.mesh.visible && !arena.playing) arena.ahead(); if (arena.area === 'forest') { forest.tick(me.head.p); useDoor(dt); shop.tick(dt, me.head.p); } pressButtons(dt); platforms();
  myAvatar.root.visible = input.playing && !input.away; myAvatar.pose(stand().head, me.hands, { blades: state.blades, spear: state.spear, cam: menu.mesh.visible || op.mesh.visible || cm.mesh.visible || talk.mesh.visible ? -1 : film.hand, flip: film.flip, rec: !!film.rec, tilt: loco.tilt, gun: [gunIn(0), gunIn(1)], full: [0, 1].map(i => hammerIn(i) || miniIn(i)), ...mine }, dt); drawHeld(myAvatar, armful(), me.hands, dt, { asset, gone: mine.gone, dark: arena.area === 'blackout', seen: goesOff(me) }); pick.wear(myAvatar, pick.stowed); if (!input.vr && !arena.karts.track) deskFeel(); myAvatar.curl = myAvatar.curl.map((c, i) => ease(c, miniIn(i) ? mini.curl() : gesture({ ...input.feel[i], flat: loco.hands[i].touching }), dt)); clap(dt);
  // menus ride on the left hand in VR
  if (op.twin && !menu.mesh.visible) { op.mesh.visible = false; op.twin = false; } if (cm.twin && !menu.mesh.visible && !op.mesh.visible) cm.mesh.visible = cm.twin = false;
  if (input.vr) { for (const { mesh } of [menu, op, cm, talk]) if (mesh.visible) { mesh.position.copy(reach()[0].p).add(V(0, .27, 0)); mesh.lookAt(me.head.p); } beside(); }
  tripods.tick(dt, id => (players.get(id)?.ready ? players.get(id).cur.head : null), p => areaAt(p.y) === arena.area); voice.tick(dt, wait || !!input.away || unseen() || !input.playing); radio.tick(wait || !!input.away || unseen() || !input.playing); if (talk.mesh.visible && (talk.next = (talk.next || 0) - dt) < 0) { talk.next = .25; const s = voice.others().map(o => voice.talking(o.id)).join(); if (s !== talk.said) { talk.said = s; talk.refresh(); } }
  const tips = reach().map(h => TIP.clone().applyQuaternion(h.q).add(h.p)); if (input.away) { /* no buttons while the Quest menu is open */ } else if (input.vr) for (const [p, t] of [...[menu, op, cm, film.panel, talk].map(p => [p, [null, tips[1]]]), ...panels().filter(p => p !== menu && p !== op && p !== film.panel && p !== talk).map(p => [p, tips])]) { const i = p.poke(t, dt); if (i >= 0) { sound.play('click', null, .8); buzz(i, .5, 30); } }
  else { for (const p of panels()) p.wait = Math.max(0, p.wait - dt); const h = input.playing && aimPanel(); for (const p of panels()) { const id = h && h[0] === p ? h[1]?.id ?? null : null; if (p.hot !== id) { p.hot = id; p.refresh(); } } }
  banner.tick(dt, me.head, inView, input.vr ? null : camera, input.playing && !input.away);
  if (hint) { hint.userData.t -= dt; hint.position.copy(me.head.p).add(inView(V(0, film.hand >= 0 ? .26 : .12, -.9))); if (hint.userData.t < 0) unsay(); }

  // simulate
  if (loco.jumps !== jumps) { jumps = loco.jumps; jumpSent = false; mySmooth.goal = null; hands.jumped(myHands); smack.was = null; chilly.was = [null, null]; clutch.was = [null, null]; /* turning around in one go does not swing the hammer through anybody */ }
  mySmooth.aim({ head: { p: stand().head.p.clone(), q: stand().head.q.clone() }, hands: me.hands.map(h => ({ p: h.p.clone(), q: h.q.clone() })) }, dt);
  acc = Math.min(acc + dt, STEP * 5); const hosting = net.role !== 'client';
  if (hosting) for (const a of sim.selves.values()) { const v = avatarOf(a.owner); if (!v || v.yaw === null) continue; if (a.model.ops.length) { const q = a.rb.get(0).translation(); arena.footing(areaAt(q.y), q.y, q); } if (a.limp) tend(a, v, dt); else { (a.owner === net.me ? own : players.get(a.owner)).moved = false; sim.drive(a, B => v.place(B.part, B.center)); } }
  while (acc >= STEP) {
    acc -= STEP; for (const p of players.values()) p.cur.step(STEP); inHand(STEP);
    arena.caves.push(acc, STEP); if (hosting) { mySmooth.step(STEP); const beast = monsterNow(), inp = (id, s, f, mod) => ({ take: id === beast ? CARRY.claw : mod && (f.take || f.slam) ? CARRY.reach : 0, light: id === beast || (!!mod && (!!f.light || !!f.slam)), slam: !!mod && !!f.slam, mod: !!mod, hurt: f.hurt, power: f.power, smash: f.smash, head: s.head.p, hands: s.hands.map((h, i) => ({ p: h.p, q: h.q, grip: i ? f.gripR : f.gripL, blade: f.blades && !f[i ? 'gunR' : 'gunL'] && !tool(f, i) && kindOf(f.held?.[i]) !== HELD.mini, spear: f.spear && !f[i ? 'gunR' : 'gunL'] && !tool(f, i) && kindOf(f.held?.[i]) !== HELD.mini, tool: tool(f, i), trig: i ? f.trigR : f.trigL })) }); if (input.playing) hands.update(myHands, inp(net.me, mySmooth, (f => ({ ...f, gripL: f.gripL && door.held !== 0, gripR: f.gripR && door.held !== 1 }))(flags()), state.unlocked), STEP); for (const p of players.values()) if (p.ready) hands.update(p.hs, inp(p.id, p.cur, p.flags, net.peers.get(p.id)?.mod), STEP); sim.step(STEP); hands.slam.step(STEP); arena.simulate(STEP); } else phys.step(STEP);
  }
  if (hosting) slipped(dt); inHand(0); clips.tick(); if (menu.mesh.visible && (menu.next = (menu.next || 0) - dt) < 0) { menu.next = .25; if (menu.stale() || clips.now(net.me)) menu.refresh(); } // where everybody is, how far a sound is
  if (asked.length) bringApes(); const shade = [];
  glue.undo(); if (hosting) { for (const h of hands.list) tellHold(h); for (const a of sim.all()) { const v = views.get(a.model.id); for (const [b, rb] of a.rb) { const P = v?.parts.get(b); if (!P || rb.isKinematic()) continue; P.g.position.copy(rb.translation()); P.g.quaternion.copy(rb.rotation()); } }
    myHands.forEach((h, i) => { if (h.hold && h.stress > .35) buzz(i, h.stress * .5, 20); }); }
  else { const k = 1 - Math.exp(-dt * 20); for (const [id, v] of views) { const on = id >= SELF && carried(v.model); for (const [b, P] of v.parts) if (!P.fresh && !(on && on.has(b))) { const j = P.g.position.distanceToSquared(P.tp) > 9 ? 1 : k; /* it was put somewhere else */ P.g.position.lerp(P.tp, j); P.g.quaternion.slerp(P.tq, j); } } }
  const below = (p, r) => { const y = arena.under(p); if (y !== null) shade.push([p, y, r]); }; for (const [id, v] of views) if (id < SELF) { const P = v.parts.get(0); v.root.visible = !!P && (hosting || !P.fresh) && near(P.g.position.y); if (v.root.visible) below(P.g.position, .75); } // apes in other maps are not drawn
  below(me.head.p, .6);
  for (const p of players.values()) if (p.ready) { p.avatar.pose(p.cur.head, p.cur.hands, { ...p.flags, gun: [p.flags.gunL, p.flags.gunR], full: p.flags.held.map(n => kindOf(n) === HELD.hammer || kindOf(n) === HELD.mini), ...broken(p.id) }, dt); drawHeld(p.avatar, p.flags.held, p.cur.hands, dt, { asset, gone: broken(p.id).gone, dark: arena.area === 'blackout', seen: goesOff(p.cur) }); pick.wear(p.avatar, p.flags.pack); p.avatar.curl = p.avatar.curl.map((c, i) => ease(c, p.avatar.mini?.hand === i ? p.avatar.mini.curl() : gesture({ squeeze: +(i ? p.flags.fistR : p.flags.fistL), trigger: +(i ? p.flags.trigR : p.flags.trigL), point: i ? p.flags.pointR : p.flags.pointL, thumb: i ? p.flags.thumbR : p.flags.thumbL }), dt)); const here = near(p.cur.head.p.y); p.avatar.root.visible = here; if (p.avatar.tag) { p.avatar.tag.visible = arena.area !== 'blackout'; p.avatar.tag.material.color.set(voice.talking(p.id) || radio.talking(p.id) ? 0x8dff5a : 0xffffff); } if (here) below(p.cur.head.p, .7); [p.flags.platL, p.flags.platR].forEach((on, i) => { const m = p.avatar.plat[i]; if (on && !m.visible) m.position.copy(p.cur.hands[i].p).add(V(0, -.075, 0)); m.visible = !!on; }); }
  // whoever is the monster wears its body instead of their own
  const beast = monsterNow();
  for (const [id, v] of views) { const av = id >= SELF && avatarOf(id - SELF); if (av && av.fit(beast === id - SELF ? 0 : v.model.shape)) dress(av, av.mask, asset); } // the monster's suit was made for the ape's arms
  const hunter = beast >= 0 && arena.area === 'monster' ? avatarOf(beast) : null;
  arena.suit.wear(hunter?.root.visible ? hunter : null, beast === net.me, beast >= 0 ? broken(beast).gone : []);
  if (arena.suit.mesh.visible) setMood(arena.suit.view, dt, voice.speech(beast));
  const hatted = id => { const m = model(SELF + id); return !m || !headless(m); };
  const plain = id => beast !== id && shapeOf(id) !== FLESHY; // horns and hats do not go together
  const sleeves = id => { const m = model(SELF + id), on = m?.connected(0); return m ? [on.has(4), on.has(5)] : [true, true]; };
  const clothe = (av, id) => showOutfit(av, dt, { on: beast !== id && !ghost(id), plain: plain(id), head: hatted(id), chest: chest(id), arms: sleeves(id), dark: arena.area === 'blackout', greet: p => passer(p, id), pet: miniContext(av, id) }); clothe(myAvatar, net.me); if (arena.karts.chase && plain(net.me) && hatted(net.me)) for (const o of myAvatar.outfit || []) if (o.userData.mine && !o.userData.under) o.visible = true; for (const p of players.values()) clothe(p.avatar, p.id);
  const bar = (av, id, on) => blindfold(av, !!on && beast !== id && !ghost(id) && hatted(id) && arena.area !== 'blackout', asset); bar(myAvatar, net.me, state.bar); for (const p of players.values()) bar(p.avatar, p.id, p.flags.bar);
  const badge = (av, id) => pin(av, av.rank && beast !== id && !ghost(id) && arena.area !== 'blackout' && chest(id) ? av.rank : 0, asset); badge(myAvatar, net.me); for (const p of players.values()) badge(p.avatar, p.id);
  // attached body parts sit exactly on their player
  for (const [id, v] of views) {
    if (id < SELF) continue;
    v.advanceGrowth(dt);
    const mine = id === SELF + net.me, av = avatarOf(id - SELF), on = carried(v.model), suit = beast === id - SELF /* only what was blown off it shows */; v.root.visible = !!av?.root.visible; if (!av) continue;
    if (v.root.visible && !suit && (v.stain || fx.puddles.list.length)) {
      const tracked = mine ? me.hands : players.get(id - SELF)?.cur.hands;
      tracked?.forEach((pose, hand) => {
        if (on.has(6 + hand) && near(pose.p.y)) fx.prints.touch(v, hand, pose, phys.palm, fx.puddles);
      });
    }
    for (const [b, P] of v.parts) { const t = on.has(b), B = v.model.body(b); if (t) { const o = av.place(B.part, B.center); P.g.position.copy(o.p); P.g.quaternion.copy(o.q); P.g.scale.setScalar(o.s); P.tp.copy(o.p); P.tq.copy(o.q); P.fresh = false; /* it stays there until the host says how it falls */ if (B.part[0] === 'H' && B.part !== 'Head') v.fingers(P, B, av.curl[B.part === 'HandL' ? 0 : 1]); } else P.g.scale.setScalar(1); P.g.visible = !(suit && t) && !(t && v.model.shape === HELLO) && !(mine && t && B.part === 'Head' && !arena.karts.chase) && !(P.fresh && !P.g.position.lengthSq()); }
    if (!on.size) for (const [b, part] of [[0, 'Body'], [4, 'ForearmL'], [5, 'ForearmR']]) { const P = v.parts.get(b), B = v.model.body(b), g = av.parts[part]; if (P && B) { g.quaternion.copy(P.g.quaternion); g.position.copy(g.userData.pivot).sub(V(...B.center)).applyQuaternion(P.g.quaternion).add(P.g.position); g.scale.setScalar(1); } } // a cape stays on the back, and a rose on the arm
  }
  shine();
  glue.draw(dt, views, (id, i) => (id === net.me ? (input.grip[i] && !input.away ? me.hands[i] : null) : players.get(id)?.ready ? players.get(id).cur.hands[i] : null), hosting ? GLUE.near : GLUE.far);
  { const L = []; if (ghost(net.me) && input.playing && !input.away) L.push({ id: net.me, head: stand().head, hands: me.hands }); for (const p of players.values()) if (p.ready && ghost(p.id) && near(p.cur.head.p.y)) L.push({ id: p.id, head: p.cur.head, hands: p.cur.hands }); hellos.tick(dt, L); tune.tick(L.map(o => ({ id: o.id, p: o.id === net.me ? null : o.head.p, vol: o.id === net.me ? .45 : clips.muted(o.id) ? 0 : 1 }))); }
  frost.tick(dt, views, id => id >= SELF && sim.ice(id - SELF));
  for (const v of views.values()) if (v.root.visible) for (const P of v.parts.values()) if (!P.wedge) P.spine?.update(dt, P.g, floorAt);
  for (const [id, v] of views) if (v.root.visible && (!v.model.shape || v.model.shape === FLESHY || v.model.shape === ROBOT)) {
    if (id < SELF) setMood(v, dt, 0, fx.weep.get(id)?.mood ?? fx.frozen.get(id));
    else setMood(v, dt, voice.speech(id - SELF));
  }
  for (const v of views.values()) if (v.root.visible) updateVitals(v, dt, goreClock.value);
  forest.shade(shade); bleedOn(dt); fx.update(dt, bodyAt); shots.update(dt); swing(dt); chillTouch(); hug(); pull.draw(dt, near); stamp.tick(dt, me.head); storm.tick(dt, me.head); stretchFlesh(dt); sound.listen(me.head.p, V(0, 0, -1).applyQuaternion(me.head.q), V(0, 1, 0).applyQuaternion(me.head.q));

  // talk
  sendPose -= dt; sendBodies -= dt; full -= dt; const seen = arena.caves.outgoing(stand());
  if (net.role === 'client' && sendPose <= 0) { sendPose = 1 / 30; net.send({ t: 'pose', d: packPose(seen.head, seen.hands, { ...flags(), jump: !jumpSent }) }); jumpSent = true; }
  if (net.role === 'host' && net.peers.size) {
    if (sendPose <= 0) { sendPose = net.peers.size > 6 ? 1 / 18 : 1 / 30; const l = [[0, packPose(seen.head, seen.hands, flags())]]; for (const P of net.peers.values()) if (P.pose) l.push([P.id, P.pose]); net.cast({ t: 'p', d: packPoses(l) }, true); }
    if (sendBodies <= 0) { sendBodies = 1 / 20; const all = full <= 0; if (all) full = 1; const L = []; for (const a of sim.all()) for (const [b, rb] of a.rb) if (!rb.isKinematic() && (all || !rb.isSleeping())) L.push({ a: a.model.id, b, p: rb.translation(), q: rb.rotation() }); if (L.length) net.cast({ t: 'b', d: packBodies(L) }, !all); }
  }
  forest.shadeMesh.visible = arena.area !== 'blackout';
  if (!spare && !input.vr && !document.hidden && !film.rec && (!params.has('debug') || params.has('pace'))) pace.tick(dt);
  if (!spare) film.tick(dt, wait, yawOf(me.head.q));
  if (!spare && arena.area === 'forest' && input.playing) shop.reflect(dt, me.head, renderer, scene, film.g.dress);
  renderer.render(scene, camera); if (!spare) watch.tick(dt, me.head); if (!rest.done && patience.calm && (patience.on || !isPC)) rest.done = warm(rest, rest.skip || NONE); // what you have not looked at yet. Windows can need a second for each, so a PC only does this when it can on the side
}
let shown = 0; renderer.setAnimationLoop((now, xr) => { if (power.now.half && !input.vr && now - shown < 28) return; shown = now; frame(now, xr); curtain.draw?.(now); /* in the Store app, until everything is there */ drawn = performance.now(); });
// Browsers stop drawing a hidden tab or a headset that was taken off. Friends still need the apes to move,
// so a small worker (its timer is not slowed down) keeps the game going meanwhile.
let rested = 0;
try {
  const w = new Worker(URL.createObjectURL(new Blob(['setInterval(() => postMessage(0), 33)'], { type: 'text/javascript' })));
  w.onmessage = () => { net.beat(); const now = performance.now(); if (net.role !== 'solo' && now - drawn > 150 && now - rested > 25) { frame(Math.max(now, last + 1), null, true); rested = performance.now(); } }; // the pause lets real frames in between
} catch { setInterval(() => net.beat(), 1000); }
addEventListener('pagehide', e => { if (!e.persisted) net.stop(); });

// ---------------------------------------------------------------- title screen
/** Nobody looks at this page. On a PC its window may well be covered while somebody plays in the headset. */
function unseen() { return document.hidden && !(input.vr && watch.pc); }
function hush() { const c = sound.c; if (!c) return; if (unseen() || input.wait && net.role === 'solo') c.suspend(); else c.resume(); }
document.addEventListener('visibilitychange', hush);
const begin = () => { input.playing = true; curtain.draw = null; $('title').hidden = true; sound.start(); setTimeout(() => clips.fetch(), 5000); };
$('desk').onclick = () => { begin(); lock(); }; $('paused').onclick = lock;
if (power.level) { const b = $('full'); b.hidden = false; b.onclick = () => { power.keep(0); location.reload(); }; }
$('slow').hidden = !(isPC && byHand(power.card));
const vr = $('vr');
const seekVR = async () => { const h = await findHeadset(navigator.xr); if (h.ok && !patience.calm) { vr.textContent = 'Getting ready…'; await patience.settle(); } vr.textContent = h.ok ? 'Enter VR' : 'Try VR again'; vr.disabled = false; $('note').textContent = h.ok ? '' : headsetHelp(navigator.userAgent, h.why); return h.ok; };
// The page stays awake meanwhile. A headset gets everything ready now, so that nothing is left for the middle of a game. On a computer one shader can take a second, so what is not in the first picture comes while you play, on the side
const many = () => (rest.done || isPC ? 0 : (rest.list?.length ?? 1) + (rest.wait?.length || 0)); await patience.settle(isPC ? 60000 : 25000, (n, of) => { $('load').textContent = `Getting the graphics ready… ${n} of ${of}. The first time takes longest.`; }, many);
const can = await seekVR(); navigator.xr?.addEventListener?.('devicechange', seekVR); // Quest Link may start after this page did
$('desk').disabled = false; $('load').hidden = true;
$('pcvr').hidden = !isPC;
const enter = async (from = openVR) => { const was = vr.textContent, late = watch.pc && setTimeout(() => { $('note').textContent = 'Put your headset on and wait. The first start can take a minute.'; }, 5000); vr.disabled = true; vr.textContent = 'Starting VR…'; try { const s = await from(); if (!s) return false; begin(); hush(); $('note').textContent = ''; if (watch.pc) { $('watching').hidden = false; setTimeout(() => { $('watching').hidden = true; }, 9000); } if (arena.area === 'forest') loco.teleport(forest.spawnPoint, HEAD); s.addEventListener('end', () => { film.stop(); film.hide(); input.playing = false; menu.mesh.visible = op.mesh.visible = cm.mesh.visible = talk.mesh.visible = false; $('title').hidden = false; $('paused').hidden = $('watching').hidden = true; size(); setTimeout(hush, 50); }); return true; } catch (e) { $('note').textContent = vrTrouble(e, navigator.userAgent); return false; } finally { clearTimeout(late); vr.disabled = false; vr.textContent = was; } };
addEventListener('keydown', e => { if (e.code === 'Escape' && input.vr) renderer.xr.getSession()?.end().catch(() => {}); }); // from the keyboard of the computer
/** Moves the picture to the graphics card of the headset, if that is another one, and gets everything ready there. The browser only allows VR for a few seconds after a click. Is it still in time? */
const onto = async () => { vr.disabled = true; vr.textContent = 'Getting ready…'; $('note').textContent = ''; await adapt(); if (!patience.calm) await patience.settle(); vr.disabled = false; vr.textContent = 'Enter VR'; if (navigator.userActivation?.isActive !== false) return true; $('note').textContent = 'Everything is ready now. Click Enter VR once more.'; return false; };
vr.onclick = async () => {
  if (watch.pc && vr.textContent === 'Enter VR') { if (await onto()) await enter(); return; }
  if (watch.pc) { vr.disabled = true; vr.textContent = 'Looking…'; await new Promise(r => setTimeout(r, 700)); } const ok = await seekVR(), help = $('note').textContent; if (ok && watch.pc && navigator.userActivation?.isActive === false) { $('note').textContent = 'There it is. Click Enter VR.'; return; }
  if (!ok && !(navigator.xr && onQuest(navigator.userAgent))) return; if (!await enter() && !ok) $('note').textContent += '. ' + help; // a Quest can do VR, so try even when its browser says no
};
if (params.has('debug')) window.rm = { cm, banner, radio, torches, hellos, tune, boo, scare, frost, chilly, get cold() { return cold; }, rest, patience, op, pull, smack, stamp, hammered, attire, grips, flags, pockets, glue, tripods, shots, shoot, gunIn, carry, clips, order, storm, get ice() { return ice; }, smite, voice, talk, desktop, toggleTalk, help, say, phys, uT: goreClock, film, TIP, get avatar() { return myAvatar; }, T, acct, reports, arena, wallet, shop, asset, fx, sound, flesh, sim, hands, loco, net, state, forest, me, menu, board, pad, views, mirror, players, input, desk, renderer, camera, scene, spawnFor, frame, door };
ready = true; if (acct.on) { net.say('CHECKING YOUR ACCOUNT…'); acct.start().then(() => { if (acct.state === 'ok' && net.message === 'CHECKING YOUR ACCOUNT…') net.say(acct.name ? `HELLO ${acct.name}` : inApp ? acct.why : '', !acct.name && inApp); else if (acct.stop) net.say(acct.stop, true); }); }
document.body.dataset.ready = '1';
addEventListener('hashchange', () => { if (/[#&]app=1/.test(location.hash)) location.reload(); }); // the app was opened again while the game was still there
if (inApp && can && !await enter(async () => renderer.xr.isPresenting ? early : null)) enter(); // the Store app goes straight into VR
navigator.serviceWorker?.register('sw.js').catch(() => {}); // says so when there is no internet
