// Loads the ape built by tools/build_assets.py. Works in the browser and in node tests.
export function parseApe(meta, buf) {
  const meshes = {};
  for (const m of meta.meshes) {
    let o = m.at; const n = m.verts;
    const f = c => { const a = new Float32Array(buf.slice(o, o + c * 4)); o += c * 4; return a; };
    const g = { pos: f(n * 3), nor: f(n * 3), uv: f(n * 2) };
    g.col = new Uint8Array(buf.slice(o, o + n * 4)); o += n * 4;
    g.idx = new Uint32Array(buf.slice(o, o + m.tris * 12));
    const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
    for (let i = 0; i < n * 3; i++) { lo[i % 3] = Math.min(lo[i % 3], g.pos[i]); hi[i % 3] = Math.max(hi[i % 3], g.pos[i]); }
    meshes[m.name] = { ...m, geo: g, lo, hi, center: lo.map((v, i) => (v + hi[i]) / 2) };
  }
  return { scale: meta.scale, meshes };
}
export async function loadApe(base = 'assets/') {
  const get = async f => { const r = await fetch(base + f); if (!r.ok) throw new Error(`${base + f} did not load (error ${r.status})`); return r; };
  const [m, b] = await Promise.all([get('ape.json').then(r => r.json()), get('ape.bin').then(r => r.arrayBuffer())]);
  const end = m.meshes.reduce((n, x) => Math.max(n, x.at + x.verts * 36 + x.tris * 12), 0);
  if (b.byteLength !== end) throw new Error(`${base}ape.bin is damaged: ${b.byteLength} bytes instead of ${end}. Upload it again as a binary file`);
  return parseApe(m, b);
}
