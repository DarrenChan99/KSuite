import type { ReactNode } from 'react';
import { DocsLayout } from 'fumadocs-ui/layouts/docs';
import { source } from '@/lib/source';

export default function Layout({ children }: { children: ReactNode }) {
  return <DocsLayout tree={source.getPageTree()} nav={{ title: <b className="lib-logo">K Library</b> }} themeSwitch={{ enabled: false }} links={[{ text: 'K Suite', url: '/' }]}>{children}</DocsLayout>;
}
