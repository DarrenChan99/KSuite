package org.ksuite.dash;

import java.io.*;
import java.util.*;

/** Recording runs on the robot. Leaves its files in the folder given, for test/runs.mjs to read back and cut up. */
public final class RecordTest {
    @KTune("Rec") public static class Tune { public static double k = 1.5; public static boolean on = true; }
    static int failed;
    static void check(boolean ok, String what) { if (!ok) failed++; System.out.println((ok ? "ok  " : "FAILED  ") + what); }
    static void sleep(long ms) { LoopTest.sleep(ms); }
    static File dir(File root, String name) { File d = new File(root, name); File[] old = d.listFiles(); if (old != null) for (File f : old) f.delete(); d.mkdirs(); return d; }
    static File[] runs(File d) { File[] f = d.listFiles(); if (f == null) return new File[0]; Arrays.sort(f); return f; }
    static long bytes(File d) { long n = 0; for (File f : runs(d)) n += f.length(); return n; }
    static void loop(int i, int signals) { KDash.put("i", i); for (int k = 1; k < signals; k++) KDash.put("sig/" + LoopTest.word(k), Math.sin(i / 50.0 + k)); KDash.update(); }
    /** Lets the writer thread finish and close its file. */
    static void settle() { sleep(400); }

    public static void main(String[] a) throws Exception {
        File root = new File(a[0]);
        KDash.constants(Tune.class);
        basics(root); powerCut(root); full(root); limit(root); halfHour(root); cost(root);
        System.out.println(failed == 0 ? "All recording tests passed." : failed + " FAILED");
        System.exit(failed == 0 ? 0 : 1);
    }

    private static void basics(File root) throws Exception {
        File d = dir(root, "basics");
        KDash.setEnabled(false);
        KDash.recordFolder(d);
        KDash.state("Auto", "init"); for (int i = 0; i < 10; i++) loop(i, 3); settle();
        check(runs(d).length == 0, "recording is off unless a team turns it on");
        KDash.record(true);
        KDash.state("Auto", "stopped"); for (int i = 0; i < 10; i++) loop(i, 3); settle();
        check(runs(d).length == 0, "nothing is recorded between OpModes");
        KDash.state("Red Auto", "init"); for (int i = 0; i < 5; i++) { loop(i, 3); sleep(5); }
        KDash.state("Red Auto", "running"); for (int i = 5; i < 100; i++) { loop(i, i < 50 ? 3 : 4); sleep(5); }
        KDash.state("Red Auto", "stopped"); settle();
        check(runs(d).length == 1, "with K Dash off, so with no network, a run still goes to one file");
        KDash.state("Blue", "init"); loop(0, 2); KDash.state("Blue", "stopped"); settle();
        check(runs(d).length == 2, "the next OpMode gets its own file");
        KDash.record(false); KDash.state("Blue", "init"); loop(0, 2); KDash.state("Blue", "stopped"); settle();
        check(runs(d).length == 2, "turned off again, it stops");

        // A change from a page is in the file.
        KDash.setEnabled(true); KDash.start(LoopTest.ROBOT, "t", 0, null); KDash.record(true);
        Page p = new Page(true); p.want("hello");
        KDash.state("Tuned", "init"); KDash.state("Tuned", "running"); loop(0, 2);
        p.say("k", "set", "id", "Rec.k", "value", 2.5); sleep(300); loop(1, 2); sleep(20); loop(2, 2);
        KDash.state("Tuned", "stopped"); settle();
        check(Tune.k == 2.5 && runs(d).length == 3, "a run with K Dash on is recorded too");
        p.close(); KDash.record(false); KDash.setEnabled(false); Tune.k = 1.5;
    }

    /** Notes when each sync finished and how much of the file was safe then. */
    static final class Spy implements Recorder.Disk {
        final List<long[]> syncs = Collections.synchronizedList(new ArrayList<long[]>());
        public Recorder.Sink create(File f) throws IOException {
            final Recorder.Sink real = Recorder.REAL.create(f);
            return new Recorder.Sink() {
                long n;
                public void write(byte[] b, int len) throws IOException { real.write(b, len); n += len; }
                public void sync() throws IOException { real.sync(); syncs.add(new long[] {System.nanoTime(), n}); }
                public void close() throws IOException { real.close(); }
            };
        }
    }

    private static void powerCut(File root) throws Exception {
        File d = dir(root, "cut");
        Spy spy = new Spy();
        KDash.record(true);
        KDash.record(d, spy, Recorder.MAX_BYTES, Recorder.PART_BYTES);
        KDash.state("Cut", "init"); KDash.state("Cut", "running");
        List<Long> at = new ArrayList<>();
        for (int i = 0; i < 1000; i++) { at.add(System.nanoTime()); loop(i, 20); sleep(5); }
        KDash.state("Cut", "stopped"); settle(); KDash.record(false);
        long zero = at.get(0);
        StringBuilder b = new StringBuilder("{\"loops\":[");
        for (int i = 0; i < at.size(); i++) b.append(i > 0 ? "," : "").append((at.get(i) - zero) / 1e6);
        b.append("],\"syncs\":[");
        for (int i = 0; i < spy.syncs.size(); i++) b.append(i > 0 ? "," : "").append('[').append((spy.syncs.get(i)[0] - zero) / 1e6).append(',').append(spy.syncs.get(i)[1]).append(']');
        try (Writer w = new FileWriter(new File(root, "cut.json"))) { w.write(b.append("]}").toString()); }
        check(spy.syncs.size() >= 8, "about two syncs a second: " + spy.syncs.size() + " in " + String.format(Locale.ROOT, "%.1f", (at.get(999) - zero) / 1e9) + " s");
    }

    /** A disk with room for so many bytes, or one that takes its time. */
    static final class Bad implements Recorder.Disk {
        volatile long room = Long.MAX_VALUE, slowMs;
        public Recorder.Sink create(File f) throws IOException {
            if (room <= 0) throw new IOException("No space left on device");
            final Recorder.Sink real = Recorder.REAL.create(f);
            return new Recorder.Sink() {
                public void write(byte[] b, int len) throws IOException {
                    if (slowMs > 0) sleep(slowMs);
                    int n = (int) Math.min(len, room); real.write(b, n); room -= n;
                    if (n < len) throw new IOException("No space left on device");
                }
                public void sync() throws IOException { if (slowMs > 0) sleep(slowMs); real.sync(); }
                public void close() throws IOException { real.close(); }
            };
        }
    }

    private static void full(File root) throws Exception {
        File d = dir(root, "full");
        Bad disk = new Bad(); disk.room = 20000;
        KDash.setEnabled(true); KDash.start(LoopTest.ROBOT, "t", 0, null);
        Page p = new Page(true); p.want("hello");
        KDash.record(true); KDash.record(d, disk, Recorder.MAX_BYTES, Recorder.PART_BYTES);
        KDash.state("Full", "init"); KDash.state("Full", "running");
        long worst = 0;
        for (int i = 0; i < 400; i++) { long t = System.nanoTime(); loop(i, 20); worst = Math.max(worst, System.nanoTime() - t); sleep(3); }
        KDash.state("Full", "stopped"); settle();
        int said = 0; for (Map<?, ?> l : p.lines("K Dash")) if (String.valueOf(l.get("text")).startsWith("Recording stopped")) said++;
        check(said == 1 && worst < 100_000_000L && bytes(d) == 20000 && !p.closed, "a full disk stops the recording once, says so in the log, and the loop carries on");
        KDash.state("Full", "init"); loop(0, 20); KDash.state("Full", "stopped"); settle();
        check(runs(d).length == 1, "still full, nothing new is left behind");
        disk.room = Long.MAX_VALUE;
        KDash.state("Full", "init"); loop(0, 20); KDash.state("Full", "stopped"); settle();
        check(runs(d).length == 2, "with room again, the next run records");
        KDash.record(false); p.close(); KDash.setEnabled(false);
    }

    private static Recorder.Source source() {
        return new Recorder.Source() {
            public String nameOf(int id) { return "sig/" + LoopTest.word(id); }
            public List<Object> constants() { return new ArrayList<>(); }
        };
    }

    /** Frames straight into a recorder, faster than a robot would, so long runs take seconds. */
    private static void feed(Recorder r, int loops, int signals) {
        int[] ids = new int[signals];
        for (int k = 0; k < signals; k++) ids[k] = k;
        r.offer(new Recorder.State(0, "Long", "running"));
        for (int i = 0; i < loops; i++) {
            double[] v = new double[signals];
            for (int k = 0; k < signals; k++) v[k] = k == 0 ? i : i % 1000 + k;
            while (r.waiting() > Recorder.QUEUE / 2) sleep(1);
            r.offer(new Frame(i * 5L, ids, v));
        }
        r.offer(new Recorder.State(loops * 5L, "Long", "stopped"));
        r.close();
        while (r.waiting() > 0) sleep(5);
        settle();
    }

    private static void limit(File root) throws Exception {
        File d = dir(root, "limit");
        long max = 1 << 20; int part = 100 << 10;
        new FileWriter(new File(d, "notes.txt")).close();
        for (int run = 0; run < 3; run++) feed(new Recorder(d, Recorder.REAL, source(), max, part, null), 8000, 20);
        File[] f = runs(d);
        long size = bytes(d);
        boolean kept = new File(d, "notes.txt").exists();
        String first = f[1].getName(), last = f[f.length - 1].getName();
        check(size <= max && size > max / 2 && kept && !first.startsWith("run-000001") && last.startsWith("run-000003"), "2 MB of runs into a 1 MB limit leaves the newest: " + size + " bytes, " + first + " to " + last + ", other files left alone");
    }

    private static void halfHour(File root) throws Exception {
        File d = dir(root, "half");
        long t = System.nanoTime();
        feed(new Recorder(d, Recorder.REAL, source(), Recorder.MAX_BYTES, Recorder.PART_BYTES, null), 30 * 60 * 200, 60);
        check(bytes(d) <= Recorder.MAX_BYTES && runs(d)[0].getName().equals("run-000001-001.kdr"), String.format(Locale.ROOT, "30 minutes at 200 loops a second, 60 signals: %d bytes in %d files, all kept and under the limit (written in %.1f s here)", bytes(d), runs(d).length, (System.nanoTime() - t) / 1e9));
    }

    /** What recording adds to a loop, on this computer. */
    private static void cost(File root) throws Exception {
        File d = dir(root, "cost");
        KDash.record(false);
        for (int i = 0; i < 3000; i++) loop(i, 60);
        KDash.state("Cost", "init"); KDash.state("Cost", "running");
        time("recording off", d, null);
        time("recording on", d, Recorder.REAL);
        Bad slow = new Bad(); slow.slowMs = 2000;
        long worst = time("disk stuck for 2 s at each write and sync", d, slow);
        check(worst < 100_000_000L, "the loop never waits for the disk");
        KDash.state("Cost", "stopped"); KDash.record(false);
    }

    private static long time(String what, File d, Recorder.Disk disk) throws Exception {
        if (disk != null) { KDash.record(true); KDash.record(d, disk, Recorder.MAX_BYTES, Recorder.PART_BYTES); }
        long[] each = new long[2000];
        for (int i = 0; i < each.length; i++) { long t = System.nanoTime(); loop(i, 60); each[i] = System.nanoTime() - t; Thread.sleep(5); }
        KDash.record(false);
        Arrays.sort(each);
        System.out.printf(Locale.ROOT, "      %s: 60 put() and an update(), middle %.3f ms, 99%% under %.3f ms, worst %.3f ms%n", what, each[1000] / 1e6, each[1980] / 1e6, each[1999] / 1e6);
        return each[1999];
    }
}
