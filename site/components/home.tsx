'use client';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Mark } from './mark';
import Link from 'next/link';
import { FlywheelFit } from './figures';
import { Picker } from './picker';
import { Wall } from './wall';
import type { Live } from './scene';

const HATE = ['I hate debugging', 'I hate tuning autos', 'I hate CADing the same pulley again'];
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

const REPO = 'https://github.com/DarrenChan99/KSuite';

/** The opening. The name and the sentence are there from the first paint. The conversation plays beside them, then leaves the robot alone. */
function Opening({ open }: { open: boolean }) {
  const [n, set] = useState(0);
  useEffect(() => {
    if (reduced()) { set(5); return; }
    const at = [350, 1150, 1950, 2900, 3750], t = at.map((ms, i) => setTimeout(() => set(v => Math.max(v, i + 1)), ms));
    const skip = () => { if (scrollY > 40) set(5); }; skip(); addEventListener('scroll', skip, { passive: true });
    return () => { t.forEach(clearTimeout); removeEventListener('scroll', skip); };
  }, []);
  return <div className={'opening' + (n >= 5 ? ' settled' : '')}>
    <div className="talk" aria-hidden={n < 5 ? undefined : true}>{HATE.map((h, i) => <p key={h} className={'say' + (n > i ? ' in' : '')}>{h}</p>)}<p className={'say us typing' + (n === 3 ? ' in' : '')} aria-hidden="true"><i /><i /><i /></p><p className={'say us' + (n >= 4 ? ' in' : '')}>K</p></div>
    <div className="intro"><h1>K.</h1><p>Open tools and tested methods for FTC teams.</p><div className="row"><a className="btn main" href="#tools">See what it does</a>{open ? <Link className="btn" href="/library">Open K Library</Link> : <a className="btn" href={REPO}>See the code</a>}</div></div>
  </div>;
}

function Chapter({ id, hate, name, children, status, link, extra }: { id: string; hate: string; name: string; children: ReactNode; status: string; link?: ReactNode; extra?: ReactNode }) {
  const ref = useRef<HTMLElement>(null), [on, set] = useState(false);
  useEffect(() => { const o = new IntersectionObserver(es => set(es[es.length - 1].isIntersecting), /* a fast scroll queues several; the last is true now */ { rootMargin: '-38% 0px -38% 0px' }); o.observe(ref.current!); return () => o.disconnect(); }, []);
  return <section id={id} ref={ref} className={'chapter' + (on ? ' on' : '')}><div className="words"><p className="say in small">{hate}</p><h2>{name}</h2><p className="body">{children}</p>{extra}<p className="state">{status}</p>{link}</div></section>;
}

const LOAD = ['Arrives next to the running code, never on top of it', 'Signature and every byte checked', 'Swaps in when no OpMode is running', 'The last good build stays, in case this one fails'];

export function Home({ pages, model }: { pages: string[]; model: boolean }) {
  const open = pages.some(p => p !== '/library'); // a public build has no pages until one is marked ready
  const canvas = useRef<HTMLCanvasElement>(null), stage = useRef<HTMLDivElement>(null), teeth = useRef<HTMLElement>(null), dia = useRef<HTMLElement>(null), bar = useRef<HTMLElement>(null), steps = useRef<HTMLOListElement>(null), frame = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false), [no3d, setNo3d] = useState(false), [size, setSize] = useState({ s: 1, w: 1360 });
  useEffect(() => {
    let scene: ReturnType<typeof import('./scene')['createScene']> | undefined, gone = false, off = () => {};
    import('./scene').then(({ createScene }) => {
      if (gone) return;
      const start = () => { scene = createScene(canvas.current!, reduced(), model); scene.live(show); };
      const el = stage.current!, chapters = [...el.querySelectorAll<HTMLElement>('.opening-wrap, .chapter')];
      // 0 to 4: which chapter is in the middle of the screen, with fractions between.
      const where = () => { const mid = innerHeight / 2, c = chapters.map(x => { const b = x.getBoundingClientRect(); return b.top + b.height / 2; }); let k = 0; while (k < c.length - 1 && c[k + 1] < mid) k++; const next = c[k + 1]; return next == null || c[0] > mid ? k : k + Math.max(0, (mid - c[k]) / (next - c[k])); };
      let k = 0, w = innerWidth, inside = false;
      const move = () => {
        // Turning a phone changes every height. Go back to the same moment, not the same pixel.
        if (innerWidth !== w) { w = innerWidth; if (inside) { const i = Math.min(3, Math.floor(k)), c = [i, i + 1].map(n => { const b = chapters[n].getBoundingClientRect(); return b.top + b.height / 2; }); scrollBy({ top: c[0] + (c[1] - c[0]) * (k - i) - innerHeight / 2, behavior: 'instant' }); } }
        const end = el.getBoundingClientRect().bottom; k = where(); inside = k > 0 && end > innerHeight / 2; scene!.to(k); scene!.run(end > 0);
      };
      let lt = 0, ls = -1;
      const show = (l: Live) => {
        if (l.teeth !== lt) { lt = l.teeth; teeth.current!.textContent = String(lt); dia.current!.textContent = (lt * 5 / Math.PI).toFixed(2); }
        bar.current!.style.transform = `scaleX(${l.auto})`;
        const s = l.load < 0.05 ? -1 : l.load < 0.32 ? 0 : l.load < 0.72 ? 1 : l.load < 0.98 ? 2 : 3; if (s !== ls) { ls = s; [...steps.current!.children].forEach((c, i) => c.classList.toggle('lit', i <= s)); }
      };
      try { start(); } catch { setNo3d(true); return; }
      // The browser can drop the graphics context, mostly on phones. Build the scene again when it comes back.
      const lost = (e: Event) => { e.preventDefault(); scene!.dispose(); }, again = () => { try { start(); } catch { setNo3d(true); return; } scene!.jump(where()); move(); };
      scene!.jump(where()); move(); const c = canvas.current!; c.addEventListener('webglcontextlost', lost); c.addEventListener('webglcontextrestored', again); addEventListener('scroll', move, { passive: true }); addEventListener('resize', move);
      off = () => { c.removeEventListener('webglcontextlost', lost); c.removeEventListener('webglcontextrestored', again); removeEventListener('scroll', move); removeEventListener('resize', move); };
    }).catch(() => { if (!gone) setNo3d(true); });
    const o = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { setNear(true); o.disconnect(); } }, { rootMargin: '800px' }); o.observe(frame.current!);
    const fit = () => { const w = frame.current!.clientWidth; setSize(w > 700 ? { s: w / 1360, w: 1360 } : { s: 1, w }); }; fit(); addEventListener('resize', fit);
    return () => { gone = true; off(); o.disconnect(); removeEventListener('resize', fit); scene?.dispose(); };
  }, []);
  return <main className={'home' + (no3d ? ' no3d' : '')}>
    <div className="stage" ref={stage} id="top">
      <div className="navhold"><nav className="nav"><a href="#top" className="mark"><Mark of="suite" size={19} />K Suite</a><span><a href="#tools">Tools</a><a href="#autos">Autos</a><a href="#load">Load</a><a href="#dash">Dash</a></span><div className="ends">{open ? <Link href="/library">Library</Link> : <a href="#library">Library</a>}<Link href="/docs">Guides</Link></div></nav></div>
      <div className="pin"><canvas ref={canvas} aria-hidden="true" /></div>
      <div className="opening-wrap"><Opening open={open} /></div>
      <Chapter id="tools" hate="I hate CADing the same pulley again" name="K Tools" status="Works in Fusion. Its newest features still need a test there." extra={<p className="read"><b><span ref={teeth}>20</span> teeth</b><b><span ref={dia}>31.83</span> mm pitch diameter</b></p>} link={<a className="more" href="https://github.com/DarrenChan99/KTools">Get it on GitHub</a>}>Thirteen buttons for the parts you draw over and over. Type the numbers, check the preview, press OK.</Chapter>
      <Chapter id="autos" hate="I hate tuning autos" name="K Autos" status="Exports Kalipso's code today. Not other teams' yet." extra={<div className="track"><i ref={bar} /></div>} link={<a className="more" href="https://github.com/DarrenChan99/KAutos">See it on GitHub</a>}>Draw the route, watch it drive against the clock, then export the Java.</Chapter>
      <Chapter id="load" hate="Is this even the new code?" name="K Load" status="Tested on a laptop. Not run on a Control Hub yet." extra={<ol className="steps" ref={steps}>{LOAD.map(l => <li key={l}>{l}</li>)}</ol>}>New code on the robot in seconds, and a bad upload can't take the robot down with it.</Chapter>
      <Chapter id="dash" hate="Why is it doing that" name="K Dash" status="Tested on a simulated robot. Not run on a Control Hub yet. The floating panels are a picture of the idea, not a feature.">See every number while it happens. Change a constant and watch the line move.</Chapter>
    </div>
    <section className="live"><div className="wide" ref={frame} style={{ height: size.s < 1 || size.w === 1360 ? 800 * size.s : 720 }}>{near && <iframe title="K Dash, running on a simulated robot" src="/dash-demo/index.html?demo" style={{ width: size.w, height: size.w === 1360 ? 800 : 720, transform: `scale(${size.s})` }} />}</div>
      <div className="under"><p><b>This one is live.</b> Set kS to 0.176 and watch most of the gap close.</p><p><b>Only your constants.</b> K Dash reads your code and shows the ones the running OpMode uses.</p><p><b>Bring your own agent.</b> It reads what you see and suggests a change. You press Apply.</p></div></section>
    <section className={open ? 'lib many' : 'lib'} id="library"><div className="lt"><h2>K Library</h2>{open ? <><p>How we solve the hard parts, with the log that proves it. Every figure moves, so you can try the idea before you write the code.</p><Link className="btn main" href="/library">Open the library</Link></>
      : <><p>Not open yet. A page goes up once it has been tested on a robot and a person has checked it. None have so far.</p><p>Here is one of its figures. Drag the line. Those dots are our real flywheel.</p></>}</div>{open ? <Wall pages={pages} /> : <FlywheelFit />}</section>
    <Picker pages={pages} />
    <footer className="foot"><span>Made by Kalipso Robotics, FTC 23346</span><a href={REPO}>GitHub</a><span>Not affiliated with FIRST</span></footer>
  </main>;
}
