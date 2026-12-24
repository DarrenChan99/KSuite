import type { Head, Json } from '@/lib/page-doc.mjs';
export type Tree = { list: string[]; info: Record<string, { title: string; status: string }> };
export type Page = { head: Head; doc: Json; rev: string };
/** What the editor needs from whoever keeps the pages. */
export type Store = {
  tree(): Promise<Tree>; page(p: string): Promise<Page>;
  save(p: string, x: { head: Head; doc: Json; rev: string; force?: boolean }): Promise<{ rev: string }>;
  paste(text: string): Promise<Json[]>; image(f: File): Promise<string>;
  order(list: string[]): Promise<Tree>; add(title: string, after?: string): Promise<Tree & { page: string }>; remove(p: string): Promise<Tree & { was: string[] }>; restore(p: string, list: string[]): Promise<Tree>;
};
export class Clash extends Error {}

const ask = async (init?: RequestInit, q = '') => { const r = await fetch('/api' + q, init), j = await r.json().catch(() => ({ error: 'The editor stopped. Run npm run write again.' })); if (r.status === 409) throw new Clash(); if (!r.ok) throw new Error(j.error); return j; };
const post = (body: object) => ask({ method: 'POST', headers: { 'content-type': 'application/json', 'x-k-write': '1' }, body: JSON.stringify(body) });
export const disk: Store = {
  tree: () => ask(), page: p => ask(undefined, `?page=${p}`), save: (page, x) => post({ do: 'save', page, ...x }), paste: async text => (await post({ do: 'paste', text })).blocks,
  image: async f => (await ask({ method: 'POST', headers: { 'content-type': f.type, 'x-k-write': '1' }, body: f })).src,
  order: list => post({ do: 'order', list }), add: (title, after) => post({ do: 'new', title, after }), remove: page => post({ do: 'delete', page }), restore: (page, list) => post({ do: 'restore', page, list }),
};
