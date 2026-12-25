// The exporter: what stops it, and what its pages say. Start with: node tools/release/test.mjs
import { execFileSync, spawnSync } from 'node:child_process'; import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { dirname, join } from 'node:path'; import { fileURLToPath } from 'node:url'; import assert from 'node:assert/strict';
import { problems } from './check.mjs';
const root = fileURLToPath(new URL('../..', import.meta.url)), tmp = mkdtempSync(join(tmpdir(), 'k release ')), put = (f, s) => { const p = join(tmp, f); mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, s); };
try {
  const fine = '# x\n\n```java\nint a;\n```\n\n```bash\nnode agent/a.mjs\n```\n[a](agent/a.mjs) [b](https://github.com/DarrenChan99/KLoad/blob/main/b.md) [c](https://github.com/DarrenChan99/Elsewhere/blob/main/c.md)\n';
  put('KDash/README.md', fine); put('KDash/agent/a.mjs', '// Tests use /home/sam/x.\n'); put('KLoad/b.md', 'b\n'); assert.deepEqual(problems(tmp, 'KDash'), []);
  for (const [text, said] of [['```java\n\n```\n', /empty code block on line 1/], ['[a](no.md)', /dead link no\.md/], ['[a](https://github.com/DarrenChan99/KLoad/blob/main/kload/b.md)', /dead link .*kload\/b\.md/], ['`node dash/agent/a.mjs`', /no file for/], ['/Users/alex/x', /private/], ['alex@example.com', /private/], ["Ken's color", /private/]]) { put('KDash/README.md', text); const got = problems(tmp, 'KDash'); assert.equal(got.length, 1, text); assert.match(got[0], said); }
  console.log('ok  an export stops on a dead path, an empty code block and a private detail');
  const films = spawnSync('ffmpeg', ['-version']).status === 0 && spawnSync('gif2webp', ['-version']).status === 0;
  for (const [id, name] of [['kdash', 'KDash'], ['kload', 'KLoad']]) {
    const docs = id === 'kdash' ? 'dash' : id, from = join(root, 'site/content/docs', docs), clips = join(root, 'site/public/docs', docs);
    if (!films && existsSync(clips) && readdirSync(clips).some(f => f.endsWith('.webm'))) { console.log(`SKIPPED: the export of ${name}. It needs ffmpeg and gif2webp.`); continue; }
    execFileSync(process.execPath, [join(root, 'tools/release/export.mjs'), id, join(tmp, 'out')], { stdio: ['ignore', 'ignore', 'inherit'] });
    const imports = f => readFileSync(f, 'utf8').match(/^import .*;$/gm) ?? [];
    for (const f of readdirSync(from).filter(f => f.endsWith('.mdx'))) assert.deepEqual(imports(join(tmp, 'out', name, 'docs', f === 'index.mdx' ? 'README.md' : f.replace('.mdx', '.md'))), imports(join(from, f)), `${f}: Java that people copy has to compile`);
    console.log(`ok  ${name} exports, and its code blocks keep their import lines`);
  }
} finally { rmSync(tmp, { recursive: true, force: true }); }
