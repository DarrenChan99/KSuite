import type { ReactNode } from 'react';
import { DocsLayout } from 'fumadocs-ui/layouts/docs';
import { docsSource } from '@/lib/docs-source';
import { Mark } from '@/components/mark';
import './docs.css';

export default function Layout({ children }: { children: ReactNode }) {
  return <DocsLayout tree={docsSource.getPageTree()} nav={{ title: <b className="lib-logo"><Mark of="suite" />K Suite Docs</b>, url: '/docs' }} themeSwitch={{ enabled: false }} links={[{ text: 'K Suite', url: '/' }, { text: 'K Library', url: '/library' }]}>{children}</DocsLayout>;
}
