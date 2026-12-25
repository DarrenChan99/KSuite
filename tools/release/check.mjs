// What must never be in an exported repo. export.mjs stops if this finds anything.
import { existsSync, readFileSync, readdirSync } from 'node:fs'; import { dirname, extname, join } from 'node:path';
const files = at => readdirSync(at, { withFileTypes: true }).flatMap(e => ['.git', 'node_modules'].includes(e.name) ? [] : e.isDirectory() ? files(join(at, e.name)) : [join(at, e.name)]);
/** Sam and Jane are made up. The tests use their folders. */
const PRIVATE = [/\/(?:Users|home)\/(?!(?:sam|jane|runner)\b)[a-z][\w.-]*/i, /\b(?!git@github\.com|t@t\b)[\w.%+-]+@(?!users\.noreply\.github\.com)[\w-]+\.(?:com|org|net|edu|io|dev)\b/i, /\bKen\b(?!-)/, /\bDarren(?!Chan99\b)/, /\bprivate\/[\w-]+\.md\b/, /-----BEGIN [A-Z ]*PRIVATE KEY-----/];
/** Everything wrong with the repo called `name` in the folder `base`, as lines of text. Other exported repos in `base` count for links to them. */
export function problems(base, name) {
  const out = join(base, name), bad = [];
  for (const f of files(out)) {
    const raw = readFileSync(f), rel = f.slice(out.length + 1).replaceAll('\\', '/'); if (raw.includes(0)) continue; const s = raw.toString(), say = t => bad.push(`${rel}: ${t}`);
    // Other people's names and addresses belong in these two.
    if (!/(^|\/)(licenses\.txt|package-lock\.json)$/.test(rel)) for (const p of PRIVATE) { const m = p.exec(s); if (m) say(`private detail "${m[0]}"`); }
    for (const m of s.matchAll(/https:\/\/github\.com\/DarrenChan99\/(\w+)\/(?:blob|tree)\/main\/([^)#\s"'<>`]+)/g)) if (existsSync(join(base, m[1])) && !existsSync(join(base, m[1], decodeURI(m[2])))) say(`dead link ${m[0]}`);
    if (rel.includes('/dist/')) continue;
    for (const m of s.matchAll(/\bnode ((?:[\w.-]+\/)*[\w.-]+\.mjs)\b/g)) if (m[1].includes('/') && !existsSync(join(out, m[1]))) say(`no file for "${m[0]}"`);
    if (extname(f) !== '.md') continue;
    for (const m of s.matchAll(/\]\(([^)\s]+)\)|(?:src|href|srcset)="([^"]+)"/g)) { const l = (m[1] ?? m[2]).split('#')[0]; if (l && !/^(https?:|mailto:)/.test(l) && !existsSync(join(dirname(f), decodeURI(l)))) say(`dead link ${l}`); }
    let open = 0, text = ''; s.split('\n').forEach((l, i) => { if (!/^\s*(> ?)*```/.test(l)) { text += l.trim(); return; } if (open && !text) say(`empty code block on line ${open}`); open = open ? 0 : i + 1; text = ''; });
  }
  return bad;
}
