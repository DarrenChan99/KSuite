package org.ksuite.dash;

import java.lang.reflect.*;
import java.util.*;

/** Every live value: public static non-final fields of tunable classes, plus public fields of objects held in them. */
final class Constants {
    static final class Entry {
        final String id, group, owner, type;
        final Object start;
        private final Field field;
        private final Object holder;

        Entry(String id, String group, String owner, Field field, Object holder) throws IllegalAccessException {
            this.id = id; this.group = group; this.owner = owner; this.field = field; this.holder = holder;
            Class<?> t = field.getType();
            type = t == boolean.class ? "bool" : t == String.class ? "text" : t.isEnum() ? "enum" : t == int.class || t == long.class ? "int" : "num";
            start = get();
        }

        Object get() throws IllegalAccessException {
            Object v = field.get(holder);
            // 0.1f as a double is 0.10000000149011612, which is not what anyone typed.
            return v instanceof Enum ? ((Enum<?>) v).name() : v instanceof Float ? (Object) Double.parseDouble(v.toString()) : v;
        }

        /** Throws with a readable reason rather than writing a value of the wrong kind. */
        void set(Object v) throws IllegalAccessException {
            Class<?> t = field.getType();
            if (type.equals("bool")) { if (!(v instanceof Boolean)) throw bad("true or false"); field.setBoolean(holder, (Boolean) v); }
            else if (type.equals("text")) { if (!(v instanceof String)) throw bad("text"); field.set(holder, v); }
            else if (type.equals("enum")) {
                for (Object c : t.getEnumConstants()) if (((Enum<?>) c).name().equals(v)) { field.set(holder, c); return; }
                throw bad("one of " + options());
            } else {
                if (!(v instanceof Number)) throw bad("a number");
                double d = ((Number) v).doubleValue();
                if (Double.isNaN(d) || Double.isInfinite(d)) throw bad("a real number");
                if (type.equals("int")) {
                    if (d != Math.rint(d) || (t == int.class ? d != (int) d : Math.abs(d) >= 0x1p63)) throw bad("a whole number" + (d == Math.rint(d) ? " that fits" : ""));
                    if (t == int.class) field.setInt(holder, (int) d); else field.setLong(holder, (long) d);
                } else if (t == float.class) { if (Float.isInfinite((float) d)) throw bad("a number that fits in a float"); field.setFloat(holder, (float) d); }
                else field.setDouble(holder, d);
            }
        }

        List<String> options() {
            if (!type.equals("enum")) return null;
            List<String> o = new ArrayList<>();
            for (Object c : field.getType().getEnumConstants()) o.add(((Enum<?>) c).name());
            return o;
        }

        private IllegalArgumentException bad(String want) { return new IllegalArgumentException(id + " needs " + want); }

        Map<String, Object> json() throws IllegalAccessException {
            return Json.obj("id", id, "group", group, "owner", owner, "name", id.substring(group.length() + 1), "type", type, "java", field.getType().getSimpleName(), "value", get(), "start", start, "options", options());
        }
    }

    private final Map<String, Entry> all = new LinkedHashMap<>();

    synchronized void add(Class<?> c) {
        String group = groupOf(c);
        if (group == null) return;
        for (Entry e : all.values()) if (e.group.equals(group) && !e.owner.startsWith(c.getName() + "#")) { String n = c.getName(); String pack = n.substring(0, Math.max(0, n.lastIndexOf('.'))); group += " (" + pack.substring(pack.lastIndexOf('.') + 1) + ")"; break; }
        for (Field f : c.getFields()) if (Modifier.isStatic(f.getModifiers())) add(group, c.getName() + "#" + f.getName(), group + "." + f.getName(), f, null, 0);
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

    private void add(String group, String owner, String id, Field f, Object holder, int depth) {
        if (Modifier.isFinal(f.getModifiers()) && isLeaf(f.getType())) return;
        try {
            if (isLeaf(f.getType())) {
                if (all.containsKey(id)) throw new IllegalStateException("Two constants are both called " + id + ". Give one class a name: @KTune(\"...\")");
                all.put(id, new Entry(id, group, owner, f, holder));
                return;
            }
            Object v = f.get(holder);
            if (v == null || depth > 3 || f.getType().getName().startsWith("java.")) return;
            for (Field g : v.getClass().getFields()) if (!Modifier.isStatic(g.getModifiers())) add(group, owner, id + "." + g.getName(), g, v, depth + 1);
        } catch (IllegalAccessException ignored) {
            // The field's class is not public, so it can't be tuned.
        }
    }

    private static boolean isLeaf(Class<?> t) {
        return t == double.class || t == float.class || t == int.class || t == long.class || t == boolean.class || t == String.class || t.isEnum();
    }

    synchronized Entry get(String id) { return all.get(id); }
    synchronized void clear() { all.clear(); }

    synchronized List<Object> json() {
        List<Object> l = new ArrayList<>();
        for (Entry e : all.values()) try { l.add(e.json()); } catch (IllegalAccessException ignored) { }
        return l;
    }
}
