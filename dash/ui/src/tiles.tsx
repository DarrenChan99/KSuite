import { lazy, Suspense, type ComponentType, type LazyExoticComponent } from 'react';
import { Map as MapIcon, MessageSquareText, Video, Crosshair, type LucideIcon } from 'lucide-react';

/**
 * Everything the Add menu can put in the grid, besides graphs. Each one loads when it is first opened, so the page stays small on the hub's Wi-Fi.
 * To add one: a file in tiles/ with a default export, and a line here. The key is saved in people's layouts, so don't rename it.
 */
export const TILES: Record<string, { name: string; icon: LucideIcon; view: LazyExoticComponent<ComponentType> }> = {
  field: { name: 'Field', icon: MapIcon, view: lazy(() => import('./tiles/Field')) },
  telemetry: { name: 'Telemetry', icon: MessageSquareText, view: lazy(() => import('./tiles/Telemetry')) },
  camera: { name: 'Camera', icon: Video, view: lazy(() => import('./tiles/Camera')) },
  limelight: { name: 'Limelight', icon: Crosshair, view: lazy(() => import('./tiles/Limelight')) },
};
export const tileViews = Object.fromEntries(Object.entries(TILES).map(([id, { view: View }]) => [id, () => <Suspense fallback={null}><View /></Suspense>]));
