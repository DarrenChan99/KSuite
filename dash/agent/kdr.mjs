// Reads K Dash run files (.kdr, format version 1, see dash/README.md) and writes CSV and WPILOG.
// No Node APIs, so the page can import it too.

const TABLE = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
const crc = (b, from, to) => { let c = 0xffffffff; for (let i = from; i < to; i++) c = TABLE[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const utf8 = new TextDecoder();

/**
 * One file. Reads up to the first record that is cut short or damaged, and says so with `cut`.
 * Returns { run, part, t, wall, names, frames: [[t, id, value, id, value...]], constants: [{t,id,value}], states: [{t,op,phase}], lost, cut }.
 */
export function read(b) {
  if (b.length < 6 || utf8.decode(b.subarray(0, 4)) !== 'KDRN') throw Error('Not a K Dash run file, or one cut off before its first 6 bytes.');
  const d = new DataView(b.buffer, b.byteOffset, b.byteLength);
  if (d.getUint16(4) !== 1) throw Error(`This run file is version ${d.getUint16(4)}. This reader knows version 1.`);
  const r = { run: 0, part: 0, t: 0, wall: 0, names: [], frames: [], constants: [], states: [], lost: 0, cut: false };
  let at = 6, ids = [];
  while (at < b.length) {
    const n = at + 4 <= b.length ? d.getUint32(at) : 0, end = at + 4 + n;
    if (n < 1 || end + 4 > b.length || crc(b, at + 4, end) !== d.getUint32(end)) { r.cut = true; break; }
    const type = b[at + 4], p = at + 5, size = n - 1, json = () => JSON.parse(utf8.decode(b.subarray(p, end)));
    if (type === 1) Object.assign(r, json());
    else if (type === 2) r.names[d.getUint16(p)] = utf8.decode(b.subarray(p + 2, end));
    else if (type === 3) { ids = []; for (let i = p; i < end; i += 2) ids.push(d.getUint16(i)); }
    else if (type === 4) { const f = [d.getUint32(p)]; for (let i = 0; i < (size - 4) / 4; i++) { const v = d.getFloat32(p + 4 + i * 4); f.push(ids[i], Number.isFinite(v) ? v : null); } r.frames.push(f); }
    else if (type === 5) r.constants.push(json());
    else if (type === 6) r.states.push(json());
    else if (type === 7) r.lost += d.getUint32(p);
    // A type from a later K Dash is skipped, its length says how far.
    at = end + 4;
  }
  return r;
}

/** The parts of one run (from read) as one run, in the shape the page keeps: { run, op, wall, t0, t, cols, constants, marks, lost, cut }. */
export function join(parts) {
  parts = [...parts].sort((a, b) => a.part - b.part);
  const first = parts[0], t = [], cols = new Map(), constants = new Map(), marks = [];
  const out = { run: first.run, op: '', wall: first.wall, t0: first.t, t, cols, constants: [], marks, lost: 0, cut: false, part: first.part };
  for (const p of parts) {
    out.lost += p.lost; out.cut ||= p.cut;
    out.op ||= p.states.find(s => s.op)?.op ?? '';
    for (const c of p.constants) {
      const had = constants.get(c.id);
      if (!had) constants.set(c.id, { id: c.id, name: c.id, value: c.value, start: c.value });
      else if (had.value !== c.value) { had.value = c.value; marks.push({ t: c.t, text: `${c.id} ${c.value}` }); }
    }
    for (const f of p.frames) {
      const i = t.length; t.push(f[0]);
      for (let k = 1; k < f.length; k += 2) {
        const name = p.names[f[k]]; if (name == null) continue;
        let c = cols.get(name); if (!c) cols.set(name, c = []);
        while (c.length < i) c.push(undefined);
        c[i] = f[k + 1];
      }
    }
    for (const s of p.states) if (!marks.some(m => m.t === s.t && m.text === s.phase) && !(p !== first && s === p.states[0])) marks.push({ t: s.t, text: s.phase });
  }
  for (const c of cols.values()) while (c.length < t.length) c.push(undefined);
  out.constants = [...constants.values()];
  out.t0 = t[0] ?? first.t;
  marks.sort((a, b) => a.t - b.t);
  return out;
}

const quoted = s => /[",\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
/** One row per loop. 32-bit values are written with the digits they have. */
export function csv(r) {
  const names = [...r.cols.keys()], n = v => v == null ? '' : String(+v.toPrecision(7));
  return [['seconds', ...names].map(quoted).join(','), ...r.t.map((t, i) => [((t - r.t0) / 1000).toFixed(3), ...names.map(k => n(r.cols.get(k)[i]))].join(','))].join('\n') + '\n';
}

// ---- WPILOG, https://github.com/wpilibsuite/allwpilib/blob/main/datalog/doc/datalog.adoc ----

const text = new TextEncoder();
const little = (v, n) => { const a = []; for (let i = 0; i < n; i++) { a.push(v % 256); v = Math.floor(v / 256); } return a; };
const width = v => { let n = 1; while (v >= 256) { v = Math.floor(v / 256); n++; } return n; };
/** One record: a byte of field lengths, entry id, payload size, microseconds, payload. */
export function record(id, us, payload) {
  const a = width(id), b = width(payload.length), c = width(us);
  return [(a - 1) | (b - 1) << 2 | (c - 1) << 4, ...little(id, a), ...little(payload.length, b), ...little(us, c), ...payload];
}
const str = s => { const b = text.encode(s); return [...little(b.length, 4), ...b]; };
export const start = (id, us, name, type, meta = '') => record(0, us, [0, ...little(id, 4), ...str(name), ...str(type), ...str(meta)]);
export const header = [...text.encode('WPILOG'), 0, 1, 0, 0, 0, 0];
const double = v => { const b = new Uint8Array(8); new DataView(b.buffer).setFloat64(0, v, true); return b; };

/** Signals are doubles, constants doubles, booleans or strings, and the OpMode's state a string. */
export function wpilog(r) {
  // A long run is hundreds of MB, more than a plain array can hold.
  let out = new Uint8Array(1 << 16), size = 0;
  const add = bytes => {
    if (size + bytes.length > out.length) { const more = new Uint8Array(Math.max(out.length * 2, size + bytes.length)); more.set(out); out = more; }
    out.set(bytes, size); size += bytes.length;
  };
  add(header);
  const us = t => Math.round(t * 1000), ids = new Map();
  const put = (name, type, t, payload) => { let id = ids.get(name); if (!id) { ids.set(name, id = ids.size + 1); add(start(id, us(t), name, type)); } add(record(id, us(t), payload)); };
  const constant = (name, t, v) => typeof v === 'boolean' ? put(name, 'boolean', t, [+v]) : typeof v === 'number' ? put(name, 'double', t, double(v)) : put(name, 'string', t, text.encode(String(v ?? '')));
  for (const c of r.constants) constant(`constants/${c.id}`, r.t0, c.start);
  for (const m of r.marks) {
    const c = r.constants.find(c => m.text.startsWith(c.id + ' '));
    if (c) { const s = m.text.slice(c.id.length + 1); constant(`constants/${c.id}`, m.t, typeof c.start === 'number' ? Number(s) : typeof c.start === 'boolean' ? s === 'true' : s); }
    else put('opmode/state', 'string', m.t, text.encode(`${r.op} ${m.text}`));
  }
  r.t.forEach((t, i) => { for (const [name, col] of r.cols) if (col[i] != null) put(name, 'double', t, double(col[i])); });
  return out.subarray(0, size);
}

