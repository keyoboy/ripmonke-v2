// Thin wrapper over Rapier. Groups keep loose organs from fighting the body they came from.
import RAPIER from '../vendor/rapier.js';
import { Vector3 } from '../vendor/three.module.js';
export { RAPIER };
export const GROUP = { WORLD: 1, APE: 2, GIB: 4, SELF: 8 };
export const groups = (member, filter) => ((member << 16) | filter) >>> 0;
const ID = { x: 0, y: 0, z: 0, w: 1 };

export async function makeWorld() {
  await RAPIER.init();
  const world = new RAPIER.World({ x: 0, y: -9.8, z: 0 });
  world.timestep = 1 / 72;
  // After every step, and whenever a body goes, Rapier walks through everything solid there is, in case something soft made or lost a piece of it on its own.
  // Nothing here is soft, but there are thousands of solid things in all the maps. That walk was most of the work of a step and left 70 MB of rubbish a second, and every few seconds the browser stopped the game to clear it away.
  world.mapNewSoftBodies = world.colliders.unmapRemovedColliders = () => {};
  const solid = d => world.createCollider(d.setFriction(.9).setCollisionGroups(groups(GROUP.WORLD, 7)));
  const balls = new Map();
  const ball = r => { if (!balls.has(r)) balls.set(r, new RAPIER.Ball(r)); return balls.get(r); };
  const onlyWorld = groups(7, GROUP.WORLD);
  const wake = c => world.contactPairsWith(c, o => o.parent()?.wakeUp()); // whatever sleeps on something has to notice when that goes
  return {
    RAPIER, world, ball,
    addBox: (p, h, q = ID) => solid(RAPIER.ColliderDesc.cuboid(...h).setTranslation(p.x, p.y, p.z).setRotation(q)),
    addBall: (p, r) => solid(RAPIER.ColliderDesc.ball(r).setTranslation(p.x, p.y, p.z)),
    addCylinder: (p, hh, r, q = ID) => solid(RAPIER.ColliderDesc.cylinder(hh, r).setTranslation(p.x, p.y, p.z).setRotation(q)),
    addCapsule: (p, hh, r, q = ID) => solid(RAPIER.ColliderDesc.capsule(hh, r).setTranslation(p.x, p.y, p.z).setRotation(q)),
    addHull: pts => { const d = RAPIER.ColliderDesc.convexHull(pts); return d && solid(d); },
    addMesh: (pos, idx) => solid(RAPIER.ColliderDesc.trimesh(pos, idx)),
    /** Something that goes where it is told and pushes everything else along. hulls: lists of corners around its own middle. Move it with setNextKinematicTranslation and setNextKinematicRotation. */
    addMover: (p, q, hulls) => { const b = world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(p.x, p.y, p.z).setRotation(q)); for (const h of hulls) { const d = RAPIER.ColliderDesc.convexHull(h); if (d) world.createCollider(d.setFriction(.9).setCollisionGroups(groups(GROUP.WORLD, 7)), b); } return b; },
    remove: c => { wake(c); world.removeCollider(c, false); },
    /** Takes a piece of ground away for a while: setEnabled(true) brings it back. */
    drop: c => { wake(c); c.setEnabled(false); },
    step(dt) { world.timestep = dt; world.step(); },
    cast(from, delta, r) {
      const h = world.castShape(from, ID, delta, ball(r), 0, 1, true, undefined, onlyWorld);
      if (!h) return null;
      // normal1 points out of the world collider, towards the sphere
      const n = new Vector3(h.normal1.x, h.normal1.y, h.normal1.z);
      if (n.lengthSq() < .5) n.set(0, 1, 0);
      return { t: h.time_of_impact, n };
    },
    // The tracked hand rests 45 mm off a surface. Query only stationary
    // scenery, so a print can't be left hovering when a moving prop leaves.
    palm(p) {
      const c = world.intersectionWithShape(p, ID, ball(.056), undefined, onlyWorld,
        undefined, undefined, collider => !collider.parent() || collider.parent().isFixed());
      const hit = c?.projectPoint(p, false);
      if (!hit) return null;
      const point = new Vector3().copy(hit.point), n = new Vector3().subVectors(p, point);
      if (n.lengthSq() < 1e-8) return null;
      return { p: point, n: n.normalize() };
    },
    look(from, dir, max) { const h = world.castRayAndGetNormal(new RAPIER.Ray(from, dir), max, true, undefined, onlyWorld); return h ? { d: h.timeOfImpact, n: new Vector3(h.normal.x, h.normal.y, h.normal.z) } : null; },
    ground(p, max = 4) { const h = world.castRay(new RAPIER.Ray(p, { x: 0, y: -1, z: 0 }), max, true, undefined, onlyWorld); return h ? h.timeOfImpact : null; },
  };
}
