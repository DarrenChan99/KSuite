'use client';
import { useEffect, useState, type ReactNode } from 'react';
import type { Folder as Node } from 'fumadocs-core/page-tree';
import { useTreePath } from 'fumadocs-ui/contexts/tree';
import { ChevronRight } from 'lucide-react';

/** A sidebar topic or subtopic. Only the ones holding the page you're on are open; going elsewhere folds them again. */
export function Folder({ item, children }: { item: Node; children: ReactNode }) {
  const on = useTreePath().includes(item), [open, set] = useState(on);
  useEffect(() => set(on), [on]);
  return <div className="fold" data-on={on || undefined}><button type="button" aria-expanded={open} onClick={() => set(!open)}>{item.icon}<span>{item.name}</span><ChevronRight aria-hidden /></button><div hidden={!open}>{children}</div></div>;
}
