package org.ksuite.dash;

import java.util.*;

/** One loop: which signals it sent, and their values. Loops that send the same signals share one id list. */
final class Frame {
    final long t;
    final int[] id;
    final double[] v;

    Frame(long t, int[] id, double[] v) { this.t = t; this.id = id; this.v = v; }

    void write(StringBuilder b) {
        b.append('[').append(t);
        for (int i = 0; i < id.length; i++) { b.append(',').append(id[i]).append(','); Json.number(b, v[i]); }
        b.append(']');
    }
}

/**
 * The last three minutes, for a page that connects late. Every loop of the last 30 seconds, then one sample per 50 ms.
 * Both parts have a limit in values, so more loops or more signals make old samples sparser, not the memory bigger.
 */
final class History {
    static final int NEW_MS = 30000, KEEP_MS = 180000, STEP_MS = 50, NEW_LOOPS = 3000, OLD_LOOPS = KEEP_MS / STEP_MS, NEW_VALUES = 150000, OLD_VALUES = 200000;
    private final ArrayDeque<Frame> fresh = new ArrayDeque<>(), old = new ArrayDeque<>();
    private int freshValues, oldValues, step = STEP_MS;

    void add(Frame f) {
        fresh.add(f);
        freshValues += f.v.length;
        while (fresh.size() > NEW_LOOPS || freshValues > NEW_VALUES || f.t - fresh.peek().t > NEW_MS) { Frame x = fresh.poll(); freshValues -= x.v.length; thin(x); }
        if (step > STEP_MS && oldValues < OLD_VALUES / 4) step /= 2;
    }

    private void thin(Frame x) {
        Frame p = old.peekLast();
        if (p != null && p.t / step == x.t / step) { old.pollLast(); oldValues -= p.v.length; x = join(p, x); }
        old.add(x);
        oldValues += x.v.length;
        if (oldValues > OLD_VALUES && step < 1000) {
            step *= 2;
            List<Frame> all = new ArrayList<>(old);
            old.clear(); oldValues = 0;
            for (Frame f : all) thin(f);
        }
        // Slow loops keep more than three minutes, because it costs nothing.
        while (old.size() > OLD_LOOPS || oldValues > OLD_VALUES || step > STEP_MS && x.t - old.peek().t > KEEP_MS) oldValues -= old.poll().v.length;
    }

    /** The newest value of every signal in either one, so a signal that is sent rarely isn't lost. */
    private static Frame join(Frame a, Frame b) {
        if (Arrays.equals(a.id, b.id)) return new Frame(b.t, a.id, b.v);
        Map<Integer, Double> m = new LinkedHashMap<>();
        for (Frame f : new Frame[] {a, b}) for (int i = 0; i < f.id.length; i++) m.put(f.id[i], f.v[i]);
        int[] id = new int[m.size()];
        double[] v = new double[id.length];
        int n = 0;
        for (Map.Entry<Integer, Double> e : m.entrySet()) { id[n] = e.getKey(); v[n++] = e.getValue(); }
        return new Frame(b.t, Arrays.equals(id, a.id) ? a.id : id, v);
    }

    List<Frame> all() { List<Frame> l = new ArrayList<>(old.size() + fresh.size()); l.addAll(old); l.addAll(fresh); return l; }
}
