package org.ksuite.dash;

import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.*;

/**
 * Finds which constants each OpMode can reach, by reading compiled classes. Run on the laptop at build time.
 * It follows every class an OpMode mentions, so it can list a constant that a run never touches.
 * It misses classes loaded by name (reflection).
 */
public final class Scan {
    private static final class Info { final Set<String> classes = new LinkedHashSet<>(), fields = new LinkedHashSet<>(); String op; boolean tune; }

    private final Map<String, Info> all = new TreeMap<>();

    public static void main(String[] a) throws IOException {
        if (a.length < 2) { System.err.println("usage: Scan <scan.txt> <classes dir>..."); System.exit(2); }
        Scan s = new Scan();
        for (int i = 1; i < a.length; i++) s.dir(new File(a[i]));
        try (Writer w = new OutputStreamWriter(new FileOutputStream(a[0]), StandardCharsets.UTF_8)) { w.write(s.text()); }
    }

    public void dir(File f) throws IOException {
        File[] l = f.listFiles();
        if (l != null) { for (File x : l) dir(x); return; }
        if (f.getName().endsWith(".class")) try (InputStream in = new FileInputStream(f)) { read(in); }
    }

    /** One line per fact, so the robot can read it without a parser. */
    public String text() {
        StringBuilder b = new StringBuilder();
        for (Map.Entry<String, Info> e : all.entrySet()) if (e.getValue().tune) b.append("tune ").append(e.getKey()).append('\n');
        // Many OpModes share the same constants, so each is written once and then used by its number.
        Map<String, Integer> ids = new HashMap<>();
        StringBuilder uses = new StringBuilder();
        for (Map.Entry<String, List<String>> e : result().entrySet()) {
            uses.append("use ").append(e.getKey());
            for (String f : e.getValue()) { Integer id = ids.get(f); if (id == null) { ids.put(f, id = ids.size()); b.append("field ").append(f).append('\n'); } uses.append('\t').append(id); }
            uses.append('\n');
        }
        return b.append(uses).toString();
    }

    /** Reads what {@link #text} wrote: adds the tunable classes to {@code tune} and returns each OpMode's fields. */
    public static Map<String, List<String>> parse(Reader in, List<String> tune) throws IOException {
        Map<String, List<String>> uses = new LinkedHashMap<>();
        List<String> fields = new ArrayList<>();
        BufferedReader r = new BufferedReader(in);
        for (String l; (l = r.readLine()) != null; ) {
            if (l.startsWith("tune ")) tune.add(l.substring(5));
            else if (l.startsWith("field ")) fields.add(l.substring(6));
            else if (l.startsWith("use ")) {
                String[] p = l.substring(4).split("\t");
                List<String> f = new ArrayList<>();
                for (int i = 1; i < p.length; i++) f.add(fields.get(Integer.parseInt(p[i])));
                uses.put(p[0], f);
            }
        }
        return uses;
    }

    /** OpMode name to "class#field", closest first: what the OpMode uses itself, then what its own classes use, and so on. */
    public Map<String, List<String>> result() {
        Map<String, List<String>> out = new TreeMap<>();
        for (Map.Entry<String, Info> e : all.entrySet()) {
            if (e.getValue().op == null) continue;
            Set<String> seen = new LinkedHashSet<>(), found = new LinkedHashSet<>();
            Deque<String> todo = new ArrayDeque<>(Collections.singleton(e.getKey()));
            while (!todo.isEmpty()) {
                String c = todo.pop();
                Info i = all.get(c);
                if (i == null || !seen.add(c)) continue;
                for (String f : i.fields) { Info owner = all.get(f.substring(0, f.indexOf('#'))); if (owner != null && owner.tune) found.add(f); }
                if (!i.tune) todo.addAll(i.classes);
            }
            out.put(e.getValue().op, new ArrayList<>(found));
        }
        return out;
    }

    private void read(InputStream raw) throws IOException {
        DataInputStream in = new DataInputStream(new BufferedInputStream(raw));
        if (in.readInt() != 0xCAFEBABE) return;
        in.readInt();
        int n = in.readUnsignedShort();
        String[] utf = new String[n];
        int[] cls = new int[n], fc = new int[n], fn = new int[n], nt = new int[n];
        for (int i = 1; i < n; i++) {
            int tag = in.readUnsignedByte();
            switch (tag) {
                case 1: utf[i] = in.readUTF(); break;
                case 7: cls[i] = in.readUnsignedShort(); break;
                case 9: fc[i] = in.readUnsignedShort(); fn[i] = in.readUnsignedShort(); break;
                case 12: nt[i] = in.readUnsignedShort(); in.readUnsignedShort(); break;
                case 5: case 6: in.readLong(); i++; break;
                case 15: in.readUnsignedByte(); in.readUnsignedShort(); break;
                case 8: case 16: case 19: case 20: in.readUnsignedShort(); break;
                default: in.readInt();
            }
        }
        in.readUnsignedShort();
        String me = utf[cls[in.readUnsignedShort()]].replace('/', '.');
        in.readUnsignedShort();
        in.skipBytes(2 * in.readUnsignedShort());
        Info info = new Info();
        for (int k = 0; k < 2; k++) for (int m = in.readUnsignedShort(); m > 0; m--) { in.readInt(); in.readUnsignedShort(); for (int z = in.readUnsignedShort(); z > 0; z--) { in.readUnsignedShort(); skip(in, in.readInt()); } }
        for (int z = in.readUnsignedShort(); z > 0; z--) {
            String attr = utf[in.readUnsignedShort()];
            int len = in.readInt();
            if (!attr.equals("RuntimeVisibleAnnotations")) { skip(in, len); continue; }
            byte[] d = new byte[len];
            in.readFully(d);
            DataInputStream x = new DataInputStream(new ByteArrayInputStream(d));
            for (int q = x.readUnsignedShort(); q > 0; q--) {
                String type = utf[x.readUnsignedShort()];
                boolean op = type.endsWith("/TeleOp;") || type.endsWith("/Autonomous;");
                if (type.startsWith("L") && Constants.MARKS.contains(type.substring(1, type.length() - 1).replace('/', '.'))) info.tune = true;
                if (op) info.op = me.substring(me.lastIndexOf('.') + 1);
                for (int p = x.readUnsignedShort(); p > 0; p--) { String key = utf[x.readUnsignedShort()]; Object v = element(x, utf); if (op && key.equals("name") && !"".equals(v)) info.op = (String) v; }
            }
        }
        for (int i = 1; i < n; i++) {
            if (cls[i] != 0) info.classes.add(utf[cls[i]].replace('/', '.').replaceAll("^\\[+L|;$", ""));
            if (fc[i] != 0) info.fields.add(utf[cls[fc[i]]].replace('/', '.') + "#" + utf[nt[fn[i]]]);
        }
        all.put(me, info);
    }

    private static void skip(DataInputStream in, int n) throws IOException { while (n > 0) { int k = in.skipBytes(n); if (k <= 0) throw new EOFException(); n -= k; } }

    private static Object element(DataInputStream x, String[] utf) throws IOException {
        int t = x.readUnsignedByte();
        if (t == 's') return utf[x.readUnsignedShort()];
        if (t == 'e') { x.readUnsignedShort(); x.readUnsignedShort(); }
        else if (t == '[') for (int k = x.readUnsignedShort(); k > 0; k--) element(x, utf);
        else if (t == '@') { x.readUnsignedShort(); for (int k = x.readUnsignedShort(); k > 0; k--) { x.readUnsignedShort(); element(x, utf); } }
        else x.readUnsignedShort();
        return null;
    }
}
