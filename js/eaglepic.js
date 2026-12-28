// A drawing of the Desert Eagle for the mod menu.
const SHAPES = [
  ['#8f96a1', [[-150, -46], [-150, -28], [-58, -22], [-50, -6], [6, -10], [34, -32], [36, -46]]], ['#1b1a1c', [[-50, -14], [-36, 88], [12, 88], [10, 40], [-2, 0], [8, -14]]], ['#6d737d', [[-39, 86], [-39, 96], [14, 96], [14, 86]]],
  ['#b9bfc8', [[-205, -46], [-205, -80], [-58, -80], [-58, -46]]], ['#6d737d', [[-200, -80], [-200, -84], [-70, -84], [-70, -80]]], ['#17171a', [[-201, -84], [-201, -92], [-191, -92], [-191, -84]]], ['#cfd4dc', [[-58, -44], [-58, -84], [37, -84], [37, -44]]],
  ['#17171a', [[-55, -82], [-55, -68], [-25, -68], [-25, -82]]], ['#17171a', [[26, -84], [26, -92], [33, -92], [33, -84]]], ['#6d737d', [[36, -50], [50, -72], [44, -76], [36, -66]]], ['#6d737d', [[-68, -22], [-74, 6], [-69, 8], [-60, -22]]],
];
/** Its middle goes to x, y. */
export function eaglePicture(c, x, y, k) {
  c.save(); c.translate(x + 78 * k, y - 2 * k); c.scale(k, k); c.shadowColor = '#ff2a12'; c.shadowBlur = 16; const path = pts => { c.beginPath(); pts.forEach((p, i) => c[i ? 'lineTo' : 'moveTo'](...p)); c.closePath(); };
  c.lineWidth = 6; c.strokeStyle = '#a5abb5'; path([[-95, -24], [-98, 11], [-88, 18], [-47, 17], [-49, -17]]); c.stroke(); for (const [col, pts] of SHAPES) { c.fillStyle = col; path(pts); c.fill(); c.shadowBlur = 0; }
  c.strokeStyle = '#7d838d'; c.lineWidth = 1.6; for (let i = 0; i < 7; i++) { c.beginPath(); c.moveTo(8 + i * 3.6, -48); c.lineTo(8 + i * 3.6, -70); c.stroke(); } c.beginPath(); c.moveTo(-205, -62); c.lineTo(-58, -62); c.stroke(); c.restore();
}
