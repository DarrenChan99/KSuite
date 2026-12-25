import type { Problem } from './problems.mjs';
export type Doc = { url: string; title: string; desc: string; topic: string; sub: string; aliases: string[]; heads: string[]; words: string };
export type Hit = { url: string; title: string; topic: string; why: string; score: number; exact: boolean };
export type Ill = Omit<Problem, 'causes'> & { score: number; causes: { cause: string; test: string; url?: string; title?: string; topic?: string }[] };
export function searcher(docs: Doc[], problems: Problem[]): (query: string) => { problems: Ill[]; pages: Hit[]; first: 'pages' | 'problems' };
export function order(r: ReturnType<ReturnType<typeof searcher>>): string[];
export function plain(s: string): string;
export function far(a: string, b: string): number;
