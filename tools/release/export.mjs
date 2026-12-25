// Builds the KDash and KLoad repositories from K Suite, so there is one place to change the code.
//   node tools/release/export.mjs [kdash|kload] [folder]     Default: both, into build/release
// It replaces what it finds in <folder>/KDash and <folder>/KLoad, except .git. Files are the ones git would commit here.
// The words for each repo are in tools/release/<name>. The pictures come from design/readme/<name>.
import { execFileSync } from 'node:child_process'; import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync, chmodSync, statSync } from 'node:fs'; import { dirname, join, extname } from 'node:path'; import { fileURLToPath } from 'node:url'; import { problems } from './check.mjs';
const root = fileURLToPath(new URL('../..', import.meta.url)), here = join(root, 'tools/release'), only = ['kdash', 'kload'].includes(process.argv[2]) ? process.argv[2] : '', base = process.argv[only ? 3 : 2] ?? join(root, 'build/release'), GH = 'https://github.com/DarrenChan99';
const KIT = {
  kdash: { name: 'KDash', from: 'dash', docs: 'dash', other: 'kload', tryIt: /^try\/(dash\/|java\.|Try K Dash|\.gitattributes|\.gitignore)/ },
  kload: { name: 'KLoad', from: 'kload', docs: 'kload', other: 'dash', tryIt: /^try\/(load\/|java\.|Try K Load|\.gitattributes|\.gitignore)/ },
};
const TEXT = new Set(['.md', '.mdx', '.mjs', '.js', '.ts', '.tsx', '.java', '.gradle', '.sh', '.command', '.bat', '.yml', '.json', '.html', '.css', '.txt', '.tla', '']);
const listed = execFileSync('git', ['ls-files', '-co', '--exclude-standard', '-z', 'dash', 'kload', 'try'], { cwd: root, maxBuffer: 1 << 26 }).toString().split('\0').filter(f => f && existsSync(join(root, f)));
/** Paths and names that differ once a tool stands alone. */
const words = (s, k) => s
  .replaceAll(`../../ksuite/${k.from}/`, `../${k.name}/`).replace(new RegExp(`(?<!org/)ksuite/${k.from}/`, 'g'), `${k.name}/`) // org/ksuite/dash is the Java package.
  .replace(/https:\/\/github\.com\/DarrenChan99\/ksuite\/blob\/main\/(dash|kload)\//g, (_, d) => `${GH}/${d === 'dash' ? 'KDash' : 'KLoad'}/blob/main/`)
  .replaceAll(`${GH}/ksuite`, `${GH}/${k.name}`).replaceAll('node dash/agent/', 'node agent/');
/** Comments that point at K Suite's folders or its owner. Only names that are really folders here, because `kload/` is also a build folder. */
const comments = (s, k) => s
  .replace(new RegExp(`(?<![\\w/.\\\\-])${k.from}/README\\.md`, 'g'), 'docs/DETAILS.md').replace(new RegExp(`(?<![\\w/.\\\\-])${k.from}/(?=(?:core|sim|agent|android|cli|test|ui|check\\.sh)\\b)`, 'g'), '')
  .replaceAll('site/components/field.ts', 'fieldmodel.ts').replaceAll("Ken's color, #191919", '#191919').replaceAll('K Suite', k.name)
  .replace(/(?<![\w/.-])design\/(?=[\w/]+\.\w)/g, "K Suite's design/");
function page(file, k) {
  let s = readFileSync(file, 'utf8'); const m = s.match(/^---\n([\s\S]*?)\n---\n/), f = Object.fromEntries(m[1].split('\n').map(l => [l.slice(0, l.indexOf(':')), l.slice(l.indexOf(':') + 1).trim()])); s = words(s.slice(m[0].length), k);
  s = s.replace(/^import .* from .*\n/gm, '') // The page's own imports. A Java import has no from.
    .replace(/^```(\w+) title="([^"]*)"$/gm, (_, l, t) => `**${t}**\n\n\`\`\`${l}`)
    .replace(/<Note>([\s\S]*?)<\/Note>/g, (_, t) => '> [!IMPORTANT]\n' + t.trim().split('\n').map(l => '> ' + l).join('\n'))
    .replace(/<(Shot|Clip) src="\/docs\/\w+\/([^"]+)"(?: poster="[^"]*")? alt="([^"]*)">\n([\s\S]*?)\n<\/\1>/g, (_, t, src, alt, cap) => `<img src="img/${src.replace('.webm', '.webp')}" alt="${alt}" width="100%">\n\n${cap.trim()}`)
    .replace(/\]\(\/dash-demo\/[^)]*\)/g, '](../README.md#try-it-now)')
    .replace(/\]\(\/docs\/(dash|kload)\/?([\w-]*)\/?(#[\w-]+)?\)/g, (_, d, p, h = '') => d === k.docs ? `](${p || 'README'}.md${h})` : `](${GH}/${d === 'dash' ? 'KDash' : 'KLoad'}/blob/main/docs/${p || 'README'}.md${h})`)
    .replace(/^## 1\. Get K Suite$/m, `## 1. Get ${k.name}`).replace(/^Starting a new project\?.*\n\n?/m, '')
    .replaceAll('`dash/agent', '`agent').replaceAll(`ksuite/${k.from}/`, k.name + '/').replaceAll('ksuite/', k.name + '/').replaceAll('`ksuite`', `\`${k.name}\``).replace(/ls (KLoad)\/kload/, 'ls $1').replaceAll('K Suite', k.name);
  const left = s.match(/<[A-Z]\w*|\]\(\/[^)]*\)|ksuite(?!\.)/g); if (left) throw Error(`${file}: can't convert ${left}`);
  return `# ${f.title}\n\n${f.description}\n${s}\n---\n\nTested on: ${f.tested}\n`;
}
for (const [id, k] of Object.entries(KIT)) {
  if (only && only !== id) continue; const out = join(base, k.name); mkdirSync(out, { recursive: true });
  for (const f of readdirSync(out)) if (f !== '.git') rmSync(join(out, f), { recursive: true });
  // In K Suite the tools are folders. A path like KDash/dash/ is one this script forgot to change.
  const put = (to, data, mode) => { const wrong = typeof data === 'string' && data.match(/.*(KDash\/dash|KLoad\/kload|org\/K(Dash|Load))\/.*/); if (wrong) throw Error(`${to} has a path that doesn't exist here: ${wrong[0]}`); const p = join(out, to); mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, data); if (mode) chmodSync(p, mode); };
  for (const f of listed) {
    const own = f.startsWith(k.from + '/'), t = k.tryIt.test(f); if (!own && !t || f === `${k.from}/README.md`) continue;
    const p = join(root, f), built = f.includes('/dist/'); let d = readFileSync(p);
    if (!built && TEXT.has(extname(f)) && !d.includes(0)) { let s = comments(words(d.toString(), k), k); if (t) s = s.replaceAll(`../${k.from}/`, '../').replaceAll(`..\\${k.from}\\`, '..\\'); if (/package(-lock)?\.json$/.test(f)) s = s.replace('"license": "ISC"', '"license": "MIT"'); d = s; }
    put(own ? f.slice(k.from.length + 1) : f, d, statSync(p).mode & 0o777);
  }
  // The page borrows two files from the rest of K Suite.
  if (id === 'kdash') for (const [from, to, user, old, now] of [['site/components/field.ts', 'ui/src/tiles/fieldmodel.ts', 'ui/src/tiles/field3d.ts', '../../../../site/components/field', './fieldmodel'], ['design/tokens.css', 'ui/src/tokens.css', 'ui/src/style.css', '../../../design/tokens.css', './tokens.css']]) {
    put(to, comments(readFileSync(join(root, from), 'utf8'), k)); const s = readFileSync(join(out, user), 'utf8'); if (!s.includes(old)) throw Error(`${user} no longer uses ${from}`); put(user, s.replace(old, now));
  }
  // What the tool is measured by and how its files look, kept whole for people who want it.
  put('docs/DETAILS.md', words(readFileSync(join(root, k.from, 'README.md'), 'utf8').replace(/^<img[^\n]*\n+/, '').replace(/^# .*$/m, `# ${k.name} in detail`), k)
    .replace(/\]\(\.\.\/site\/content\/docs\/(dash|kload)\/(\w[\w-]*)\.mdx\)/g, (_, d, p) => `](${p === 'index' ? 'README' : p}.md)`).replace(/\[`site\/content\/docs\/\w+`\]\([^)]*\), shown at `[^`]*` on the site/, 'this folder').replaceAll('](FIRST-RUN.md)', '](../FIRST-RUN.md)').replaceAll('](../try)', '](../try)')
    .replace('cd dash/ui && npm install && cd ../agent && npm install && cd .. && ./check.sh', '(cd ui && npm install) && (cd agent && npm install) && ./check.sh').replaceAll('dash/agent', 'agent').replaceAll('dash/ui', 'ui').replace('in the `dash` folder', `in the \`${k.name}\` folder`).replace(/ What they found is under T0 in \[`HANDOFF\.md`\]\([^)]*\)\./, ''));
  const pages = join(root, 'site/content/docs', k.docs); for (const f of readdirSync(pages)) if (f.endsWith('.mdx')) put(`docs/${f === 'index.mdx' ? 'README' : f.slice(0, -4)}.md`, page(join(pages, f), k));
  const shots = join(root, 'site/public/docs', k.docs); if (existsSync(shots)) for (const f of readdirSync(shots)) if (f.endsWith('.jpg') && !existsSync(join(shots, f.replace('.jpg', '.webm')))) put('docs/img/' + f, readFileSync(join(shots, f)));
  // GitHub doesn't play a .webm inside a page, so the short clips become moving pictures.
  if (existsSync(shots)) for (const f of readdirSync(shots)) if (f.endsWith('.webm')) { mkdirSync(join(out, 'docs/img'), { recursive: true }); execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', join(shots, f), '-vf', 'fps=12', '-c:v', 'gif', '-f', 'gif', join(out, 'docs/img', f + '.gif')]); execFileSync('gif2webp', ['-quiet', '-lossy', '-q', '60', join(out, 'docs/img', f + '.gif'), '-o', join(out, 'docs/img', f.replace('.webm', '.webp'))]); rmSync(join(out, 'docs/img', f + '.gif')); }
  for (const d of [`design/readme/${id}`]) cpSync(join(root, d), join(out, 'docs/img'), { recursive: true });
  for (const d of [join(here, 'shared'), join(here, id)]) (function walk(at, to) { for (const e of readdirSync(at, { withFileTypes: true })) { if (e.isDirectory()) walk(join(at, e.name), join(to, e.name)); else put(join(to, e.name), readFileSync(join(at, e.name), 'utf8').replaceAll('{{NAME}}', k.name)); } })(d, '');
  console.log(`${k.name}: ${out}`);
}
// Last, because the two repos link to each other.
const bad = Object.values(KIT).filter(k => !only || KIT[only] === k).flatMap(k => problems(base, k.name).map(p => `${k.name}/${p}`));
if (bad.length) { console.error(`Don't publish this. Fix these first:\n${bad.join('\n')}`); process.exit(1); }
