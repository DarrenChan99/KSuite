// Written by design/marks.mjs. Change it there.
const ART = {
  suite: <path d="M5 3h4a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM17 3a4 4 0 0 1 0 8a4 4 0 0 1 0-8zM7 13a4 4 0 0 1 0 8a4 4 0 0 1 0-8zM15 13h4a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2h-4a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2z" fill="currentColor" />,
  library: <path d="M11 6.200C9 4.700 6 4.200 2.800 4.500v13.300c3.200-.3 6.200.2 8.200 1.700zM13 6.200c2-1.500 5-2 8.200-1.700v13.300c-3.200-.3-6.200.2-8.200 1.700z" fill="currentColor" />,
  dash: <path d="M3 16.500 8.500 9l5 5.500L21 5" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />,
  load: <path d="M12 3v11M7 9.500l5 5 5-5M4 20.500h16" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />,
};
/** An icon in the color of the text beside it. */
export const Mark = ({ of, size = 20 }: { of: keyof typeof ART; size?: number }) => <svg className="k-mark" width={size} height={size} viewBox="0 0 24 24" aria-hidden>{ART[of]}</svg>;
