export type Line = { t: number; level: string; tag: string; text: string; n?: number };
export const SYSTEM: string;
export function isProblem(l: Line): boolean;
export function isSystem(l: Line): boolean;
export function compact(lines: Line[], o?: { system?: boolean; budget?: number; zero?: number }): { text: string; hidden: number; left: number; leftTags: string[] };
export function search(lines: Line[], text: string, o?: { system?: boolean; lines?: number; budget?: number }): string;
