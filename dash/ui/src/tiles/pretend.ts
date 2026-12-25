/** The website's stand-in for a camera and a Limelight. An invented scene, labelled as such on the picture. */
export type Setting = { key: string; min: number; max: number; saved: number; sent: number | null; was: number | null };
export type Limelight = { set: boolean; error: string; said: string; name: string; type: string; fps: number | null; temp: number | null; pipeline: number;
  results: null | { v: number; tx: number | null; ty: number | null; ta: number | null; latency: number | null; tags: number[] }; settings: Setting[] };

const W = 640, H = 480;
const tag = () => { const t = performance.now() / 1000; return { x: W / 2 + Math.sin(t * 0.7) * 190, y: H / 2 + Math.sin(t * 1.3) * 70, s: 92 + Math.sin(t * 0.45) * 30 }; };

const settings: Setting[] = ([['exposure', 2, 3300, 1200], ['lcgain', 1, 45, 15], ['black_level', 0, 40, 0], ['red_balance', 500, 2500, 1200], ['blue_balance', 500, 2500, 1975]] as const)
  .map(([key, min, max, saved]) => ({ key, min, max, saved, sent: null, was: null }));
let pipeline = 0, said = '';
const value = (key: string) => { const s = settings.find(s => s.key === key)!; return s.sent ?? s.saved; };

export function pretendCommand(m: { do: string; index?: number; key?: string; value?: number }) {
  said = '';
  if (m.do === 'pipeline') { if (settings.some(s => s.sent != null)) said = 'Save or put back your changes before switching pipelines'; else pipeline = m.index!; }
  if (m.do === 'set') { const s = settings.find(s => s.key === m.key)!; s.was ??= s.saved; s.sent = m.value === s.saved ? null : m.value!; }
  if (m.do === 'save') for (const s of settings) { s.saved = s.sent ?? s.saved; s.sent = null; }
}

export function pretendState(): Limelight {
  const p = tag(), seen = pipeline === 0, deg = (px: number, half: number, fov: number) => +(px / half * fov / 2).toFixed(2);
  return { set: true, error: '', said, name: 'simulated', type: 'pipe_fiducial', fps: 50, temp: null, pipeline, settings: settings.map(s => ({ ...s })),
    results: { v: seen ? 1 : 0, tx: seen ? deg(p.x - W / 2, W / 2, 54.5) : 0, ty: seen ? deg(p.y - H / 2, H / 2, 42) : 0, ta: seen ? +(p.s * p.s / (W * H) * 100).toFixed(2) : 0, latency: 22, tags: seen ? [7] : [] } };
}

let surface: HTMLCanvasElement | null = null;
export function pretendFrame(limelight: boolean): Promise<ImageBitmap> {
  const c = surface ??= Object.assign(document.createElement('canvas'), { width: W, height: H }), g = c.getContext('2d')!, p = tag();
  g.fillStyle = '#4a4d52'; g.fillRect(0, 0, W, H * 0.42); g.fillStyle = '#6b6459'; g.fillRect(0, H * 0.42, W, H);
  g.strokeStyle = '#7d766a'; g.lineWidth = 2; g.beginPath(); for (let i = -6; i <= 6; i++) { g.moveTo(W / 2 + i * 30, H * 0.42); g.lineTo(W / 2 + i * 150, H); } for (const y of [0.48, 0.58, 0.72, 0.9]) { g.moveTo(0, H * y); g.lineTo(W, H * y); } g.stroke();
  const s = p.s, x = p.x - s / 2, y = p.y - s / 2;
  g.fillStyle = '#eee'; g.fillRect(x - s * 0.14, y - s * 0.14, s * 1.28, s * 1.28); g.fillStyle = '#111'; g.fillRect(x, y, s, s);
  g.fillStyle = '#eee'; for (const [i, j] of [[1, 1], [2, 1], [4, 1], [3, 2], [1, 3], [4, 3], [2, 4], [3, 4]]) g.fillRect(x + i * s / 6, y + j * s / 6, s / 6, s / 6);
  if (limelight) {
    // Exposure and gain darken or brighten the pretend picture, so tuning shows.
    const light = Math.sqrt(value('exposure') / 1200 * value('lcgain') / 15) - value('black_level') / 60;
    g.fillStyle = light < 1 ? `rgba(0,0,0,${Math.min(0.95, 1 - light)})` : `rgba(255,255,255,${Math.min(0.8, (light - 1) / 2)})`; g.fillRect(0, 0, W, H);
    if (pipeline === 0) { g.strokeStyle = '#5fd39a'; g.lineWidth = 4; g.strokeRect(x, y, s, s); }
  }
  g.fillStyle = '#000c'; g.fillRect(10, 10, 138, 30); g.fillStyle = '#fff'; g.font = '600 18px system-ui,sans-serif'; g.fillText('SIMULATED', 24, 31);
  return createImageBitmap(c);
}
