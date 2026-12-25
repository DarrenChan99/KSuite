'use client';
import { useState } from 'react';
import Link from 'next/link';
import { CopyToAgent } from './copy-to-agent';
import { PROBLEMS } from '@/lib/problems.mjs';

/** The five shown here. Search knows these and the rest, from the same list. Numbers come from Kalipso's logs. */
const HOME = PROBLEMS.filter(p => p.home).map(p => ({ say: p.say, first: p.first!, why: p.why!, checks: p.causes.map(([a, b]) => [a, b]), page: p.page && `/library/${p.page}` }));

export function Picker({ pages }: { pages: string[] }) {
  const [i, set] = useState<number | null>(null), p = i == null ? null : HOME[i];
  return <section className="pick" id="help">
    <p className="say in">You've got a robot problem?</p><p className="say us in">K. Which one?</p>
    <div className="asks" role="group" aria-label="Pick a problem">{HOME.map((x, k) => <button key={x.say} aria-pressed={i === k} onClick={() => set(k)}>{x.say}</button>)}</div>
    <div aria-live="polite">{p && <div className="answer" key={i}><h2>{p.first}</h2><ol>{p.checks.map(([a, b]) => <li key={a}><b>{a}</b><span>{b}</span></li>)}</ol><p>{p.why}</p>
      <div className="row"><CopyToAgent text={`My FTC robot problem: ${p.say}.\n\nK Suite says to check these first, in order:\n${p.checks.map(([a, b], n) => `${n + 1}. ${a}: ${b}`).join('\n')}\n\nAsk me what I found for each one before you suggest a cause. Say what you know and what you're guessing. Don't start the robot.`} />{p.page && pages.includes(p.page) && <Link className="btn" href={p.page}>Read the full page</Link>}</div></div>}</div>
  </section>;
}
