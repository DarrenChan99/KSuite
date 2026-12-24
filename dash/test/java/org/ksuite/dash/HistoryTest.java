package org.ksuite.dash;

import java.util.*;

/** Three minutes for a page that connects late, in memory that doesn't grow. */
public final class HistoryTest {
    private static void check(boolean ok, String what) { ConstantsTest.check(ok, what); }
    private static long used() { for (int i = 0; i < 3; i++) { System.gc(); try { Thread.sleep(50); } catch (InterruptedException e) { return 0; } } return Runtime.getRuntime().totalMemory() - Runtime.getRuntime().freeMemory(); }

    public static void main(String[] a) {
        for (int[] c : new int[][] {{50, 30}, {100, 30}, {500, 30}, {100, 60}, {100, 200}}) {
            int hz = c[0], signals = c[1];
            long before = used();
            History h = new History();
            int[] id = new int[signals], rare = {signals}; for (int i = 0; i < signals; i++) id[i] = i;
            long end = 400_000;
            for (long i = 0; i * 1000 / hz <= end; i++) { long t = i * 1000 / hz; double[] v = new double[signals]; Arrays.fill(v, t); h.add(new Frame(t, id, v)); if (t == end - 170_000) h.add(new Frame(t + 1, rare, new double[] {7})); }
            double mb = (used() - before) / 1e6;
            List<Frame> all = h.all();
            long last = -1, gap = 0; boolean ordered = true, found = false, exact = true; int text = 0; StringBuilder b = new StringBuilder();
            for (Frame f : all) { ordered &= f.t > last; if (last >= 0) gap = Math.max(gap, f.t - last); last = f.t; for (int i = 0; i < f.id.length; i++) { if (f.id[i] == signals) found = true; else exact &= Math.abs(f.v[i] - f.t) <= 1; } b.setLength(0); f.write(b); text += b.length() + 1; }
            int recent = 0; for (Frame f : all) if (f.t > end - 5000) recent++;
            check(end - all.get(0).t >= 175_000 && ordered && exact && found && gap <= 401 && recent >= 5 * hz - 1 && mb < 8,
                String.format(Locale.ROOT, "%d loops a second, %d signals: %.0f s kept in %.1f MB, %d samples, at most %d ms apart, %.1f MB to send", hz, signals, (end - all.get(0).t) / 1000.0, mb, all.size(), gap, text / 1e6));
        }
    }
}
