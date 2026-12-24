import type { ReactNode } from 'react';
/** A gap for a person to fill. The facts inside are true and sourced. The sentence is yours. `npm run check` won't let a ready page keep one. */
export function Write({ about, children }: { about: string; children?: ReactNode }) {
  return <aside className="write"><b>Ken writes: {about}</b>{children}</aside>;
}
