type D = { result?: string; testedOn?: string; date?: string; notTested?: string; stillFails?: string };
const tested = (d: D) => !!(d.result || d.testedOn || d.stillFails);
/** One quiet line under the title. The details are at the end of the page, like in any published reference. */
export function Byline({ d }: { d: D }) {
  if (!d.date && !tested(d)) return null;
  return <p className="byline">{d.date && <span>{d.date}</span>}{tested(d) && <a href="#testing">How this was tested</a>}</p>;
}
export function Testing({ d }: { d: D }) {
  if (!tested(d)) return null;
  const rows = [['Result', d.result], ['Conditions', d.testedOn], ['Not covered', d.notTested], ['Known limits', d.stillFails]].filter(r => r[1]);
  return <section className="testing not-prose" aria-labelledby="testing"><h2 id="testing">Testing</h2><dl>{rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl></section>;
}
