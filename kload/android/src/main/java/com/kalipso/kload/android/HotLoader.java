package com.kalipso.kload.android;

import com.kalipso.kload.HotNames;
import dalvik.system.DexClassLoader;

/** Takes hot classes only from the bundle and everything else only from the installed app. */
final class HotLoader extends DexClassLoader {
    private final HotNames names;

    HotLoader(String jar, String cache, ClassLoader app, HotNames names) {
        super(jar, cache, null, app);
        this.names = names;
    }

    @Override
    protected Class<?> loadClass(String name, boolean resolve) throws ClassNotFoundException {
        if (!names.isHot(name)) return getParent().loadClass(name);
        synchronized (this) {
            Class<?> c = findLoadedClass(name);
            if (c != null) return c;
            try {
                return findClass(name);
            } catch (ClassNotFoundException e) {
                // The build makes R, so it is never in the bundle. An R the team wrote itself is, and wins.
                if (!name.matches(".*\\.R(\\$[^.]*)?")) throw e;
                return getParent().loadClass(name);
            }
        }
    }
}
