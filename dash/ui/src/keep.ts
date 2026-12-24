import type { Run } from './store';

/** Saved runs in this browser, separate for each robot name. Everything here may fail (private window, full disk), and the page works without it. */
export const MOST = 12;
let db: Promise<IDBDatabase> | null = null, ready: IDBDatabase | null = null;
const open = () => db ??= new Promise((ok, no) => {
  const r = indexedDB.open('k-dash', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('runs');
  r.onsuccess = () => { ready = r.result; ready.onversionchange = () => { ready?.close(); ready = db = null; }; ok(ready); };
  r.onerror = () => no(r.error); r.onblocked = () => no(new Error('blocked'));
});
const all = (robot: string) => IDBKeyRange.bound([robot], [robot, []]);
const key = (robot: string, r: Run) => [robot, r.wall];

/** One transaction. It resolves when the browser says the data is really stored. */
async function run<T>(mode: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T> | void): Promise<T | undefined> {
  const tx = (await open()).transaction('runs', mode); let r: IDBRequest<T> | void;
  return new Promise((ok, no) => { tx.oncomplete = () => ok(r ? r.result : undefined); tx.onabort = () => no(tx.error); try { r = f(tx.objectStore('runs')); } catch (e) { no(e); } });
}

export const load = async (robot: string): Promise<Run[]> => ((await run('readonly', s => s.getAll(all(robot)) as IDBRequest<Run[]>)) ?? []).sort((a, b) => b.wall - a.wall);
export const drop = (robot: string, r: Run) => run('readwrite', s => { s.delete(key(robot, r)); });

/** Keeps the newest runs. Two pages open on one robot save the same run once. A full browser gives up its oldest run to make room. */
export async function save(robot: string, r: Run, trim = true) {
  for (let tries = 0; ; tries++) try {
    return await run('readwrite', s => {
      const q = s.getAllKeys(all(robot)); q.onsuccess = () => {
        const keys = q.result as [string, number][], twin = keys.find(k => Math.abs(k[1] - r.wall) < 2000);
        if (twin) r.wall = twin[1]; else keys.push([robot, r.wall]);
        try { s.put(r, key(robot, r)); } catch { s.transaction.abort(); return; }
        if (trim) for (const k of keys.sort((a, b) => a[1] - b[1]).slice(0, -MOST)) s.delete(k);
      };
    });
  } catch (e) {
    if (tries >= MOST || (e as DOMException)?.name !== 'QuotaExceededError') throw e;
    await run('readwrite', s => { const q = s.getAllKeys(all(robot)); q.onsuccess = () => { const old = (q.result as [string, number][]).filter(k => k[1] !== r.wall)[0]; if (old) s.delete(old); }; });
  }
}

/** For a page that is closing: one write, no waiting. */
export function rush(robot: string, r: Run) { try { ready?.transaction('runs', 'readwrite').objectStore('runs').put(r, key(robot, r)); } catch { /* The robot still has the last samples. */ } }
