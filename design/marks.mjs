// The K Suite icons: plain symbols of what each tool does. node design/marks.mjs writes every file that uses them.
import { mkdirSync, writeFileSync } from 'node:fs';
/** 24 by 24. fill is solid with rounded corners, line is a stroke of 3. */
export const MARKS = {
  suite: { name: 'K Suite', fill: 'M5 3h4a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM17 3a4 4 0 0 1 0 8a4 4 0 0 1 0-8zM7 13a4 4 0 0 1 0 8a4 4 0 0 1 0-8zM15 13h4a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2h-4a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2z' },
  library: { name: 'K Library', fill: 'M11 6.200C9 4.700 6 4.200 2.800 4.500v13.300c3.200-.3 6.200.2 8.200 1.700zM13 6.200c2-1.500 5-2 8.200-1.700v13.300c-3.200-.3-6.200.2-8.200 1.700z' },
  dash: { name: 'K Dash', line: 'M3 16.500 8.500 9l5 5.500L21 5' },
  load: { name: 'K Load', line: 'M12 3v11M7 9.500l5 5 5-5M4 20.500h16' },
};
const attrs = m => m.fill ? `d="${m.fill}" fill="currentColor"` : `d="${m.line}" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"`;
/** tile: on a dark rounded square, for browser tabs, where the bar may be light or dark. */
export const svg = (m, tile) => tile ? `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="15" fill="#0a0a0a"/><path transform="translate(12 12) scale(1.667)" color="#ededed" ${attrs(m)}/></svg>\n` : `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" color="#ededed"><path ${attrs(m)}/></svg>\n`;
const jsx = m => `<path ${attrs(m).replace(/stroke-(\w)/g, (_, c) => 'stroke' + c.toUpperCase())} />`, open = `<svg className="k-mark" width={size} height={size} viewBox="0 0 24 24" aria-hidden>`, note = '// Written by design/marks.mjs. Change it there.\n';
if (process.argv[1]?.endsWith('marks.mjs')) {
  const at = p => new URL('../' + p, import.meta.url), dir = at('site/public/logos/'); mkdirSync(dir, { recursive: true });
  for (const [k, m] of Object.entries(MARKS)) { writeFileSync(new URL(`k-${k}.svg`, dir), svg(m)); writeFileSync(new URL(`k-${k}-tile.svg`, dir), svg(m, true)); }
  writeFileSync(at('site/components/mark.tsx'), `${note}const ART = {\n${Object.entries(MARKS).map(([k, m]) => `  ${k}: ${jsx(m)},\n`).join('')}};\n/** An icon in the color of the text beside it. */\nexport const Mark = ({ of, size = 20 }: { of: keyof typeof ART; size?: number }) => ${open}{ART[of]}</svg>;\n`);
  writeFileSync(at('dash/ui/src/mark.tsx'), `${note}/** The K Dash icon, in the color of the text beside it. */\nexport const Mark = ({ size = 20 }: { size?: number }) => ${open}${jsx(MARKS.dash)}</svg>;\n`);
  writeFileSync(at('dash/ui/public/logos/k-dash-tile.svg'), svg(MARKS.dash, true));
}
