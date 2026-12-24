export type Json = { type: string; attrs?: Record<string, any>; content?: Json[]; text?: string; marks?: { type: string; attrs?: Record<string, any> }[] };
export type Head = Record<'title' | 'description' | 'status' | 'result' | 'testedOn' | 'date' | 'notTested' | 'stillFails', string>;
export const KINDS: string[]; export const HEAD: (keyof Head)[];
export const slugOf: (title: string) => string;
export function toBlocks(body: string, figures: string[]): Json[];
export function open(file: string, figures: string[]): { head: Head; doc: Json };
export function save(was: string, head: Head, doc: Json, figures: string[]): string;
