// npm run page "Aim a turret" [folder]
// If the title is in lib/ideas.json, its icon, question and drawing idea come filled in.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { guessIcon } from '../lib/guess-icon.mjs';
const [title, folder = ''] = process.argv.slice(2);
if (!title) { console.error('usage: npm run page "Page title" [folder]'); process.exit(1); }
const ideas = JSON.parse(readFileSync(new URL('../lib/ideas.json', import.meta.url), 'utf8')), idea = ideas.find(i => i.title.toLowerCase() === title.toLowerCase());
const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''), dir = new URL(`../content/library/${folder ? folder + '/' : ''}`, import.meta.url), file = new URL(slug + '.mdx', dir);
if (existsSync(file)) { console.error('That page already exists'); process.exit(1); }
mkdirSync(dir, { recursive: true });
writeFileSync(file, `---
title: ${JSON.stringify(title)}
description: ${JSON.stringify(idea?.asks ?? 'One sentence that says what this solves.')}
icon: ${idea?.icon ?? guessIcon(title)}
# Words someone would type to find this page: short forms, slang, other names, common misspellings.
aliases: [${JSON.stringify(title.toLowerCase())}]
status: draft
# testedOn:
# date:
# notTested:
---

<Write about="what went wrong on our robot">
${idea ? `\n- To finish this page you need ${idea.needs}.\n` : ''}
</Write>

## The idea
${idea ? `\n{/* Drawing: ${idea.draw} */}\n` : ''}
$$
a = b
$$

## Predict it

{/* What should the number be, before you run anything? */}

## Measure it

{/* What to log, how many times, and what stays the same. */}

## How you know it worked

{/* The number that would prove you wrong. */}

## What still fails
`);
console.log(`content/library/${folder ? folder + '/' : ''}${slug}.mdx\nAdd "${slug}" to content/library/meta.json${idea ? ` under the topic "${idea.section}", and take it out of lib/ideas.json` : ''}.`);
