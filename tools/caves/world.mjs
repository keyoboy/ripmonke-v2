// Which caves are built: LEVEL=3 stands for the third level of the mine, LEVEL=4 for the Nerite Rift, anything else for the ones under the giant tree.
const L = process.env.LEVEL, W = await import(L === '4' ? './rift.mjs' : L === '3' ? './abyss.mjs' : './field.mjs');
export const { BOUNDS, ALL, near, plain, field, onFloor, LAND, gone, ROOF, level, arid, cracks, SEAS, ROOMS, TRIS, SIDE } = W;
/** Hollow places that `plain` does not know: is there one at (x, y, z)? */
export const HOLLOW = W.HOLLOW || (() => false);
/** The files that say what the rock is like. */
export const FROM = L === '3' ? ['abyss.mjs', '../../js/abyssplan.js', '../../js/caveplan.js'] : ['field.mjs', '../../js/caveplan.js'];
