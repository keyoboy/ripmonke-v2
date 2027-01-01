// The OP MENU. Moderators give it to a player on their website; it opens next to the mod menu, or alone for players who don't have that one.
import { Panel, C } from './panel.js';
const RED = '#ff2414';
/** The ban hammer, lying on its side. x, y: the middle, s: how big. */
function picture(c, x, y, s) {
  c.save(); c.translate(x, y); c.rotate(-.42); c.scale(s, s); const box = (a, b, w, h, f) => { c.fillStyle = f; c.fillRect(a, b, w, h); }, g = c.createLinearGradient(0, -46, 0, 46); g.addColorStop(0, '#aab0b8'); g.addColorStop(.45, '#6d7178'); g.addColorStop(1, '#2f3137');
  box(-10, 30, 20, 150, '#4a2c1a'); for (let i = 0; i < 6; i++) box(-13, 112 + i * 11, 26, 7, i % 2 ? '#5a1512' : '#3d0d0b'); box(-15, 178, 30, 14, '#c9962e'); box(-17, 34, 34, 14, '#c9962e'); box(-74, -40, 148, 80, g); for (const k of [-1, 1]) { box(k * 92 - 20, -50, 40, 100, g); box(k * 68 - 5, -44, 10, 88, '#c9962e'); }
  c.restore(); return { x, y, a: -.42 };
}
/** admin: { vr(), pull(): switches it, touch(): switches freeze touch, self(): freezes or thaws you, frozen(): whether you are, hammer(hand): gives that hand the hammer or takes it away, alone(): you have no mod menu, playing(), leave() } */
export function opMenu(state, admin) {
  const p = new Panel(640, 1110, .34);
  p.draw = () => {
    p.title('OP MENU'); const vr = admin.vr(), lone = admin.alone() && admin.playing(), H = 416, on = state.pull;
    p.toggle('pull', 'STOP AND PULL', 140, on, admin.pull, { h: 128, size: 38, note: 'ANY PLAYER, FROM FAR AWAY' }); p.text(vr ? 'POINT AT A PLAYER AND HOLD TRIGGER.' : 'LOOK AT A PLAYER AND HOLD LEFT CLICK.', 320, 296, 23, on ? C.text : C.dim, 'center', 560); p.text('THEY STOP AND FLY TO YOU. LET GO TO DROP THEM.', 320, 326, 23, on ? C.text : C.dim, 'center', 560);
    const cold = admin.frozen(); p.toggle('touch', 'FREEZE TOUCH', 350, state.frost, admin.touch, { h: 100, size: 36, note: 'TOUCH TO FREEZE, AGAIN TO THAW' }); p.toggle('self', 'FREEZE YOURSELF', 462, cold, admin.self, { h: 100, size: 36, note: cold ? 'PRESS TO THAW' : 'UNTIL YOU PRESS IT AGAIN' });
    const c = p.x; picture(c, 320, 648, .6); c.save(); c.translate(320, 648); c.rotate(-.42); p.text('BAN', 0, 2, 43, RED, 'center', 92); c.restore();
    p.text('BAN HAMMER', 320, 372 + H, 40, C.text, 'center', 540); [['LEFT HAND', 0], ['RIGHT HAND', 1]].forEach(([l, i]) => { const x = 50 + i * 276, has = state.hammer === i; p.text(l, x + 132, 412 + H, 24, C.dim, 'center'); p.button('ham' + i, has ? 'PUT AWAY' : 'SPAWN', x, 430 + H, 264, 92, () => admin.hammer(i), { size: 36, fill: has ? C.kill : undefined, stroke: has ? C.good : undefined }); });
    p.text('WHOEVER IT TOUCHES IS BANNED', 320, 556 + H, 23, C.blood, 'center', 560); p.text('UNTIL A MODERATOR LIFTS IT', 320, 584 + H, 23, C.blood, 'center', 560);
    if (lone) p.button('leave', 'LEAVE ROUND', 50, 1022, 264, 68, admin.leave, { size: 30, fill: C.kill }); p.button('close', 'CLOSE', lone ? 326 : 188, 1022, 264, 68, () => { p.mesh.visible = false; }, { size: 32, col: C.blood });
  }; return p;
}
