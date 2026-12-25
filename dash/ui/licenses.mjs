// Writes public/licenses.txt: the license of everything that ends up in the built page. `npm run build` runs it.
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'; import { join } from 'node:path'; import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('.', import.meta.url)), found = new Map(), json = d => JSON.parse(readFileSync(join(d, 'package.json'), 'utf8')), text = f => readFileSync(f, 'utf8').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').trim();
/** Like Node: look in the package's own node_modules first, then in each one above it. */
const find = (name, from) => { for (let d = from; ; d = d.slice(0, d.lastIndexOf('node_modules')).replace(/[\\/]$/, '')) { const p = join(d, 'node_modules', name); if (existsSync(join(p, 'package.json'))) return p; if (!d.includes('node_modules')) throw Error(`${name} isn't installed. Run npm install first.`); } };
function add(name, from) {
  const dir = find(name, from), p = json(dir), key = `${name} ${p.version}`; if (found.has(key)) return;
  const file = readdirSync(dir).filter(f => /^(licen[sc]e|copying)(\.(md|txt))?$/i.test(f)).sort()[0]; if (!file) throw Error(`${key} has no license file. Find its license before you ship the page.`);
  // Vite's file goes on with the licenses of its own tools, which aren't in the page.
  found.set(key, `License: ${p.license}\n\n${text(join(dir, file)).split('\n# Licenses of bundled dependencies')[0].trim()}`);
  for (const d of Object.keys(p.dependencies ?? {})) if (name !== 'vite' && name !== 'rolldown') add(d, dir);
}
// Vite and Rolldown build the page, and each puts a few lines of its own into it.
for (const name of [...Object.keys(json(root).dependencies), 'vite', 'rolldown']) add(name, root.replace(/[\\/]$/, ''));
found.set('The Claude, Codex and Antigravity logo files, from Lobe Icons (https://github.com/lobehub/lobe-icons)', 'License: MIT. It covers the files. The logos are trademarks of their owners.\n\n' + text(join(root, 'licenses/lobe-icons.txt')));
found.set('Owners named in the fonts', text(join(root, 'licenses/fonts.txt')));
const line = '\n\n' + '='.repeat(80) + '\n';
writeFileSync(join(root, 'public/licenses.txt'), "Other people's work in this page, and the license of each." + [...found.keys()].sort().map(k => `${line}${k}\n${found.get(k)}`).join('') + '\n');
console.log(`public/licenses.txt: ${found.size} parts`);
