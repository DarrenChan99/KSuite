import { S, show, used } from './store';
import { compact, isProblem } from '../../agent/logs.mjs';

const runLogs = () => S.logs.filter(l => l.t >= S.logFrom && l.t <= S.logTo);

/** The first line, and what was changed by hand. Sent with each question to a connected agent, which can read the rest itself. */
export function brief() {
  const c = S.constants.filter(c => used(c) && c.value !== c.start), bad = compact(runLogs().filter(isProblem), { budget: 1200 });
  return [`K Dash, ${S.robot}. OpMode: ${S.op || 'none'} (${S.phase}). Battery: ${volts()}.`,
    ...(c.length ? ['Changed from the code:', ...c.map(c => `- ${c.id} = ${show(c.value)} (was ${show(c.start)})`)] : []),
    ...(bad.text ? ['Problems in the log:', bad.text] : [])].join('\n');
}
const volts = () => S.battery == null ? 'unknown' : S.battery.toFixed(2) + ' V';
