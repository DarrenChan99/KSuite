import { useEffect, useRef } from 'react';
import { S, useStore, last } from '../store';

/** 3.66 m field from above. +x is up and +y is left, like the FTC field frame. */
export default function Field() {
  useStore(); const c = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const el = c.current!, box = el.parentElement!, n = Math.min(box.clientWidth, box.clientHeight) - 16, d = devicePixelRatio; if (n < 40) return;
    el.width = el.height = n * d; el.style.width = el.style.height = n + 'px';
    const g = el.getContext('2d')!, k = n / 3.66, X = (y: number) => n / 2 - y * k, Y = (x: number) => n / 2 - x * k; g.scale(d, d);
    g.fillStyle = '#1f1f1f'; g.fillRect(0, 0, n, n); g.strokeStyle = '#2c2c2c'; for (let i = 0; i <= 6; i++) { const p = i * n / 6; g.beginPath(); g.moveTo(p, 0); g.lineTo(p, n); g.moveTo(0, p); g.lineTo(n, p); g.stroke(); }
    const x = S.cols.get('pose/x'), y = S.cols.get('pose/y'); if (!x || !y) return;
    g.strokeStyle = '#7cc8ff'; g.lineWidth = 2; g.beginPath(); let pen = false;
    for (let i = Math.max(0, x.length - 1500); i < x.length; i++) if (x[i] != null && y[i] != null) { pen ? g.lineTo(X(y[i]!), Y(x[i]!)) : g.moveTo(X(y[i]!), Y(x[i]!)); pen = true; }
    g.stroke();
    const px = last('pose/x'), py = last('pose/y'), h = last('pose/heading') ?? 0; if (px == null || py == null) return;
    g.save(); g.translate(X(py), Y(px)); g.rotate(-h); const s = 0.45 * k; g.fillStyle = '#ededed'; g.beginPath(); g.roundRect(-s / 2, -s / 2, s, s, 5); g.fill(); g.fillStyle = '#191919'; g.beginPath(); g.moveTo(0, -s * 0.34); g.lineTo(s * 0.18, -s * 0.04); g.lineTo(-s * 0.18, -s * 0.04); g.fill(); g.restore();
  });
  return <div className="field"><canvas ref={c} aria-label="Field seen from above" />{last('pose/x') == null && <p className="hint">Call <code>KDash.pose(x, y, heading)</code> to see the robot here.</p>}</div>;
}
