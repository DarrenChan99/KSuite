import { Children, Fragment, isValidElement, type ReactElement, type ReactNode } from 'react';
import Link from 'next/link';
import defaults from 'fumadocs-ui/mdx';
import { FAULTS } from '@/lib/faults.mjs';
import { iconFor, shortFor, slugOf, source } from '@/lib/source';
import { Icon } from './icons';
import { LiftNotes } from './lift-notes';
import { Wired } from './wires';

type El = ReactElement<{ children?: ReactNode; id?: string }>;
type Part = { heading: El; id: string; body: El[] };
const kids = (n: ReactNode) => Children.toArray(n).filter(isValidElement) as El[];
const rowsIn = (n: ReactNode): El[] => kids(n).flatMap(e => e.type === 'tr' ? [e] : rowsIn(e.props.children));
const textOf = (n: ReactNode): string => Children.toArray(n).map(c => typeof c === 'string' || typeof c === 'number' ? String(c) : isValidElement(c) ? textOf((c as El).props.children) : '').join('');
const is = (e: El, tag: 'h2' | 'table') => e.type === tag || e.type === (defaults as Record<string, unknown>)[tag];

export const isFault = (slug: string) => slug in FAULTS;

/** Draws a page about a fault as branches: the symptom, its causes with their tests, and where each is explained. Everything else on the page follows, word for word.
 *  Give it to the page's Body as `wrapper`. If the page no longer starts with its table of causes, the page is shown as it is. */
export const faultLayout = (slug: string) => function Fault({ children }: { children?: ReactNode }) {
  // MDX hands over one component that makes the page. Run it, to get at the pieces.
  const made = children as El, whole = typeof made.type === 'function' ? (made.type as (p: unknown) => El)(made.props) : made;
  const intro: El[] = [], parts: Part[] = [];
  for (const e of kids(whole.props.children)) if (is(e, 'h2')) parts.push({ heading: e, id: e.props.id ?? '', body: [] }); else (parts.at(-1)?.body ?? intro).push(e);
  const at = intro.findIndex(e => is(e, 'table')), rows = at < 0 ? [] : rowsIn(intro[at].props.children).map(r => kids(r.props.children).map(c => c.props.children));
  if (rows.length < 2) return <>{children}</>;
  const [[order, test], ...causes] = rows, where = new Map(FAULTS[slug]);

  const leaf = (to: string | undefined, id: string) => {
    if (!to) return null;
    if (to[0] === '#') { const p = parts.find(q => `#${q.id}` === to); return p && <a className="twig" id={id} href={to}><span>On this page</span><b>{textOf(p.heading.props.children)}</b></a>; }
    const [name, hash] = to.split('#'), page = source.getPage([name]);
    return page && <Link className="twig" id={id} href={page.url + (hash ? `#${hash}` : '')} title={page.data.title}><Icon name={iconFor(page)} page={slugOf(page)} /><b>{shortFor(page)}</b></Link>;
  };
  const find = (id: string) => parts.find(p => p.id === id), [measure, spring, hold, math] = ['measure-it-yourself', 'counterbalance', 'how-you-know-it-worked', 'the-math'].map(find);
  const last = parts.filter(p => p.id === 'read-next' || p.id === 'sources'), pinned = slug === 'falling-lift' && measure && spring && hold && math ? { measure, spring, hold, math } : undefined;
  const middle = parts.filter(p => !last.includes(p) && !(pinned && [measure, spring, hold].includes(p)));
  const show = (p: Part) => <section key={p.id}>{p.heading}{p.id === 'the-math' && pinned ? p.body.slice(0, 2) : p.body}</section>;
  const pin = (p: Part) => ({ heading: p.heading, name: textOf(p.heading.props.children), body: <>{p.body}</> });
  return <div className="fault">
    <Wired className="fork" pairs={causes.flatMap((_, i): [string, string][] => [['symptom', `cause-${i + 1}`], [`cause-${i + 1}`, `leaf-${i + 1}`]])}>
      <div className="root" id="symptom">{intro.slice(0, at)}</div>
      <div className="causes"><p className="order">{order}</p><ol>{causes.map(([cause, how], i) => <li key={i}><div className="cause" id={`cause-${i + 1}`}><b><i aria-hidden>{i + 1}</i>{cause}</b><p><span>{test}</span>{how}</p></div>{leaf(where.get(textOf(cause).trim()), `leaf-${i + 1}`)}</li>)}</ol></div>
    </Wired>
    {pinned && <LiftNotes notes={{ measure: pin(pinned.measure), spring: pin(pinned.spring), hold: pin(pinned.hold), gears: { heading: <Fragment />, name: 'Gearbox', body: <>{pinned.math.body.slice(2)}</> } }} />}
    <div className="rest"><section>{intro.slice(at + 1)}</section>{middle.map(show)}</div>
    <div className="last">{last.map(show)}</div>
  </div>;
};
