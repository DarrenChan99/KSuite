'use client';
import { useState } from 'react';
import Link from 'next/link';
import { CopyToAgent } from './copy-to-agent';

type P = { say: string; first: string; checks: [string, string][]; why: string; page?: string };
/** Three checks for each problem, cheapest first. Numbers come from Kalipso's logs. */
const PROBLEMS: P[] = [
  { say: 'My auto works at home and misses at events', first: 'Check these before you touch the code', checks: [['Battery', 'Start every run on a full battery. Write the voltage down before and after.'], ['Start position', 'Use a printed corner to place the robot the same way each time.'], ['Distance', 'Push the robot 2 meters straight by hand. The screen should say 2 meters.']], why: 'One of our runs fell to 7.57 V. An auto timed on a full battery runs late at that voltage.', page: '/library/odometry' },
  { say: 'My robot jumps to the wrong place', first: 'Find the exact moment, then look one line earlier', checks: [['A reset', 'Did somebody press a reset button? It can send the robot to the wrong corner.'], ['A bad reading', 'Search the log for "CRC" or "Error communicating".'], ['A camera fix', 'Did the camera move the position by more than it should?']], why: 'A corner reset moved our robot 3.1 meters in one loop. It took 1.8 seconds to correct.', page: '/library/sensors' },
  { say: 'My shooter speed is off', first: 'Measure friction before you tune anything else', checks: [['Wheel and guard', 'Spin it by hand with the robot off. It should turn freely. Then put the guard on.'], ['kS and kV', 'Hold a few steady powers, write down the speeds, and fit a line.'], ['kP last', 'Raise it only until the error stops shrinking.']], why: 'Error at 15 RPS went from 0.97 to 0.10 on our wheel. One run, no balls.', page: '/library/flywheel' },
  { say: 'My robot disconnects', first: 'Check wires before Wi-Fi', checks: [['Power', 'With the wheels off the ground, gently wiggle the battery and hub plugs. Any flicker is your answer.'], ['Battery under load', 'A battery can look full and still drop when every motor starts.'], ['The last lines', 'Save the log right away. The last few lines before silence matter most.']], why: 'We have not tested these on a real failure yet.' },
  { say: "My new code didn't load", first: 'Prove which code is running', checks: [['Show a build time', 'Print it on the Driver Station when the robot starts.'], ['Compare', 'If the time is old, the robot runs old code. Stop debugging and load again.'], ['Restart', 'Restart the robot app once, then check the time again.']], why: 'It is easy to spend an hour fixing a bug you already fixed on the laptop.' },
];

export function Picker({ pages }: { pages: string[] }) {
  const [i, set] = useState<number | null>(null), p = i == null ? null : PROBLEMS[i];
  return <section className="pick" id="help">
    <p className="say in">You've got a robot problem?</p><p className="say us in">K. Which one?</p>
    <div className="asks" role="group" aria-label="Pick a problem">{PROBLEMS.map((x, k) => <button key={x.say} aria-pressed={i === k} onClick={() => set(k)}>{x.say}</button>)}</div>
    <div aria-live="polite">{p && <div className="answer" key={i}><h2>{p.first}</h2><ol>{p.checks.map(([a, b]) => <li key={a}><b>{a}</b><span>{b}</span></li>)}</ol><p>{p.why}</p>
      <div className="row"><CopyToAgent text={`My FTC robot problem: ${p.say}.\n\nK Suite says to check these first, in order:\n${p.checks.map(([a, b], n) => `${n + 1}. ${a}: ${b}`).join('\n')}\n\nAsk me what I found for each one before you suggest a cause. Say what you know and what you're guessing. Don't start the robot.`} />{p.page && pages.includes(p.page) && <Link className="btn" href={p.page}>Read the full page</Link>}</div></div>}</div>
  </section>;
}
