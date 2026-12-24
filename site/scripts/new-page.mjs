// npm run page "Aim a turret" shooting
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
const [title, folder = ''] = process.argv.slice(2);
if (!title) { console.error('usage: npm run page "Page title" [folder]'); process.exit(1); }
const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''), dir = new URL(`../content/library/${folder ? folder + '/' : ''}`, import.meta.url), file = new URL(slug + '.mdx', dir);
if (existsSync(file)) { console.error('That page already exists'); process.exit(1); }
mkdirSync(dir, { recursive: true });
writeFileSync(file, `---
title: ${JSON.stringify(title)}
description: One sentence that says what this solves.
status: draft
testedOn:
date:
notTested:
---

<Write about="what went wrong on our robot" />

## The idea

$$
a = b
$$

## Do it

## What still fails
`.replace(/^(testedOn|date|notTested):$/gm, '# $1:'));
console.log(`content/library/${folder ? folder + '/' : ''}${slug}.mdx`);
