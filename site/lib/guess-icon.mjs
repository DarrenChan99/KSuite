import icons from './icons.json' with { type: 'json' };
/** Fills in a page's icon from its title and file name. The longest matching word wins, so "loop time" beats "loop". Set `icon:` on the page to choose another. */
export function guessIcon(/** @type {string} */ text) {
  const t = text.toLowerCase().replace(/-/g, ' ');
  let best = 'page', size = 0;
  for (const [name, words] of Object.entries(icons)) for (const w of words) if (w.length > size && new RegExp(`\\b${w}`).test(t)) { best = name; size = w.length; }
  return best;
}
