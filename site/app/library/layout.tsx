import type { ReactNode } from 'react';
import { DocsLayout } from 'fumadocs-ui/layouts/docs';
import { source } from '@/lib/source';
import { Mark } from '@/components/mark';

export const metadata = { icons: { icon: '/logos/k-library-tile.svg' } };

export default function Layout({ children }: { children: ReactNode }) {
  return <DocsLayout tree={source.getPageTree()} nav={{ title: <b className="lib-logo"><Mark of="library" />K Library</b> }} themeSwitch={{ enabled: false }} links={[{ text: 'K Suite', url: '/' }]}>{children}</DocsLayout>;
}
