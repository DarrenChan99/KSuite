'use client';
import { useState } from 'react';
import { Copy, Check } from 'lucide-react';

export function CopyToAgent({ url, text }: { url?: string; text?: string }) {
  const [s, set] = useState<'idle' | 'done' | 'fail'>('idle');
  return <button className="k-copy tight" style={{ '--h': '40px' } as any} onClick={async () => {
    try { const t = text ?? await fetch(url!).then(r => { if (!r.ok) throw 0; return r.text(); }); await navigator.clipboard.writeText(t as string); set('done'); } catch { set('fail'); }
    setTimeout(() => set('idle'), 2200);
  }}><span className="who">{['claude', 'codex', 'gemini'].map(l => <span key={l}><img src={`/logos/${l}.svg`} alt="" /></span>)}</span><span aria-live="polite">{s === 'done' ? 'Copied' : s === 'fail' ? "Couldn't copy" : 'Copy to agent'}</span>{s === 'done' ? <Check className="cp" /> : <Copy className="cp" />}</button>;
}
