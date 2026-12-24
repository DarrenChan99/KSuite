import { existsSync } from 'node:fs';
import { Home } from '@/components/home';
import { source } from '@/lib/source';
import './home.css';
/** robot.glb is private and often missing. Without it the scene draws a plain robot instead of asking for a file that isn't there. */
const model = existsSync('public/robot.glb');
export default function Page() { return <Home pages={source.getPages().map(p => p.url)} model={model} />; }
