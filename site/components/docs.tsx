'use client';
import { useEffect, useRef, type ReactNode } from 'react';

export const Note = ({ children }: { children: ReactNode }) => <div className="docs-note" role="note">{children}</div>;

/** A screenshot of the real tool. The link opens it full size, which matters on a phone. */
export const Shot = ({ src, alt, children }: { src: string; alt: string; children?: ReactNode }) =>
  <figure className="docs-fig not-prose"><a href={src}><img src={src} alt={alt} loading="lazy" /></a><figcaption>{children}</figcaption></figure>;

/** A short silent recording. It loops by itself, has controls, and stays still for readers who ask for less motion. */
export function Clip({ src, poster, alt, children }: { src: string; poster: string; alt: string; children?: ReactNode }) {
  const v = useRef<HTMLVideoElement>(null);
  useEffect(() => { if (!matchMedia('(prefers-reduced-motion: reduce)').matches) v.current!.play().catch(() => {}); }, []);
  return <figure className="docs-fig not-prose"><video ref={v} src={src} poster={poster} muted loop playsInline controls preload="none" aria-label={alt} /><figcaption>{children}</figcaption></figure>;
}
