import Link from 'next/link';
import { iconFor, shortFor, slugOf, source } from '@/lib/source';
import ideas from '@/lib/ideas.json';
import { Icon, type IconName } from './icons';
import { RobotFront, type Leaf } from './robot-front';

/** The library's front page. */
export function Pages() {
  const leaves: Record<string, Leaf> = Object.fromEntries(source.getPages().filter(p => p.slugs.length).map(p => [slugOf(p), { slug: slugOf(p), url: p.url, short: String(shortFor(p)), title: String(p.data.title), icon: iconFor(p) }]));
  if (!Object.keys(leaves).length) return <><p>No page is ready yet. A page goes up once it has been tested on a robot and a person has checked it.</p><p><Link href="/">Back to K Suite</Link></p></>;
  return <RobotFront leaves={leaves}><Ideas /></RobotFront>;
}

/** Pages nobody has written yet, from lib/ideas.json. Folded away, and the public build leaves them out. */
function Ideas() {
  if (process.env.PUBLIC) return null;
  return <details className="ideas"><summary>Page ideas, not written yet ({ideas.length})</summary><p>Start one with <code>npm run page</code> and its title. The icon, the question and the drawing idea come filled in.</p>
    <ul>{ideas.map(i => <li key={i.title}><Icon name={i.icon as IconName} /><b>{i.title}</b><span>{i.asks} Needs: {i.needs}</span></li>)}</ul></details>;
}
