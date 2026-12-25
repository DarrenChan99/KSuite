package org.ksuite.dash;

import java.io.*;
import java.util.*;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.regex.*;
import java.util.zip.CRC32;

/**
 * Writes runs to files on the robot. The loop only drops things in a queue. One thread here does all the disk work.
 * The format is in dash/README.md and agent/kdr.mjs reads it.
 */
final class Recorder implements Runnable {
    static final int VERSION = 1, QUEUE = 2000, SYNC_MS = 500;
    static final long MAX_BYTES = 100L << 20;
    static final int PART_BYTES = 8 << 20;
    private static final int START = 1, NAME = 2, IDS = 3, SAMPLES = 4, CONSTANT = 5, STATE = 6, LOST = 7;
    private static final Pattern FILE = Pattern.compile("run-(\\d{6,9})-(\\d{3,6})\\.kdr");

    /** The disk, so a test can make it slow or full. */
    interface Disk { Sink create(File f) throws IOException; }
    interface Sink extends Closeable { void write(byte[] b, int n) throws IOException; void sync() throws IOException; }

    static final Disk REAL = new Disk() { public Sink create(File f) throws IOException {
        final FileOutputStream o = new FileOutputStream(f);
        return new Sink() {
            public void write(byte[] b, int n) throws IOException { o.write(b, 0, n); }
            public void sync() throws IOException { o.getFD().sync(); }
            public void close() throws IOException { o.close(); }
        };
    } };

    static final class State { final long t; final String op, phase; State(long t, String op, String phase) { this.t = t; this.op = op; this.phase = phase; } }
    static final class Change { final long t; final String id; final Object value; Change(long t, String id, Object value) { this.t = t; this.id = id; this.value = value; } }

    /** What the recorder asks K Dash for, from its own thread. */
    interface Source { String nameOf(int id); List<Object> constants(); }

    private final File dir;
    private final Disk disk;
    private final Source source;
    private final long maxBytes;
    private final int partBytes;
    private final LinkedBlockingQueue<Object> queue = new LinkedBlockingQueue<>(QUEUE);
    private final AtomicInteger lost = new AtomicInteger();
    private volatile boolean closed;

    // Only the writer thread touches these.
    private final Buffer buffer = new Buffer(), record = new Buffer();
    private final CRC32 crc = new CRC32();
    private final BitSet named = new BitSet();
    private State state;
    private Sink sink;
    private int run, part, size;
    private int[] ids;
    private boolean unsynced, failed;
    private long synced;

    private static final class Buffer extends ByteArrayOutputStream {
        byte[] array() { return buf; }
        void u16(int v) { write(v >> 8); write(v); }
        void u32(int v) { u16(v >>> 16); u16(v); }
        void text(String s) { try { byte[] b = s.getBytes("UTF-8"); write(b, 0, b.length); } catch (UnsupportedEncodingException e) { throw new IllegalStateException(e); } }
    }

    Recorder(File dir, Disk disk, Source source, long maxBytes, int partBytes, State now) {
        this.dir = dir; this.disk = disk; this.source = source; this.maxBytes = maxBytes; this.partBytes = partBytes;
        state = now;
        Thread t = new Thread(this, "k-dash record");
        t.setDaemon(true);
        t.start();
    }

    /** From the robot's threads. It never waits: with the disk this far behind, the sample is counted and left out. */
    void offer(Object o) { if (!queue.offer(o)) lost.incrementAndGet(); }

    /** Writes what is waiting, then ends. Doesn't wait for that. */
    void close() { closed = true; }

    int waiting() { return queue.size(); }

    @Override public void run() {
        List<Object> now = new ArrayList<>();
        while (true) {
            try {
                Object first = queue.poll(100, TimeUnit.MILLISECONDS);
                if (first == null && closed) break;
                if (first != null) { now.add(first); queue.drainTo(now); }
                for (Object o : now) handle(o);
                flush(System.nanoTime() - synced >= SYNC_MS * 1000000L);
            } catch (InterruptedException e) { break; }
            catch (Throwable e) { fail(e); }
            now.clear();
        }
        try { finish(); } catch (Throwable e) { fail(e); }
    }

    /** A full or broken disk ends the recording of this run. The next one tries again. The robot carries on. */
    private void fail(Throwable e) {
        if (!failed) KDash.log("W", "K Dash", "Recording stopped: " + e.getMessage());
        failed = true;
        record.reset();
        buffer.reset();
        if (sink != null) Server.quiet(sink);
        sink = null;
    }

    private void handle(Object o) throws IOException {
        if (o instanceof State) {
            State s = (State) o;
            // Init always begins a new run, also when the stop before it was lost.
            if (s.phase.equals("init")) { finish(); failed = false; }
            state = s;
            if (sink != null) state(s);
            if (s.phase.equals("stopped")) { finish(); failed = false; }
        } else if (failed) {
            return;
        } else if (o instanceof Change) {
            if (sink != null) { Change c = (Change) o; constant(c.t, c.id, c.value); }
        } else {
            Frame f = (Frame) o;
            if (sink != null && size >= partBytes) { end(); part++; open(f.t); }
            if (sink == null) { run = 1 + newest(); part = 1; open(f.t); }
            int dropped = lost.getAndSet(0);
            if (dropped > 0) { record.u32(dropped); add(LOST); }
            for (int id : f.id) if (!named.get(id)) { named.set(id); record.u16(id); record.text(source.nameOf(id)); add(NAME); }
            if (ids != f.id && !Arrays.equals(ids, f.id)) { for (int id : f.id) record.u16(id); add(IDS); }
            ids = f.id;
            record.u32((int) f.t);
            for (double v : f.v) record.u32(Float.floatToIntBits((float) v));
            add(SAMPLES);
        }
    }

    /** Every file stands on its own, so the oldest can be deleted. */
    private void open(long t) throws IOException {
        if (!dir.isDirectory() && !dir.mkdirs()) throw new IOException("can't make " + dir);
        prune();
        sink = disk.create(new File(dir, String.format(Locale.ROOT, "run-%06d-%03d.kdr", run, part)));
        size = 0; ids = null; named.clear();
        buffer.text("KDRN");
        buffer.u16(VERSION);
        size += 6;
        record.text(Json.write(Json.obj("run", run, "part", part, "t", t, "wall", System.currentTimeMillis())));
        add(START);
        for (Object c : source.constants()) { Map<?, ?> m = (Map<?, ?>) c; constant(t, (String) m.get("id"), m.get("value")); }
        if (state != null) state(state);
        flush(true);
    }

    private void constant(long t, String id, Object value) throws IOException { record.text(Json.write(Json.obj("t", t, "id", id, "value", value))); add(CONSTANT); }
    private void state(State s) throws IOException { record.text(Json.write(Json.obj("t", s.t, "op", s.op, "phase", s.phase))); add(STATE); }

    /** u32 length of what follows before the check, u8 type, the payload, u32 CRC-32 of type and payload. */
    private void add(int type) throws IOException {
        int n = record.size() + 1;
        crc.reset(); crc.update(type); crc.update(record.array(), 0, record.size());
        buffer.u32(n);
        buffer.write(type);
        buffer.write(record.array(), 0, record.size());
        buffer.u32((int) crc.getValue());
        record.reset();
        size += n + 8;
        if (buffer.size() > 1 << 16) flush(false);
    }

    private void flush(boolean sync) throws IOException {
        if (sink == null) return;
        if (buffer.size() > 0) { sink.write(buffer.array(), buffer.size()); buffer.reset(); unsynced = true; }
        if (sync && unsynced) { sink.sync(); unsynced = false; synced = System.nanoTime(); }
    }

    private void end() throws IOException { flush(true); if (sink != null) sink.close(); sink = null; }
    private void finish() throws IOException { end(); ids = null; }

    /** Run files, oldest first. By number, because a hub's clock can't be trusted. */
    private List<File> files() {
        List<File> l = new ArrayList<>();
        File[] all = dir.listFiles();
        if (all != null) for (File f : all) if (FILE.matcher(f.getName()).matches()) l.add(f);
        Collections.sort(l, new Comparator<File>() { public int compare(File a, File b) { int r = number(a, 1) - number(b, 1); return r != 0 ? r : number(a, 2) - number(b, 2); } });
        return l;
    }

    private static int number(File f, int group) { Matcher m = FILE.matcher(f.getName()); return m.matches() ? Integer.parseInt(m.group(group)) : 0; }
    private int newest() { List<File> l = files(); return l.isEmpty() ? 0 : number(l.get(l.size() - 1), 1); }

    /** Deletes the oldest until one more part fits under the limit. */
    private void prune() throws IOException {
        List<File> l = files();
        long total = 0;
        for (File f : l) total += f.length();
        // A part can end one record over its size, and a record is under 64 KB.
        for (int i = 0; i < l.size() && total + partBytes + (1 << 16) > maxBytes; i++) {
            long n = l.get(i).length();
            if (!l.get(i).delete()) throw new IOException("can't delete " + l.get(i));
            total -= n;
        }
    }
}
