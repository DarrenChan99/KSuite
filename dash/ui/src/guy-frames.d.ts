/** Written from design/helpers/agent/agent.js, where each part is explained. */
export type Player = { set(act: string): void; fx(moment: string): void; stop(): void; paints: number };
export type Body = { set(act: string): void; fx(moment: string): void; stop(): void; readonly act: string; readonly mode: string };
export function play(canvas: HTMLCanvasElement, color: () => string, fit: () => [size: number, block: number, offset: number] | null, act?: string): Player;
export function loose(player: Player, room: () => { left: number; right: number; up: number }): Body;
