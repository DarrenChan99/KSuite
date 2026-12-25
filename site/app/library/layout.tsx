import type { ReactNode } from 'react';
import { DocsLayout } from 'fumadocs-ui/layouts/docs';
import { pageTree } from '@/lib/source';
import { Mark } from '@/components/mark';
import { Folder } from '@/components/folder';

export const metadata = { icons: { icon: '/logos/k-library-tile.svg' } };

export default function Layout({ children }: { children: ReactNode }) {
  return <DocsLayout tree={pageTree()} sidebar={{ components: { Folder } }} nav={{ title: <b className="lib-logo"><Mark of="library" />K Library</b> }} themeSwitch={{ enabled: false }} links={[{ text: 'K Suite', url: '/' }, { text: 'Tool guides', url: '/docs' }]}>{children}</DocsLayout>;
}
