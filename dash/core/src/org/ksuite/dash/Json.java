package org.ksuite.dash;

import java.util.*;

/** Small JSON reader and writer, so the robot library needs no other library. */
final class Json {
    private final String s;
    private int i;

    private Json(String s) { this.s = s; }

    static Object parse(String text) {
        Json j = new Json(text);
        Object v = j.value(0);
        j.ws();
        if (j.i != text.length()) throw j.bad("extra text");
        return v;
    }

    private IllegalArgumentException bad(String why) { return new IllegalArgumentException("bad JSON at " + i + ": " + why); }
    private void ws() { while (i < s.length() && " \t\r\n".indexOf(s.charAt(i)) >= 0) i++; }
    private char next() { if (i >= s.length()) throw bad("ended early"); return s.charAt(i++); }
    private void need(char c) { ws(); if (next() != c) throw bad("expected " + c); }
    private boolean eat(char c) { ws(); if (i < s.length() && s.charAt(i) == c) { i++; return true; } return false; }

    private Object value(int depth) {
        if (depth > 32) throw bad("too deep");
        ws();
        if (i >= s.length()) throw bad("ended early");
        char c = s.charAt(i);
        if (c == '{') {
            i++;
            Map<String, Object> m = new LinkedHashMap<>();
            if (eat('}')) return m;
            do { ws(); String k = string(); need(':'); m.put(k, value(depth + 1)); } while (eat(','));
            need('}');
            return m;
        }
        if (c == '[') {
            i++;
            List<Object> l = new ArrayList<>();
            if (eat(']')) return l;
            do l.add(value(depth + 1)); while (eat(','));
            need(']');
            return l;
        }
        if (c == '"') return string();
        for (String w : new String[] {"true", "false", "null"})
            if (s.startsWith(w, i)) { i += w.length(); return w.equals("null") ? null : (Object) w.equals("true"); }
        int a = i;
        while (i < s.length() && "+-.eE0123456789".indexOf(s.charAt(i)) >= 0) i++;
        try { return Double.parseDouble(s.substring(a, i)); } catch (NumberFormatException e) { throw bad("not a value"); }
    }

    private String string() {
        if (next() != '"') throw bad("expected a string");
        StringBuilder b = new StringBuilder();
        for (char c; (c = next()) != '"'; ) {
            if (c != '\\') { b.append(c); continue; }
            c = next();
            int k = "bfnrt".indexOf(c);
            if (k >= 0) b.append("\b\f\n\r\t".charAt(k));
            else if (c == 'u') {
                if (i + 4 > s.length()) throw bad("short escape");
                try { b.append((char) Integer.parseInt(s.substring(i, i += 4), 16)); } catch (NumberFormatException e) { throw bad("bad escape"); }
            } else b.append(c);
        }
        return b.toString();
    }

    static String write(Object o) { StringBuilder b = new StringBuilder(); write(b, o); return b.toString(); }

    static void write(StringBuilder b, Object o) {
        if (o == null) b.append("null");
        else if (o instanceof Double || o instanceof Float) number(b, ((Number) o).doubleValue());
        else if (o instanceof Number || o instanceof Boolean) b.append(o);
        else if (o instanceof Map) {
            char sep = '{';
            for (Map.Entry<?, ?> e : ((Map<?, ?>) o).entrySet()) { b.append(sep); quote(b, String.valueOf(e.getKey())); b.append(':'); write(b, e.getValue()); sep = ','; }
            b.append(sep == '{' ? "{}" : "}");
        } else if (o instanceof Iterable) {
            char sep = '[';
            for (Object x : (Iterable<?>) o) { b.append(sep); write(b, x); sep = ','; }
            b.append(sep == '[' ? "[]" : "]");
        } else quote(b, o.toString());
    }

    /** JSON has no NaN or infinity. A gap in the graph is honest, so they become null. */
    static void number(StringBuilder b, double d) {
        if (Double.isNaN(d) || Double.isInfinite(d)) b.append("null");
        else if (d == Math.rint(d) && Math.abs(d) < 1e15) b.append((long) d);
        else b.append(d);
    }

    private static void quote(StringBuilder b, String t) {
        b.append('"');
        for (int k = 0; k < t.length(); k++) {
            char c = t.charAt(k);
            if (c == '"' || c == '\\') b.append('\\').append(c);
            else if (c < 32 || c == 0x2028 || c == 0x2029) b.append(String.format("\\u%04x", (int) c));
            else b.append(c);
        }
        b.append('"');
    }

    static Map<String, Object> obj(Object... kv) {
        Map<String, Object> m = new LinkedHashMap<>();
        for (int k = 0; k < kv.length; k += 2) m.put((String) kv[k], kv[k + 1]);
        return m;
    }
}
