// Which caves are built: LEVEL=3 stands for the third level of the mine, anything else for the ones under the giant tree.
const third = process.env.LEVEL === '3', W = await import(third ? './abyss.mjs' : './field.mjs');
export const { BOUNDS, ALL, near, plain, field, onFloor, LAND, gone, ROOF, level, arid, cracks, SEAS, ROOMS, TRIS, SIDE } = W;
/** The files that say what the rock is like. */
export const FROM = third ? ['abyss.mjs', '../../js/abyssplan.js', '../../js/caveplan.js'] : ['field.mjs', '../../js/caveplan.js'];
