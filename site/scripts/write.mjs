// npm run write: K Library's editor, on this computer only. Edits go straight into content/library.
// It has its own small server. Inside `next dev`, every save would refresh the page you are typing in.
import { createHash } from 'node:crypto';
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdir, readFile, readdir, rename, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import postcss from 'postcss';
import tailwind from '@tailwindcss/postcss';
import { compile } from '@mdx-js/mdx';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import { open, save, slugOf, toBlocks } from '../lib/page-doc.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), at = (...p) => path.join(ROOT, ...p), DIR = at('content/library'), OLD = at('.history'), IMG = at('public/img/library');
class Bad extends Error { constructor(m, code = 400) { super(m); this.code = code; } }

// ---- the page itself ----
const css = { name: 'css', setup(b) { b.onLoad({ filter: /app[\\/]global\.css$/ }, async a => ({ contents: (await postcss([tailwind({ base: ROOT, optimize: false })]).process(await readFile(a.path, 'utf8'), { from: a.path })).css, loader: 'css', resolveDir: path.dirname(a.path) })); b.onResolve({ filter: /^\// }, a => a.kind === 'url-token' ? { path: a.path, external: true } : undefined); } };
async function bundle() {
  const r = await build({ entryPoints: [at('components/editor/main.tsx')], bundle: true, write: false, outdir: '/', entryNames: 'editor', assetNames: 'a/[name]-[hash]', absWorkingDir: ROOT, minify: true, target: 'es2022', jsx: 'automatic', tsconfig: at('tsconfig.json'), define: { 'process.env.NODE_ENV': '"production"' }, loader: { '.woff2': 'file', '.woff': 'empty', '.ttf': 'empty' }, plugins: [css], logLevel: 'error', logOverride: { 'module-level-directive': 'silent' } });
  return new Map(r.outputFiles.map(f => ['/' + path.relative(path.parse(f.path).root, f.path).replace(/\\/g, '/'), f.contents]));
}
const HTML = `<!doctype html><html lang="en" class="dark"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Write | K Library</title><link rel="icon" href="/logos/k-library-tile.svg"><link rel="stylesheet" href="/editor.css"><style>
@font-face{font-family:Geist;src:url(/geist/geist-sans/Geist-Variable.woff2) format("woff2");font-weight:100 900}@font-face{font-family:"Geist Mono";src:url(/geist/geist-mono/GeistMono-Variable.woff2) format("woff2");font-weight:100 900}:root{--font-geist-sans:Geist;--font-geist-mono:"Geist Mono"}</style><body><div id="root"></div><script type="module" src="/editor.js"></script>`;
const TYPES = { js: 'text/javascript', css: 'text/css', woff2: 'font/woff2', png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif', svg: 'image/svg+xml' };

// ---- the files ----
const file = p => { if (typeof p !== 'string' || !/^[a-z0-9][a-z0-9-]*$/.test(p)) throw new Bad('Not a page name'); return path.join(DIR, p + '.mdx'); };
const rev = t => createHash('sha256').update(t).digest('hex').slice(0, 16);
const read = f => readFile(f, 'utf8').catch(() => { throw new Bad('That page is gone', 404); });
/** In one step, so a crash or a full disk never leaves half a page. */
const put = async (f, t) => { await writeFile(f + '.tmp', t); await rename(f + '.tmp', f); };
/** Keeps an older copy, at most one every five minutes for each page. */
async function keep(p, t) {
  await mkdir(OLD, { recursive: true }); const last = (await readdir(OLD)).filter(f => f.replace(/\.\d+\.mdx$/, '') === p).sort().at(-1);
  if (last && Date.now() - (await stat(path.join(OLD, last))).mtimeMs < 300000) return; await writeFile(path.join(OLD, `${p}.${Date.now()}.mdx`), t);
}
const figures = async () => { const out = ['Pages']; for (const f of (await readdir(at('components'))).filter(f => /^(figures.*|concepts|labs)\.tsx$/.test(f))) for (const m of (await readFile(at(`components/${f}`), 'utf8')).matchAll(/^export function (\w+)/gm)) out.push(m[1]); return out; };
const meta = async () => JSON.parse(await readFile(path.join(DIR, 'meta.json'), 'utf8'));
async function tree() {
  const names = (await readdir(DIR)).filter(f => /^[a-z0-9-]+\.mdx$/.test(f)).map(f => f.slice(0, -4)), { pages } = await meta(), info = {};
  for (const n of names) { const h = open(await readFile(path.join(DIR, n + '.mdx'), 'utf8'), []).head; info[n] = { title: h.title || n, status: h.status || 'draft' }; }
  // A page nobody listed still shows, at the end.
  const list = pages.filter(p => p.startsWith('---') || info[p]); return { list: [...list, ...names.filter(n => !list.includes(n))], info };
}
const order = async list => { if (!Array.isArray(list) || new Set(list).size !== list.length || !list.every(x => typeof x === 'string' && (/^---[^\n]+---$/.test(x) || /^[a-z0-9-]+$/.test(x)))) throw new Bad('Two sections need different names'); await put(path.join(DIR, 'meta.json'), JSON.stringify({ ...await meta(), pages: list }) + '\n'); };
const builds = async t => { try { await compile(t.replace(/^---\n[\s\S]*?\n---\n/, ''), { remarkPlugins: [remarkGfm, remarkMath] }); } catch (e) { throw new Bad(`Not saved, because the page would not build: ${e.message.split('\n')[0]}`, 422); } };

const DO = {
  async save(a) { const f = file(a.page), was = await read(f); if (rev(was) !== a.rev && !a.force) throw new Bad('changed', 409); const t = save(was, a.head, a.doc, await figures()); if (t === was) return { rev: rev(was) }; await builds(t); await keep(a.page, was); await put(f, t); return { rev: rev(t) }; },
  async order(a) { await order(a.list); return tree(); },
  async new(a) { const title = String(a.title).trim(); if (!title) throw new Bad('Give the page a title'); const has = new Set((await readdir(DIR)).map(f => f.replace('.mdx', ''))); let s = slugOf(title), i = 2; while (has.has(s)) s = `${slugOf(title)}-${i++}`; await put(file(s), save(`---\naliases: [${JSON.stringify(s.replace(/-/g, ' '))}]\n---\n`, { title, status: 'draft' }, { type: 'doc', content: [] }, [])); const l = (await tree()).list.filter(x => x !== s); l.splice(a.after == null ? l.length : l.indexOf(a.after) + 1, 0, s); await order(l); return { ...await tree(), page: s }; },
  async delete(a) { if (a.page === 'index') throw new Bad("The first page can't be deleted"); const f = file(a.page), { list } = await tree(); await read(f); await mkdir(OLD, { recursive: true }); await rename(f, path.join(OLD, `deleted-${a.page}.mdx`)); await order(list.filter(x => x !== a.page)); return { ...await tree(), was: list }; },
  async restore(a) { const f = file(a.page); if (await stat(f).catch(() => null)) throw new Bad('A page with that name exists again'); await rename(path.join(OLD, `deleted-${a.page}.mdx`), f).catch(() => { throw new Bad('That page is gone', 404); }); await order(a.list); return tree(); },
  async paste(a) { return { blocks: toBlocks(String(a.text), await figures()) }; },
};
async function picture(type, b) { const kind = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/gif': 'gif' }[type]; if (!kind) throw new Bad('Use a PNG, JPG, WebP or GIF'); const n = `${createHash('sha256').update(b).digest('hex').slice(0, 12)}.${kind}`; await mkdir(IMG, { recursive: true }); await put(path.join(IMG, n), b); return { src: `/img/library/${n}` }; }

// ---- the real site, started the first time you press View page ----
let site, port = Number(process.env.PORT ?? 3000);
async function view(p) {
  file(p); const base = `http://127.0.0.1:${port + 1}`, url = base + (p === 'index' ? '/library/' : `/library/${p}/`);
  if (!site) { site = spawn(process.execPath, [at('node_modules/next/dist/bin/next'), 'dev', '-H', '127.0.0.1', '-p', String(port + 1)], { cwd: ROOT, stdio: ['ignore', 'ignore', 'inherit'], env: { ...process.env, K_WRITE: `http://127.0.0.1:${port}` } }); site.on('exit', () => { site = undefined; }); }
  for (let i = 0; i < 240 && site; i++) { if (await fetch(base + '/logos/claude.svg').then(r => r.ok, () => false)) return url; await new Promise(r => setTimeout(r, 250)); } throw new Bad('The site did not start. The terminal says why.', 500);
}

// ---- the server ----
const files = await bundle(); let line = Promise.resolve();
const server = createServer(async (q, s) => {
  const send = (code, body, type = 'application/json') => { s.writeHead(code, { 'content-type': type, 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'x-frame-options': 'DENY' }); s.end(typeof body === 'string' || body instanceof Uint8Array ? body : JSON.stringify(body)); };
  try {
    // Only pages this server served, on this computer, may write files. Another website open in the same browser may not.
    const host = q.headers.host ?? '', from = q.headers.origin; if (!['localhost', '127.0.0.1', '[::1]'].includes(host.replace(/:\d+$/, ''))) throw new Bad('Open the editor on this computer', 403);
    const u = new URL(q.url, 'http://x');
    if (q.method === 'POST') {
      if (u.pathname !== '/api' || q.headers['x-k-write'] !== '1' || (from && from !== `http://${host}`)) throw new Bad('Not from the editor', 403);
      const parts = []; let n = 0; for await (const c of q) { n += c.length; if (n > 12e6) throw new Bad('Too big. The limit is 12 MB', 413); parts.push(c); } const b = Buffer.concat(parts), type = q.headers['content-type'] ?? '';
      if (type.startsWith('image/')) return send(200, await picture(type, b));
      let a; try { a = JSON.parse(b); } catch { throw new Bad('Not something the editor asks for'); } if (!Object.hasOwn(DO, a?.do)) throw new Bad('Not something the editor asks for');
      // One at a time, so two quick saves can't cross.
      const job = line.then(() => DO[a.do](a)); line = job.catch(() => {}); return send(200, await job);
    }
    if (u.pathname === '/') return send(200, HTML, 'text/html');
    if (u.pathname === '/view') { s.writeHead(302, { location: await view(u.searchParams.get('page')) }); return s.end(); }
    if (u.pathname === '/api') { const p = u.searchParams.get('page'); if (p == null) return send(200, await tree()); const t = await read(file(p)); return send(200, { ...open(t, await figures()), rev: rev(t) }); }
    const type = TYPES[u.pathname.split('.').at(-1)] ?? 'application/octet-stream'; if (files.has(u.pathname)) return send(200, files.get(u.pathname), type);
    const [base, rest] = u.pathname.startsWith('/geist/') ? [at('node_modules/geist/dist/fonts'), u.pathname.slice(7)] : [at('public'), u.pathname.slice(1)], f = path.join(base, decodeURIComponent(rest)); if (!f.startsWith(base + path.sep)) throw new Bad('Not here', 404); return send(200, await readFile(f).catch(() => { throw new Bad('Not here', 404); }), type);
  } catch (e) { const b = e instanceof Bad; if (!b) console.error(e); if (!s.headersSent) send(b ? e.code : 500, { error: b ? e.message : 'Something went wrong. The page was not changed. The terminal says more.' }); }
});
server.on('error', e => { if (e.code !== 'EADDRINUSE' || process.env.PORT) throw e; port += 2; server.listen(port, '127.0.0.1'); });
server.on('listening', () => {
  const url = `http://127.0.0.1:${port}/`; console.log(`\n  Write here: ${url}\n  Your pages are in content/library. Stop with Ctrl+C.\n`); if (process.env.NO_OPEN) return;
  const [c, a] = process.platform === 'darwin' ? ['open', [url]] : process.platform === 'win32' ? ['cmd', ['/c', 'start', '', url]] : ['xdg-open', [url]]; spawn(c, a, { stdio: 'ignore', detached: true }).on('error', () => {}).unref();
});
server.listen(port, '127.0.0.1'); const stop = () => { site?.kill(); line.finally(() => process.exit(0)); }; process.on('SIGINT', stop); process.on('SIGTERM', stop);
