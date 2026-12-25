import { useEffect, useRef, useState } from 'react';
import { Crosshair, Pause, Play, Download } from 'lucide-react';
import { isDemo } from '../store';
import { pretendFrame } from './pretend';
import './vision.css';

/** Older than this and the picture is not live. */
const STALE_MS = 1500;
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));
/** True while this element is on screen in a tab you are looking at. */
export function useSeen() {
  const box = useRef<HTMLDivElement>(null), seen = useRef(false);
  useEffect(() => { const o = new IntersectionObserver(l => { seen.current = l.at(-1)!.isIntersecting; }); o.observe(box.current!); return () => o.disconnect(); }, []);
  return [box, () => seen.current && !document.hidden] as const;
}

/**
 * The newest picture from the robot. It asks for the next one only after drawing the last, so a slow laptop skips
 * pictures and never falls behind. It stops asking while hidden or frozen.
 */
export function Feed({ from, name, waiting }: { from: 'camera' | 'limelight'; name: string; waiting: React.ReactNode }) {
  const [box, seen] = useSeen(), canvas = useRef<HTMLCanvasElement>(null), shot = useRef<ImageBitmap | null>(null);
  const [cross, setCross] = useState(false), [frozen, setFrozen] = useState(false), [has, setHas] = useState(false), [note, setNote] = useState(''), [fps, setFps] = useState(0);
  const hold = useRef(false), lines = useRef(false); hold.current = frozen; lines.current = cross;

  const draw = () => {
    const c = canvas.current, b = shot.current; if (!c || !b) return;
    if (c.width !== b.width || c.height !== b.height) { c.width = b.width; c.height = b.height; }
    const g = c.getContext('2d')!; g.drawImage(b, 0, 0);
    if (!lines.current) return;
    // Lines stay the same width on screen, however much the picture is shrunk.
    const x = c.width / 2, y = c.height / 2, r = c.height / 7, px = c.width / Math.min(c.clientWidth || c.width, (c.clientHeight || c.height) * c.width / c.height);
    for (const [color, width] of [['#000a', 4], ['#fff', 1.5]] as const) { g.strokeStyle = color; g.lineWidth = width * px; g.beginPath(); g.moveTo(x - r, y); g.lineTo(x + r, y); g.moveTo(x, y - r); g.lineTo(x, y + r); g.stroke(); }
  };
  useEffect(draw, [cross]);

  useEffect(() => {
    const gone = new AbortController();
    let seq = -1, freshAt = -1e9, why = '', drawn: number[] = [], wasHeld = false;
    const tick = setInterval(() => {
      const now = performance.now(); drawn = drawn.filter(t => now - t < 2000); setFps(Math.round(drawn.length / 2));
      if (hold.current) return setNote('Frozen');
      if (now - freshAt < STALE_MS) return setNote('');
      setNote(shot.current && freshAt > 0 ? `${why || 'No new picture'}. This one is ${Math.round((now - freshAt) / 1000)} s old` : why);
    }, 250);
    const show = async (b: ImageBitmap | Blob, age: number) => {
      const bitmap = b instanceof Blob ? await createImageBitmap(b) : b;
      if (gone.signal.aborted || hold.current) return;
      shot.current?.close(); shot.current = bitmap; freshAt = performance.now() - age; if (age < STALE_MS) drawn.push(performance.now()); draw(); setHas(true);
    };
    (async () => {
      while (!gone.signal.aborted) {
        if (hold.current || !seen()) { wasHeld = true; await sleep(150); continue; }
        // Ask for whatever is newest after a pause, with its real age.
        if (wasHeld) { seq = -1; wasHeld = false; }
        try {
          if (isDemo) { await show(await pretendFrame(from === 'limelight'), 0); why = ''; await sleep(66); continue; }
          const r = await fetch(`media/${from}?after=${seq}`, { cache: 'no-store', signal: AbortSignal.any([gone.signal, AbortSignal.timeout(4000)]) });
          if (!r.ok) throw new Error(r.status === 503 ? 'Too many pages are asking for pictures' : 'The robot refused the picture');
          why = r.headers.get('x-problem') || '';
          seq = Number(r.headers.get('x-seq'));
          if (r.status === 200) { const age = Number(r.headers.get('x-age')); await show(await r.blob(), age).catch(() => { why = 'That picture could not be read'; }); }
        } catch (e) {
          if (gone.signal.aborted) return;
          why = e instanceof TypeError || (e as Error).name === 'TimeoutError' ? 'No answer from the robot' : (e as Error).message;
          seq = -1; await sleep(700);
        }
      }
    })();
    return () => { gone.abort(); clearInterval(tick); shot.current?.close(); shot.current = null; };
  }, [from]);

  const save = () => {
    const b = shot.current; if (!b) return;
    const c = Object.assign(document.createElement('canvas'), { width: b.width, height: b.height }); c.getContext('2d')!.drawImage(b, 0, 0);
    c.toBlob(j => { if (!j) return; const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(j), download: `${from}-${new Date().toISOString().slice(0, 19).replace(/:/g, '-')}.jpg` }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); }, 'image/jpeg', 0.92);
  };
  const old = has && note !== '' && !frozen;
  return <div className="feed" ref={box}>
    <div className={'pic' + (old ? ' old' : '')}>
      <canvas ref={canvas} role="img" aria-label={`${name} picture${old ? ', not live' : frozen ? ', frozen' : ''}`} hidden={!has} />
      {!has && <div className="nothing"><p>No picture yet.</p>{note && note !== 'Frozen' && <p>{note}.</p>}{waiting}</div>}
      {has && note && <p className={'note' + (old ? ' bad' : '')} role="status">{note}</p>}
    </div>
    <div className="feedbar">
      <button className="ic" aria-pressed={cross} aria-label="Crosshair" title="Crosshair" onClick={() => setCross(!cross)}><Crosshair size={15} /></button>
      <button className="ic" aria-pressed={frozen} aria-label={frozen ? 'Unfreeze' : 'Freeze'} title={frozen ? 'Unfreeze' : 'Freeze'} disabled={!has} onClick={() => setFrozen(!frozen)}>{frozen ? <Play size={15} /> : <Pause size={15} />}</button>
      <button className="ic" aria-label="Save a picture" title="Save a picture" disabled={!has} onClick={save}><Download size={15} /></button>
      <span className="sp" /><span className="fps">{has && !frozen && !old ? `${fps} fps` : ''}</span>
    </div>
  </div>;
}
