// Copies the drawing in agent.js into K Dash, so there is one place to change it. node design/helpers/agent/make.mjs
import { readFileSync, writeFileSync } from 'node:fs';
const here = new URL('.', import.meta.url), src = readFileSync(new URL('agent.js', here), 'utf8'), cut = (a, b) => src.slice(src.indexOf(a), src.indexOf(b));
writeFileSync(new URL('../../../dash/ui/src/guy-frames.js', here), `// Written by design/helpers/agent/make.mjs. Change it in agent.js there.\n${cut('const N = 24', 'const COLORS').trim()}\n${cut('// Row 20', 'const live = new Set()').replace('function play', 'export function play').replace('function loose', 'export function loose')}`);
