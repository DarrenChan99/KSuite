import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { GeistSans } from 'geist/font/sans';
import { GeistMono } from 'geist/font/mono';
import { RootProvider } from 'fumadocs-ui/provider/next';
import SearchDialog from '@/components/search';
import 'katex/dist/katex.min.css';
import './global.css';

export const metadata: Metadata = {
  title: { default: 'K Suite', template: '%s | K Suite' },
  icons: { icon: '/logos/k-suite-tile.svg' },
  description: 'Open tools and tested methods for FTC teams and their agents, by Kalipso Robotics 23346.',
};
export const viewport: Viewport = { themeColor: '#191919', viewportFit: 'cover' };

export default function Layout({ children }: { children: ReactNode }) {
  return <html lang="en" className={`${GeistSans.variable} ${GeistMono.variable} dark`} suppressHydrationWarning><body>
    <RootProvider theme={{ enabled: false }} search={{ SearchDialog }}>{children}</RootProvider>
  </body></html>;
}
