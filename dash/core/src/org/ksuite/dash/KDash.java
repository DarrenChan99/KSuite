package org.ksuite.dash;

import java.io.IOException;
import java.util.*;
import java.util.concurrent.ConcurrentLinkedQueue;

/**
 * K Dash on the robot. In your loop:
 *   KDash.put("flywheel/speed", speed);
 *   KDash.update();
 * Put @KTune on a class to change its public static fields live.
 */
public final class KDash {
    /** What K Dash needs from the robot. The FTC version is in dash/android. The simulator has its own. */
    public interface Robot {
        List<Map<String, Object>> opModes();
        void init(String name);
        void start();
        void stop();
    }

    public static final int PORT = 8003;
    private static final int SEND_EVERY_MS = 50, LOGS = 2000, LOGS_PER_SEND = 100, KINDS = 2000, MAX_SIGNALS = 1000;
    private static final KDash I = new KDash();

    /**
     * The robot loop takes this in put() and update(). Never build text, send, or call other code while holding it.
     * Order: {@link #applying} or {@link #sending} first, then this. {@link #logLock} is taken alone.
     */
    private final Object lock = new Object();
    private final Map<String, Integer> ids = new HashMap<>();
    private final List<String> names = new ArrayList<>();
    /** This loop's values by signal id, and the ids in the order they came. */
    private double[] value = new double[32];
    private boolean[] has = new boolean[32];
    private int[] order = new int[32], same = new int[0];
    private int count;
    /** What happened since the last send, in order: a Frame for each loop, or a message. */
    private List<Object> out = new ArrayList<>();
    private Map<String, List<String>> uses = new LinkedHashMap<>();
    private String opMode = "", phase = "stopped";
    private double battery = Double.NaN;

    /** A robot loop that only calls put() and update() never waits for this one. */
    private final Object logLock = new Object();
    private final Map<Long, Kind> kinds = new HashMap<>();
    private List<Line> pendingLogs = new ArrayList<>();
    private int tooMany;

    /** Held while something goes out, so a page gets everything once and in order. Threads of the robot app never take it. */
    private final Object sending = new Object();
    private final History history = new History();
    private final ArrayDeque<Line> logs = new ArrayDeque<>();
    private String lastState;
    private volatile boolean helloAll;

    /** Held while constants change. */
    private final Object applying = new Object();
    private final Queue<Runnable> changes = new ConcurrentLinkedQueue<>();
    /** True from the first update() of an OpMode until it stops. */
    private volatile boolean looping;
    private volatile long lastUpdate, phaseSince;

    private final Constants constants = new Constants();
    private volatile Server server;
    private volatile Robot robot;
    private volatile String name = "Robot";
    /** New each time the app starts. Every hub's own Wi-Fi has the same address, so an agent tells robots apart by this. */
    private final String run = UUID.randomUUID().toString();
    private final long zero = System.nanoTime();
    private volatile boolean enabled = true, showCost;
    private int proposal;
    private final Telemetry telemetry = new Telemetry();
    private volatile String llHost;
    private int llApi = 5807, llStream = 5800;
    private volatile int cameraFps = 15, cameraWidth = 640, cameraQuality = 60;
    private volatile boolean showTelemetry = true;
    /** What the Driver Station shows now. Only the newest goes out, so a fast sender costs no more than a slow one. */
    private volatile Map<String, Object> screen = screen(Collections.<String>emptyList(), " : ", " | ");
    /** The one last sent, and its text with passwords taken out. Only with {@link #sending} held. */
    private Map<String, Object> sentScreen = screen;
    private String shown = Json.write(screen);
    private static final int SCREEN_LINES = 100;
    /** Null unless a team turned recording on and the adapter said where. Written under {@link #lock}. */
    private volatile Recorder recorder;
    private boolean wantRecord;
    private java.io.File recordDir;

    private KDash() { }

    // ---- what teams call ----

    /** Record one number for this loop. Use "group/name" to group signals. */
    public static void put(String signal, double value) {
        if (!I.enabled && I.recorder == null) return;
        I.record(signal, value);
    }

    public static void put(String signal, boolean value) { put(signal, value ? 1 : 0); }

    /** Draw the robot on the field. Metres and radians, x forward, y left. */
    public static void pose(double x, double y, double heading) { put("pose/x", x); put("pose/y", y); put("pose/heading", heading); }

    /** Call once at the end of each loop. Changes from the dashboard land here, so a value never changes halfway through a loop, however long the loop takes. */
    public static void update() {
        if (!I.showCost) { I.frame(); return; }
        long t = System.nanoTime();
        I.frame();
        put("kdash/updateMs", (System.nanoTime() - t) / 1e6);
    }

    /** Off by default. On, the signal kdash/updateMs is how long the update() before took. It does not count put() or the sending thread. */
    public static void showCost(boolean on) { I.showCost = on; }

    /** Writes runs to a file on the robot, also while K Dash is off. Off by default, and stays on until the app restarts. */
    public static void record(boolean on) {
        synchronized (I.lock) {
            if (I.wantRecord == on) return;
            I.wantRecord = on;
            I.recorderFromHere(Recorder.REAL, Recorder.MAX_BYTES, Recorder.PART_BYTES);
        }
    }

    /** Where runs go. The adapter calls this. */
    public static void recordFolder(java.io.File dir) { record(dir, Recorder.REAL, Recorder.MAX_BYTES, Recorder.PART_BYTES); }

    /** For tests: another disk, smaller limits. */
    static Recorder record(java.io.File dir, Recorder.Disk disk, long maxBytes, int partBytes) {
        synchronized (I.lock) {
            if (I.recorder != null) { I.recorder.close(); I.recorder = null; }
            I.recordDir = dir;
            I.recorderFromHere(disk, maxBytes, partBytes);
            return I.recorder;
        }
    }

    /** Numbers in the team's ordinary FTC telemetry show as signals. On by default. */
    public static void showTelemetry(boolean on) { I.showTelemetry = on; }

    /** The lines on their way to the Driver Station, from the adapter. They don't count as the loop's update(). */
    public static void telemetry(Iterable<String> lines, String captionSeparator, String itemSeparator) {
        if (!I.showTelemetry || !I.enabled && I.recorder == null) return;
        if (I.enabled) I.screen = screen(lines, captionSeparator, itemSeparator);
        Map<String, Double> values = new LinkedHashMap<>();
        List<String> text = new ArrayList<>();
        I.telemetry.read(lines, captionSeparator, itemSeparator, values, text);
        for (String l : text) I.addLog("I", "Telemetry", l);
        if (values.isEmpty()) return;
        synchronized (I.lock) {
            int[] ids = new int[values.size()];
            double[] v = new double[ids.length];
            int n = 0;
            for (Map.Entry<String, Double> e : values.entrySet()) {
                int id = I.id(e.getKey());
                if (id >= 0) { ids[n] = id; v[n++] = e.getValue(); }
            }
            if (n > 0) I.emit(new Frame(I.clock(), Arrays.copyOf(ids, n), Arrays.copyOf(v, n)));
        }
    }

    private static Map<String, Object> screen(Iterable<String> lines, String captionSeparator, String itemSeparator) {
        List<Object> l = new ArrayList<>();
        for (String s : lines) { if (l.size() == SCREEN_LINES) break; if (s != null) l.add(s.length() > 1000 ? s.substring(0, Character.isHighSurrogate(s.charAt(999)) ? 999 : 1000) + "..." : s); }
        return Json.obj("k", "screen", "l", l, "c", captionSeparator, "i", itemSeparator);
    }

    public static void log(String level, String tag, String text) { I.addLog(level, tag, text); }

    // ---- camera and Limelight ----

    /** One camera picture, as JPEG bytes (up to 512 KB). Only the newest is kept. Make the JPEG off your loop, and only while cameraWanted(). */
    public static void camera(byte[] jpeg) {
        Server s = I.server;
        // A little under the cap's gap, so a sender that keeps time is not halved.
        if (s != null) s.media.camera.put(jpeg, 900 / I.cameraFps);
    }

    /** True while a page has the Camera panel open. False when K Dash is off. */
    public static boolean cameraWanted() { Server s = I.server; return s != null && s.media.camera.wanted(); }

    /** Defaults: 15 pictures a second, 640 pixels wide, JPEG quality 60. */
    public static void cameraLimits(int maxFps, int maxWidth, int quality) {
        I.cameraFps = Math.max(1, Math.min(30, maxFps));
        I.cameraWidth = Math.max(80, Math.min(1280, maxWidth));
        I.cameraQuality = Math.max(10, Math.min(95, quality));
    }
    public static int cameraFps() { return I.cameraFps; }
    public static int cameraWidth() { return I.cameraWidth; }
    public static int cameraQuality() { return I.cameraQuality; }

    /** Where the Limelight is, or null for none. The adapter sets 172.29.0.1. Call before start(). */
    public static void limelight(String host) { limelight(host, 5807, 5800); }
    /** Other ports, for a stand-in. */
    public static synchronized void limelight(String host, int apiPort, int streamPort) { I.llHost = host; I.llApi = apiPort; I.llStream = streamPort; }

    // ---- what the adapter calls ----

    public static synchronized void start(Robot robot, String name, int port, FileSource files) throws IOException {
        stop();
        I.robot = robot;
        I.name = name;
        I.server = new Server(port, I.new Talk(), files == null ? null : files::open, new Media(I.llHost, I.llApi, I.llStream));
        I.postState();
        final Server mine = I.server;
        Thread t = new Thread(() -> I.sendLoop(mine), "k-dash batch");
        t.setDaemon(true);
        t.start();
    }

    public interface FileSource { java.io.InputStream open(String path) throws IOException; }

    private static Runnable stopCamera;
    /** The Android adapter registers its worker only while the server is up. */
    public static synchronized boolean onCameraStop(Runnable stop) {
        if (I.server == null) return false;
        stopCamera = stop;
        return true;
    }

    public static synchronized void stop() {
        if (stopCamera != null) { stopCamera.run(); stopCamera = null; }
        if (I.server != null) { I.server.close(); I.server = null; }
    }
    public static int port() { return I.server.port(); }

    /** Off means no server: nothing leaves the robot. Use it at events. Recording to the robot's own disk is separate. */
    public static synchronized void setEnabled(boolean on) { I.enabled = on; if (!on) stop(); }

    public static void constants(Class<?>... classes) { for (Class<?> c : classes) I.constants.add(c); }
    /** Sends the constants again, after a hot reload. */
    public static void refresh() { I.helloAll = true; }
    public static void clearConstants() { I.constants.clear(); }

    /** OpMode name to the constants its code can reach, from dash/scan. */
    public static void uses(Map<String, List<String>> map) { synchronized (I.lock) { I.uses = new LinkedHashMap<>(map); } I.helloAll = true; I.postState(); }

    public static void state(String opMode, String phase) {
        if (phase.equals("init")) { I.telemetry.reset(); I.screen = screen(Collections.<String>emptyList(), " : ", " | "); }
        synchronized (I.applying) {
            synchronized (I.lock) {
                I.opMode = opMode; I.phase = phase;
                if (I.recorder != null) I.recorder.offer(new Recorder.State(I.clock(), opMode, phase));
            }
            if (!phase.equals("running")) I.looping = false;
            I.phaseSince = System.nanoTime();
        }
        I.postState();
    }

    public static void battery(double volts) { synchronized (I.lock) { I.battery = volts; } put("robot/battery", volts); }

    // ---- inside ----

    private long clock() { return (System.nanoTime() - zero) / 1000000; }

    /** Only with {@link #lock} held. */
    private void recorderFromHere(Recorder.Disk disk, long maxBytes, int partBytes) {
        if (!wantRecord) { if (recorder != null) recorder.close(); recorder = null; return; }
        if (recorder != null || recordDir == null) return;
        recorder = new Recorder(recordDir, disk, new Recorder.Source() {
            public String nameOf(int id) { synchronized (lock) { return names.get(id); } }
            public List<Object> constants() { return KDash.this.constants.json(); }
        }, maxBytes, partBytes, new Recorder.State(clock(), opMode, phase));
    }

    private void record(String signal, double v) {
        synchronized (lock) {
            int i = id(signal);
            if (i < 0) return;
            if (!has[i]) { has[i] = true; order[count++] = i; }
            value[i] = v;
        }
    }

    /** A signal's number, new if the name is, or -1 when there are too many. Only with {@link #lock} held. */
    private int id(String signal) {
        Integer known = ids.get(signal);
        if (known != null) return known;
        int i = names.size();
        if (i > MAX_SIGNALS) return -1;
        // One more than the limit, so the page shows why the rest is missing.
        if (i == MAX_SIGNALS) signal = "K Dash: too many signals. Is there a number in the name?";
        ids.put(signal, i);
        names.add(signal);
        if (i >= value.length) { value = Arrays.copyOf(value, i * 2); has = Arrays.copyOf(has, i * 2); order = Arrays.copyOf(order, i * 2); }
        post(Json.obj("k", "name", "id", i, "name", signal));
        return i;
    }

    private void frame() {
        lastUpdate = System.nanoTime();
        looping = true;
        if (!changes.isEmpty()) synchronized (applying) { apply(); }
        if (!enabled && recorder == null) return;
        synchronized (lock) {
            if (count == 0) return;
            boolean match = same.length == count;
            for (int i = 0; match && i < count; i++) match = same[i] == order[i];
            if (!match) same = Arrays.copyOf(order, count);
            double[] v = new double[count];
            for (int i = 0; i < count; i++) { v[i] = value[same[i]]; has[same[i]] = false; }
            count = 0;
            emit(new Frame(clock(), same, v));
        }
    }

    /** One loop's samples, to the pages and the file. Only with {@link #lock} held. */
    private void emit(Frame f) {
        if (server != null) out.add(f);
        if (recorder != null && !phase.equals("stopped")) recorder.offer(f);
    }

    private void tell(Constants.Entry e, Object now, boolean code) {
        e.said = now;
        post(Json.obj("k", "const", "id", e.id, "value", now, "t", clock(), "code", code));
        synchronized (lock) { if (recorder != null) recorder.offer(new Recorder.Change(clock(), e.id, now)); }
    }

    /** An OpMode can write to a constant too. Looked at without holding up the loop, and checked again before it is sent. */
    private void notice() {
        List<Constants.Entry> l = constants.moved();
        if (!l.isEmpty()) synchronized (applying) { for (Constants.Entry e : l) try { Object now = e.get(); if (!java.util.Objects.equals(now, e.said)) tell(e, now, true); } catch (IllegalAccessException | IllegalStateException ignored) { } }
    }

    private void apply() { for (Runnable r; (r = changes.poll()) != null; ) r.run(); }

    /** Changes can only wait for update() if a loop calls it. This is for a stopped robot, for init, and for an OpMode that never calls it. */
    private void applyWithoutLoop() {
        if (changes.isEmpty()) return;
        synchronized (applying) {
            long t = System.nanoTime();
            boolean running;
            synchronized (lock) { running = phase.equals("running"); }
            if (running ? !looping && t - phaseSince > 2_000_000_000L : t - lastUpdate > 250_000_000L) apply();
        }
    }

    /** Sends a message in its place between the samples. */
    private void post(Object message) { synchronized (lock) { if (server != null) out.add(message); } }

    private void postState() {
        synchronized (lock) {
            int pages = 0;
            boolean agent = false;
            Server s = server;
            if (s != null) for (Server.Client c : s.clients) { if (c.agent) agent = true; if (c.browser) pages++; }
            post(Json.obj("k", "state", "t", clock(), "op", opMode, "phase", phase, "battery", battery, "agent", agent, "pages", pages, "uses", uses.get(opMode)));
        }
    }

    private void sendLoop(Server mine) {
        for (int n = 1; server == mine; n++) {
            try { Thread.sleep(SEND_EVERY_MS); } catch (InterruptedException e) { return; }
            try {
                applyWithoutLoop();
                if (n % 20 == 0) postState();
                if (n % 5 == 0) notice();
                Object ops = helloAll ? opModes() : null;
                synchronized (sending) {
                    if (server != mine) return;
                    sendWaiting(mine, n % 10 == 0);
                    sendScreen(mine);
                    if (ops != null) { helloAll = false; for (Server.Client c : mine.clients) if (c.ready) greet(c, ops); }
                }
            } catch (Throwable e) { /* On Android this would close the robot app. The next round tries again. */ }
        }
    }

    /** Only with {@link #sending} held. */
    private void sendWaiting(Server to, boolean flush) {
        List<Object> now;
        synchronized (lock) { now = out; out = new ArrayList<>(); }
        // After the samples, so every line from before a message is here when that message goes out.
        List<Line> said = takeLogs(flush);
        List<Frame> frames = new ArrayList<>();
        int at = 0, newNames = 0;
        for (Object o : now) if (o instanceof Map && ((Map<?, ?>) o).get("k").equals("name")) newNames++;
        // One hello with every name, not a thousand small messages. They would fill a page's queue and drop it.
        if (newNames > 100) helloAll = true;
        for (Object o : now) {
            if (o instanceof Frame) { frames.add((Frame) o); history.add((Frame) o); continue; }
            Map<?, ?> m = (Map<?, ?>) o;
            if (newNames > 100 && m.get("k").equals("name")) continue;
            boolean state = m.get("k").equals("state");
            if (state) at = send(to, said, at, (Long) m.get("t"), frames);
            String text = Json.write(m);
            if (state) lastState = text;
            to.sendAll(text);
        }
        send(to, said, at, Long.MAX_VALUE, frames);
    }

    private void sendScreen(Server to) {
        Map<String, Object> now = screen;
        if (now == sentScreen) return;
        sentScreen = now;
        List<Object> l = new ArrayList<>();
        for (Object s : (List<?>) now.get("l")) l.add(Line.hide((String) s));
        String text = Json.write(Json.obj("k", "screen", "l", l, "c", now.get("c"), "i", now.get("i")));
        if (!text.equals(shown)) to.sendAll(shown = text);
    }

    /** The log lines up to a moment, then the samples. Returns where the next line is. */
    private int send(Server to, List<Line> said, int at, long until, List<Frame> frames) {
        int end = at;
        boolean heard = to.anyone();
        List<Object> l = new ArrayList<>();
        for (; end < said.size() && said.get(end).t <= until; end++) { if (heard) l.add(said.get(end).json()); logs.add(said.get(end)); if (logs.size() > LOGS) logs.poll(); }
        if (!l.isEmpty()) to.sendAll(Json.write(Json.obj("k", "logs", "l", l)));
        if (!heard) frames.clear();
        if (frames.isEmpty()) return end;
        StringBuilder b = new StringBuilder("{\"k\":\"s\",\"f\":[");
        for (int i = 0; i < frames.size(); i++) { if (i > 0) b.append(','); frames.get(i).write(b); }
        to.sendAll(b.append("]}").toString());
        frames.clear();
        return end;
    }

    /** Everything so far. Only with {@link #sending} held, right after {@link #sendWaiting}. */
    private void greet(Server.Client c, Object ops) {
        List<String> all;
        synchronized (lock) { all = new ArrayList<>(names); }
        List<Line> said = new ArrayList<>(logs);
        Collections.sort(said, Line.BY_TIME);
        c.send(new Hello(Json.obj("k", "hello", "v", 1, "robot", name, "run", run, "names", all, "ops", ops, "constants", constants.json()), said, history.all()));
        c.ready = true;
        if (lastState != null) c.send(lastState);
        c.send(shown);
    }

    private Object opModes() { try { return robot.opModes(); } catch (RuntimeException e) { return new ArrayList<>(); } }

    /** Lines that differ only in their numbers. A loop can print thousands a second, so each kind gets three at once, then two a second. */
    private static final class Kind { double free = 3; long seen; int skipped; String level, tag, text; }

    private void addLog(String level, String tag, String text) {
        if (!enabled) return;
        level = String.valueOf(level); tag = String.valueOf(tag); text = String.valueOf(text);
        if (text.length() > 1000) text = text.substring(0, Character.isHighSurrogate(text.charAt(999)) ? 999 : 1000) + "...";
        // A 64 bit hash (FNV-1a) in place of the text itself. Two kinds with the same one would only share a limit.
        long h = 0xcbf29ce484222325L;
        for (int i = 0; i < level.length(); i++) h = (h ^ level.charAt(i)) * 0x100000001b3L;
        for (int i = 0; i < tag.length(); i++) h = (h ^ tag.charAt(i)) * 0x100000001b3L;
        h = (h ^ '\n') * 0x100000001b3L;
        for (int i = 0; i < text.length(); i++) { char c = text.charAt(i); if (c < '0' || c > '9') h = (h ^ c) * 0x100000001b3L; }
        synchronized (logLock) {
            long t = clock();
            Kind k = kinds.get(h);
            if (k == null) {
                if (kinds.size() >= KINDS) { flushLogs(true); kinds.clear(); }
                kinds.put(h, k = new Kind());
            } else k.free = Math.min(3, k.free + (t - k.seen) / 500.0);
            k.seen = t; k.level = level; k.tag = tag; k.text = text;
            if (k.free < 1) { k.skipped++; return; }
            k.free--;
            push(t, k);
        }
    }

    /** The count says how many lines this one stands for. In a flood, warnings and errors still have room. */
    private void push(long t, Kind k) {
        int n = k.skipped + 1;
        k.skipped = 0;
        if (server == null) return;
        if (pendingLogs.size() >= ("WEFA".contains(k.level) ? 2 : 1) * LOGS_PER_SEND) { tooMany += n; return; }
        pendingLogs.add(new Line(t, k.level, k.tag, k.text, n));
    }

    /** A burst that stopped still has its last line and its count waiting. */
    private void flushLogs(boolean all) {
        long t = clock();
        for (Kind k : kinds.values()) if (k.skipped > 0 && (all || t - k.seen > 500)) { k.skipped--; push(k.seen, k); }
    }

    private List<Line> takeLogs(boolean flush) {
        List<Line> l;
        synchronized (logLock) {
            if (flush) flushLogs(false);
            if (tooMany > 0) { pendingLogs.add(new Line(clock(), "W", "K Dash", tooMany + " different log lines came too fast and were left out", 1)); tooMany = 0; }
            l = pendingLogs; pendingLogs = new ArrayList<>();
        }
        for (int i = 0; i < l.size(); i++) { Line x = l.get(i); String safe = Line.hide(x.text); if (!safe.equals(x.text)) l.set(i, new Line(x.t, x.level, x.tag, safe, x.n)); }
        Collections.sort(l, Line.BY_TIME);
        return l;
    }

    private boolean agentHere() { Server s = server; if (s != null) for (Server.Client c : s.clients) if (c.agent) return true; return false; }

    private void toRole(boolean agent, Object msg) { String t = Json.write(msg); Server s = server; if (s != null) for (Server.Client c : s.clients) if (c.agent == agent) c.send(t); }

    private final class Talk implements Server.Handler {
        public void open(Server.Client c) {
            Object ops = opModes();
            synchronized (sending) { Server s = server; if (s == null) { c.close(); return; } sendWaiting(s, false); greet(c, ops); }
            postState();
        }
        public void close(Server.Client c) { postState(); }

        public void message(final Server.Client c, String text) {
            Object o = Json.parse(text);
            if (!(o instanceof Map)) throw new IllegalArgumentException("expected an object");
            final Map<?, ?> m = (Map<?, ?>) o;
            String k = String.valueOf(m.get("k"));
            if (k.equals("agent")) { if (c.browser) throw new IllegalArgumentException("a web page can't be the agent"); Object code = m.get("code"); c.code = code instanceof String ? (String) code : null; c.agent = true; postState(); return; }
            if (!c.browser) {
                // The whole list of things an agent, or any program that isn't a web page, may do. It can suggest and talk. It can't change a value or run an OpMode.
                if (k.equals("reply")) toRole(false, Json.obj("k", "reply", "text", str(m, "text")));
                else if (k.equals("reading")) toRole(false, Json.obj("k", "reading", "what", str(m, "what")));
                else if (k.equals("propose")) {
                    Constants.Entry e = entry(m);
                    int n;
                    synchronized (this) { n = ++proposal; }
                    try { toRole(false, Json.obj("k", "propose", "n", n, "id", e.id, "from", e.get(), "to", m.get("value"), "why", str(m, "why"))); } catch (IllegalAccessException x) { throw new IllegalStateException(x); }
                } else throw new IllegalArgumentException("An agent can't do that. A person has to.");
                return;
            }
            if (k.equals("set")) {
                final Constants.Entry e = entry(m);
                final Object v = m.get("value");
                changes.add(new Runnable() { public void run() {
                    try {
                        e.set(v);
                        Object now = e.get();
                        tell(e, now, false);
                    }
                    catch (Throwable x) { c.send(Json.write(Json.obj("k", "error", "text", x.getMessage(), "id", e.id))); }
                } });
            } else if (k.equals("op")) {
                String cmd = str(m, "cmd");
                if (cmd.equals("init")) robot.init(str(m, "name")); else if (cmd.equals("start")) robot.start(); else if (cmd.equals("stop")) robot.stop();
                else throw new IllegalArgumentException("unknown command " + cmd);
            } else if (k.equals("chat")) {
                if (!agentHere()) throw new IllegalArgumentException("No agent is connected");
                chat(str(m, "code"), str(m, "text"), m.get("context"));
            } else if (k.equals("limelight")) {
                // Only web pages get here: a program that isn't one was turned away above.
                Server s = server;
                if (s == null || s.media.limelight == null) throw new IllegalArgumentException("No Limelight is set up");
                s.media.limelight.command(m);
            } else throw new IllegalArgumentException("unknown message " + k);
        }

        /** With two agents connected, the code says which one is asked. A code that fits nobody goes to all, so each counts the wrong guess, and one answers. */
        private void chat(String code, String text, Object context) {
            Server s = server;
            if (s == null) return;
            boolean found = false, quiet = false;
            for (Server.Client c : s.clients) if (c.agent && code.equals(c.code)) found = true;
            for (Server.Client c : s.clients) if (c.agent && (!found || code.equals(c.code))) {
                c.send(Json.write(Json.obj("k", "chat", "code", code, "text", found || c.code == null ? text : "", "context", found || c.code == null ? context : null, "quiet", quiet)));
                quiet = true;
            }
        }

        private Constants.Entry entry(Map<?, ?> m) { Constants.Entry e = constants.get(str(m, "id")); if (e == null) throw new IllegalArgumentException("No constant called " + m.get("id")); return e; }
        private String str(Map<?, ?> m, String k) { Object v = m.get(k); if (!(v instanceof String)) throw new IllegalArgumentException("missing " + k); return (String) v; }
    }
}
