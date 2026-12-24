import { BatteryMedium, BookOpen, Camera, Code2, Crosshair, Lightbulb, Navigation, Radar, Route, ShieldCheck, SlidersHorizontal, Wrench, type LucideIcon } from 'lucide-react';
/** What a section can wear. In meta.json: "---[position]Position---". Lavender, amber and coral are taken: agent, draft, still fails. */
export const SECTIONS: Record<string, [LucideIcon, string]> = {
  control: [SlidersHorizontal, '#93b7dc'], position: [Navigation, '#93c7a4'], trust: [ShieldCheck, '#88c3c4'], vision: [Camera, '#cda3bb'], shooting: [Crosshair, '#b9c087'], paths: [Route, '#9fb0e0'],
  sensors: [Radar, '#86bfae'], power: [BatteryMedium, '#a9c48c'], code: [Code2, '#8fbfd6'], building: [Wrench, '#b3b3ab'], ideas: [Lightbulb, '#c4bd8e'], general: [BookOpen, '#a8a8a8'],
};
export const SectionIcon = ({ of }: { of?: string }) => { const [I, hue] = SECTIONS[of ?? ''] ?? SECTIONS.general; return <I className="k-sec" size={15} style={{ '--hue': hue } as any} aria-hidden />; };
