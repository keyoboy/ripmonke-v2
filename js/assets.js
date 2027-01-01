// Both the anatomy donor and the fitted Amethyst parts use the same mesh format.
export function parseApe(meta, buf) {
  const meshes = {}, morph = meta.morph;
  const end = meta.meshes.reduce((n, x) => Math.max(n, x.at + x.verts * 36 + x.tris * 12), 0);
  const face = morph && meta.meshes.find(m => m.name === morph.mesh);
  const bytes = end + (morph ? face?.verts * 12 * morph.names.length : 0);
  if (buf.byteLength !== bytes || (morph && morph.at !== end)) throw new Error('Damaged ape model. Upload the matching .json and .bin files together.');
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
  if (morph) {
    const g = meshes[morph.mesh].geo;
    let offset = morph.at;
    const unpack = unit => {
      const data = new Int16Array(buf, offset, g.pos.length);
      offset += data.byteLength;
      return Float32Array.from(data, x => x * unit / 32767);
    };
    g.morphs = morph.names.map(name => ({ name, pos: unpack(.035), nor: unpack(2) }));
  }
  return { scale: meta.scale, meshes, thumb: meta.thumb };
}

// Models with the original UVs keep their original body. Both player and NPC
// use the fitted surfaces and share all unchanged bones and organs.
export function amethyst(classic, fitted) {
  return { scale: classic.scale, classic: classic.meshes, thumb: fitted.thumb, meshes: { ...classic.meshes, ...fitted.meshes } };
}

export async function loadParts(name, base = 'assets/') {
  const get = async f => { const r = await fetch(base + f); if (!r.ok) throw new Error(`${base + f} did not load (error ${r.status})`); return r; };
  const [meta, buf] = await Promise.all([get(name + '.json').then(r => r.json()), get(name + '.bin').then(r => r.arrayBuffer())]);
  return parseApe(meta, buf);
}

export async function loadApe(base = 'assets/') {
  return amethyst(...await Promise.all([loadParts('ape', base), loadParts('amethyst', base)]));
}
