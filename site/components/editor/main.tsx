import { createRoot } from 'react-dom/client';
import 'katex/dist/katex.min.css';
import '../../app/global.css';
import { App } from './app';
import { disk } from './store';
createRoot(document.getElementById('root')!).render(<App store={disk} view={p => `/view?page=${p}`} />);
