import { useEffect, useState } from 'react';
import { Check } from 'lucide-react';
import { isDemo, tell, show } from '../store';
import { calc } from '../calc';
import { Feed, useSeen } from './Feed';
import { pretendState, type Limelight as State, type Setting } from './pretend';

const NAMES: Record<string, string> = { exposure: 'Exposure (.01 ms)', lcgain: 'Sensor gain', black_level: 'Black level', red_balance: 'Red balance', blue_balance: 'Blue balance' };
/** Typed and not sent, by pipeline and setting. Kept while the panel is closed, like the Tune panel's. */
const drafts = new Map<string, string>();
const send = (m: object) => tell({ k: 'limelight', ...m });
const PAGE = <a href="http://limelight.local:5801" target="_blank" rel="noreferrer">The Limelight's own page</a>;

export default function Limelight() {
  const [box, seen] = useSeen(), [s, setState] = useState<State | null>(null), [lost, setLost] = useState(false), [, poke] = useState(0);
  useEffect(() => {
    let gone = false, t = 0;
    const ask = async () => {
      if (seen()) try {
        const next: State = isDemo ? pretendState() : await (await fetch('media/limelight.json', { cache: 'no-store', signal: AbortSignal.timeout(3000) })).json();
        if (!gone) { setState(next); setLost(false); }
      } catch { if (!gone) setLost(true); }
      if (!gone) t = window.setTimeout(ask, 200);
    };
    t = window.setTimeout(ask, 50);
    return () => { gone = true; clearTimeout(t); };
  }, []);

  const live = !!s && s.set && !s.error && !lost, pipeline = live ? s!.pipeline : -1, rows = live ? s!.settings : [];
  const id = (key: string) => `${pipeline} ${key}`, typed = rows.filter(r => drafts.has(id(r.key))), unsaved = rows.filter(r => r.sent != null);
  const type = (key: string, text: string | null) => { if (text == null) drafts.delete(id(key)); else drafts.set(id(key), text); poke(n => n + 1); };
  /** Typed text that isn't a number in range stays typed. */
  const meant = (r: Setting) => { const v = calc(drafts.get(id(r.key)) ?? ''); return v != null && v >= r.min && v <= r.max ? v : null; };
  const set = (r: Setting, value: number) => send({ do: 'set', key: r.key, value, pipeline });
  const commit = (r: Setting) => { const v = meant(r); if (v != null && set(r, v)) type(r.key, null); };
  const res = s?.results, n = (v: number | null | undefined, unit = '') => !live || v == null || !res?.v ? '–' : show(+v.toFixed(2)) + unit;

  return <div className="vision limelight" ref={box}><div className="llwrap">
    <Feed from="limelight" name="Limelight" waiting={<p>{PAGE} opens when it is plugged into this laptop.</p>} />
    <div className="llside">
      {s && !s.set && <p className="llsaid">No Limelight is set up on this robot.</p>}
      {(lost || !!s?.set && !!s.error) && <p className="llsaid bad" role="status">{lost ? 'No answer from the robot.' : s!.error === 'No answer yet' ? 'No answer yet.' : `${s!.error}. Check its USB cable.`}</p>}
      <dl className="readout">
        <div><dt>tx</dt><dd>{n(res?.tx, '°')}</dd></div><div><dt>ty</dt><dd>{n(res?.ty, '°')}</dd></div><div><dt>ta</dt><dd>{n(res?.ta, '%')}</dd></div>
        <div><dt>Tags</dt><dd>{live && res?.tags.length ? res.tags.join(', ') : '–'}</dd></div><div><dt>Latency</dt><dd>{live && res?.latency != null ? `${Math.round(res.latency)} ms` : '–'}</dd></div><div><dt>Camera</dt><dd>{live && s!.fps != null ? `${Math.round(s!.fps)} fps` : '–'}</dd></div>
      </dl>
      <label className="pipe">Pipeline <select value={pipeline} disabled={!live || unsaved.length > 0 || typed.length > 0} title={unsaved.length || typed.length ? 'Save or put back your changes first' : undefined} onChange={e => send({ do: 'pipeline', index: +e.target.value })}>
        {pipeline < 0 && <option value={-1}>–</option>}{Array.from({ length: 10 }, (_, i) => <option key={i} value={i}>{i}</option>)}</select></label>
      {s?.said && <p className="llsaid bad" role="status">{s.said}.</p>}
      {rows.map(r => { const d = drafts.get(id(r.key)), now = r.sent ?? r.saved; return <div className={'llrow' + (d != null || r.sent != null ? ' unsaved' : '')} key={r.key}>
        <label><span>{NAMES[r.key] ?? r.key}</span><input value={d ?? show(now)} inputMode="decimal" aria-invalid={d != null && meant(r) == null} title={`${r.min} to ${r.max}. Enter sends it to the camera.`}
          onChange={e => type(r.key, e.target.value === show(now) ? null : e.target.value)} onKeyDown={e => { if (e.key === 'Enter') commit(r); else if (e.key === 'Escape' && d != null) { e.preventDefault(); e.stopPropagation(); type(r.key, null); } }} /></label>
        <p>{d != null ? (meant(r) == null ? `From ${r.min} to ${r.max}` : `Not sent. The camera has ${show(now)}`) : r.sent != null ? `On the camera, not saved${r.was === r.saved ? '' : `. Saved is ${show(r.saved)}`}` : ''}
          {d == null && r.was != null && r.was !== now && <button onClick={() => set(r, r.was!)}>Back to {show(r.was)}</button>}</p>
      </div>; })}
      {live && !rows.length && <p className="llsaid">No settings read from this pipeline yet.</p>}
      {(typed.length > 0 || unsaved.length > 0) && <footer>
        {typed.length > 0 && <div><button className="btn" onClick={() => typed.forEach(commit)}>Send {typed.length}</button><button className="btn ghosty" onClick={() => { typed.forEach(r => drafts.delete(id(r.key))); poke(n => n + 1); }}>Discard</button></div>}
        {unsaved.length > 0 && <><p>Not saved. A restart of the camera may lose {unsaved.length === 1 ? 'it' : 'them'}.</p><div><button className="btn" onClick={() => send({ do: 'save', pipeline })}><Check size={14} />Save on the camera</button><button className="btn ghosty" onClick={() => unsaved.forEach(r => set(r, r.saved))}>Put back</button></div></>}
      </footer>}
      <p className="llpage">{PAGE} has every setting. Plug it into this laptop.</p>
    </div>
  </div></div>;
}
