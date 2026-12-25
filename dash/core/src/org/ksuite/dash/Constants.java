package org.ksuite.dash;

import java.lang.reflect.*;
import java.util.*;

/** Every live value: public static non-final fields of tunable classes, plus public fields and array elements inside them. */
final class Constants {
    /**
     * Where a value lives: a static field, a field of an object, or one place in an array.
     * It looks the object up again every time. Code can replace it with "PID = new PID(...)", and a change must reach the new one.
     */
    private static final class Place {
        final Place up; final Field field; final int index;
        Place(Place up, Field field, int index) { this.up = up; this.field = field; this.index = index; }
        private Object holder() throws IllegalAccessException {
            if (up == null) return null;
            Object h = up.get();
            if (h == null || (field == null ? index >= Array.getLength(h) : !field.getDeclaringClass().isInstance(h))) throw new IllegalStateException("The code replaced the object this value was in");
            return h;
        }
        Object get() throws IllegalAccessException { Object h = holder(); return field == null ? Array.get(h, index) : field.get(h); }
        void set(Object v) throws IllegalAccessException { Object h = holder(); if (field == null) Array.set(h, index, v); else field.set(h, v); }
    }

    static final class Entry {
        final String id, group, owner, type;
        final Object start;
        /** What the pages were last told. */
        volatile Object said;
        private final Place place;
        private final Class<?> t;

        Entry(String id, String group, String owner, Place place, Class<?> declared) throws IllegalAccessException {
            this.id = id; this.group = group; this.owner = owner; this.place = place; t = plain(declared);
            type = t == boolean.class ? "bool" : t == String.class ? "text" : t.isEnum() ? "enum" : t == int.class || t == long.class ? "int" : "num";
            said = start = get();
        }

        Object get() throws IllegalAccessException {
            Object v = place.get();
            // 0.1f as a double is 0.10000000149011612, which is not what anyone typed.
            return v instanceof Enum ? ((Enum<?>) v).name() : v instanceof Float ? (Object) Double.parseDouble(v.toString()) : v;
        }

        /** Throws with a readable reason rather than writing a value of the wrong kind. */
        void set(Object v) throws IllegalAccessException {
            if (type.equals("bool")) { if (!(v instanceof Boolean)) throw bad("true or false"); place.set(v); }
            else if (type.equals("text")) { if (!(v instanceof String)) throw bad("text"); place.set(v); }
            else if (type.equals("enum")) {
                for (Object c : t.getEnumConstants()) if (((Enum<?>) c).name().equals(v)) { place.set(c); return; }
                throw bad("one of " + options());
            } else {
                if (!(v instanceof Number)) throw bad("a number");
                double d = ((Number) v).doubleValue();
                if (Double.isNaN(d) || Double.isInfinite(d)) throw bad("a real number");
                if (type.equals("int")) {
                    if (d != Math.rint(d) || (t == int.class ? d != (int) d : Math.abs(d) >= 0x1p63)) throw bad("a whole number" + (d == Math.rint(d) ? " that fits" : ""));
                    if (t == int.class) place.set((int) d); else place.set((long) d);
                } else if (t == float.class) { if (Float.isInfinite((float) d)) throw bad("a number that fits in a float"); place.set((float) d); }
                else place.set(d);
            }
        }

        List<String> options() {
            if (!type.equals("enum")) return null;
            List<String> o = new ArrayList<>();
            for (Object c : t.getEnumConstants()) o.add(((Enum<?>) c).name());
            return o;
        }

        private IllegalArgumentException bad(String want) { return new IllegalArgumentException(id + " needs " + want); }

        Map<String, Object> json() throws IllegalAccessException {
            return Json.obj("id", id, "group", group, "owner", owner, "name", id.substring(group.length() + 1), "type", type, "java", t.getSimpleName(), "value", get(), "start", start, "options", options());
        }
    }

    private final Map<String, Entry> all = new LinkedHashMap<>();

    synchronized void add(Class<?> c) {
        String group = groupOf(c);
        if (group == null) return;
        for (Entry e : all.values()) if (e.group.equals(group) && !e.owner.startsWith(c.getName() + "#")) { String n = c.getName(); String pack = n.substring(0, Math.max(0, n.lastIndexOf('.'))); group += " (" + pack.substring(pack.lastIndexOf('.') + 1) + ")"; break; }
        for (Field f : c.getFields()) if (Modifier.isStatic(f.getModifiers())) add(group, c.getName() + "#" + f.getName(), group + "." + f.getName(), new Place(null, f, 0), f.getType(), Modifier.isFinal(f.getModifiers()), 0);
    }

    /** Annotations that mean "tune this". FTC Dashboard's and Panels' work too, matched by name so neither has to be installed. */
    static final Set<String> MARKS = new HashSet<>(Arrays.asList("org.ksuite.dash.KTune", "com.acmerobotics.dashboard.config.Config", "com.bylazar.configurables.annotations.Configurable"));

    private static String groupOf(Class<?> c) {
        for (java.lang.annotation.Annotation a : c.getAnnotations()) if (MARKS.contains(a.annotationType().getName())) {
            try { Object v = a.annotationType().getMethod("value").invoke(a); if (v instanceof String && !((String) v).isEmpty()) return (String) v; } catch (ReflectiveOperationException ignored) { /* Panels' has no name */ }
            return c.getSimpleName();
        }
        return null;
    }

    // ponytail: a longer array is a lookup table, not something to tune by hand. Raise this if a team asks.
    private static final int LONGEST = 64;

    private void add(String group, String owner, String id, Place at, Class<?> t, boolean fixed, int depth) {
        if (fixed && isLeaf(t)) return;
        try {
            if (isLeaf(t)) {
                if (all.containsKey(id)) throw new IllegalStateException("Two constants are both called " + id + ". Give one class a name: @KTune(\"...\")");
                all.put(id, new Entry(id, group, owner, at, t));
                return;
            }
            Object v = at.get();
            if (v == null || depth > 3 || t.getName().startsWith("java.")) return;
            if (t.isArray()) { int n = Array.getLength(v); if (n <= LONGEST) for (int i = 0; i < n; i++) add(group, owner, id + "[" + i + "]", new Place(at, null, i), t.getComponentType(), false, depth + 1); return; }
            for (Field g : v.getClass().getFields()) if (!Modifier.isStatic(g.getModifiers())) add(group, owner, id + "." + g.getName(), new Place(at, g, 0), g.getType(), Modifier.isFinal(g.getModifiers()), depth + 1);
        } catch (IllegalAccessException ignored) {
            // The field's class is not public, so it can't be tuned.
        }
    }

    private static final Map<Class<?>, Class<?>> PLAIN = new HashMap<>();
    static { PLAIN.put(Double.class, double.class); PLAIN.put(Float.class, float.class); PLAIN.put(Integer.class, int.class); PLAIN.put(Long.class, long.class); PLAIN.put(Boolean.class, boolean.class); }
    private static Class<?> plain(Class<?> t) { Class<?> p = PLAIN.get(t); return p == null ? t : p; }

    private static boolean isLeaf(Class<?> c) {
        Class<?> t = plain(c);
        return t == double.class || t == float.class || t == int.class || t == long.class || t == boolean.class || t == String.class || t.isEnum();
    }

    /** Values that aren't what the pages were told, because the robot's own code changed them. */
    synchronized List<Entry> moved() {
        List<Entry> l = new ArrayList<>();
        for (Entry e : all.values()) try { if (!Objects.equals(e.get(), e.said)) l.add(e); } catch (IllegalAccessException | IllegalStateException ignored) { }
        return l;
    }

    synchronized Entry get(String id) { return all.get(id); }
    synchronized void clear() { all.clear(); }

    synchronized List<Object> json() {
        List<Object> l = new ArrayList<>();
        for (Entry e : all.values()) try { l.add(e.json()); } catch (IllegalAccessException | IllegalStateException ignored) { }
        return l;
    }
}
