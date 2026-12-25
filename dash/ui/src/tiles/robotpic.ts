/** A team's picture of their robot from above. It stays in this browser: scaled down, in localStorage, and never sent anywhere. */
const KEY = 'k-dash-field-picture', MOST = 10e6, SIDE = 512, KINDS = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'];

export const stored = () => { try { const u = localStorage.getItem(KEY); return u?.startsWith('data:image/png;base64,') ? u : null; } catch { return null; } };
export const forget = () => { try { localStorage.removeItem(KEY); } catch { /* Nothing was kept. */ } };

/** Checks, decodes and shrinks the file. `kept` is false when the browser won't store it. Throws words for the person. */
export async function take(file: File): Promise<{ url: string; kept: boolean }> {
  if (!KINDS.includes(file.type)) throw new Error('Pick a PNG, JPEG, WebP or GIF picture.');
  if (file.size > MOST) throw new Error('That file is over 10 MB.');
  const bad = new Error('That file is not a picture this browser can read.');
  const b = await createImageBitmap(file).catch(() => { throw bad; });
  if (!b.width || !b.height || b.width > 8192 || b.height > 8192) throw new Error('That picture is over 8192 pixels wide or tall.');
  const k = Math.min(1, SIDE / Math.max(b.width, b.height)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(b.width * k)); c.height = Math.max(1, Math.round(b.height * k));
  c.getContext('2d')!.drawImage(b, 0, 0, c.width, c.height); b.close();
  const url = c.toDataURL('image/png');
  try { localStorage.setItem(KEY, url); return { url, kept: true }; } catch { return { url, kept: false }; }
}
