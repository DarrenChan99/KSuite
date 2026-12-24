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
    private static final int HISTORY = 6000, SEND_EVERY_MS = 50, LOGS = 2000, LOGS_PER_SEND = 100;
    private static final KDash I = new KDash();

    private final Constants constants = new Constants();
    private final Map<String, Integer> ids = new LinkedHashMap<>();
    private final Map<Integer, Double> now = new LinkedHashMap<>();
    private final ArrayDeque<String> history = new ArrayDeque<>();
    private final ArrayDeque<Object> logs = new ArrayDeque<>();
    private List<String> pending = new ArrayList<>();
    private List<Object> pendingLogs = new ArrayList<>();
    private final Map<String, Kind> kinds = new HashMap<>();
    private int tooMany;
    private final Queue<Runnable> changes = new ConcurrentLinkedQueue<>();
    private final Object lock = new Object();
    /** Held while samples or a hello go out, so a page never gets a sample twice. Take it before {@link #lock}. */
    private final Object sending = new Object();
    private Map<String, Object> uses = new LinkedHashMap<>();
    private Server server;
    private Robot robot;
    private String opMode = "", phase = "stopped", name = "Robot";
    private double battery = Double.NaN;
    private volatile long lastUpdate;
    private final long zero = System.nanoTime();
    private volatile boolean enabled = true;
    private int proposal;

    private KDash() { }

    // ---- what teams call ----

    /** Record one number for this loop. Use "group/name" to group signals. */
    public static void put(String signal, double value) {
        if (!I.enabled) return;
        synchronized (I.lock) { I.now.put(I.id(signal), value); }
    }

    public static void put(String signal, boolean value) { put(signal, value ? 1 : 0); }

    /** Draw the robot on the field. Metres and radians, x forward, y left. */
    public static void pose(double x, double y, double heading) { put("pose/x", x); put("pose/y", y); put("pose/heading", heading); }

    /** Call once at the end of each loop. Changes from the dashboard land here, so a value never changes halfway through a loop. */
    public static void update() { I.frame(); }

    public static void log(String level, String tag, String text) { I.addLog(level, tag, text); }

    // ---- what the adapter calls ----

    public static synchronized void start(Robot robot, String name, int port, FileSource files) throws IOException {
        stop();
        I.robot = robot;
        I.name = name;
        I.server = new Server(port, I.new Talk(), files == null ? null : files::open);
        Thread t = new Thread(I::sendLoop, "k-dash batch");
        t.setDaemon(true);
        t.start();
    }

    public interface FileSource { java.io.InputStream open(String path) throws IOException; }

    public static synchronized void stop() { if (I.server != null) { I.server.close(); I.server = null; } }
    public static int port() { return I.server.port(); }

    /** Off means no server and nothing recorded. Use it at events. */
    public static void setEnabled(boolean on) { I.enabled = on; if (!on) stop(); }

    public static void constants(Class<?>... classes) { for (Class<?> c : classes) I.constants.add(c); }
    /** Sends the constants again, after a hot reload. */
    public static void refresh() { I.broadcastHello(); }
    public static void clearConstants() { I.constants.clear(); }

    /** OpMode name to the constants its code can reach, from dash/scan. */
    public static void uses(Map<String, List<String>> map) { synchronized (I.lock) { I.uses = new LinkedHashMap<String, Object>(map); } I.broadcastHello(); I.all(I.stateJson()); }

    public static void state(String opMode, String phase) {
        synchronized (I.lock) { I.opMode = opMode; I.phase = phase; }
        I.all(I.stateJson());
    }

    public static void battery(double volts) { synchronized (I.lock) { I.battery = volts; } put("robot/battery", volts); }

    // ---- inside ----

    private int id(String signal) {
        Integer i = ids.get(signal);
        if (i != null) return i;
        i = ids.size();
        ids.put(signal, i);
        all(Json.write(Json.obj("k", "name", "id", i, "name", signal)));
        return i;
    }

    private void frame() {
        lastUpdate = System.nanoTime();
        drain();
        if (!enabled) return;
        synchronized (lock) {
            if (now.isEmpty()) return;
            StringBuilder b = new StringBuilder("[").append((System.nanoTime() - zero) / 1000000);
            for (Map.Entry<Integer, Double> e : now.entrySet()) { b.append(',').append(e.getKey()).append(','); Json.number(b, e.getValue()); }
            now.clear();
            String f = b.append(']').toString();
            if (server != null) pending.add(f);
            history.add(f);
            if (history.size() > HISTORY) history.poll();
        }
    }

    private void drain() { for (Runnable r; (r = changes.poll()) != null; ) r.run(); }

    private void sendLoop() {
        Server mine = server;
        int n = 0;
        while (server == mine && mine != null) {
            try { Thread.sleep(SEND_EVERY_MS); } catch (InterruptedException e) { return; }
            if (System.nanoTime() - lastUpdate > 250_000_000L) drain();
            synchronized (sending) {
                List<String> out;
                List<Object> said;
                synchronized (lock) {
                    if (n % 10 == 0) flushLogs(false);
                    if (tooMany > 0) { int left = tooMany; tooMany = 0; pendingLogs.add(keep(line(clock(), "W", "K Dash", left + " different log lines came too fast and were left out", 1))); }
                    out = pending; pending = new ArrayList<>();
                    said = pendingLogs; pendingLogs = new ArrayList<>();
                }
                if (!said.isEmpty()) mine.sendAll(Json.write(Json.obj("k", "logs", "l", said)));
                if (!out.isEmpty()) mine.sendAll("{\"k\":\"s\",\"f\":" + join(out) + "}");
            }
            if (++n % 20 == 0) mine.sendAll(stateJson());
        }
    }

    private static String join(Collection<String> l) {
        StringBuilder b = new StringBuilder("[");
        for (String s : l) { if (b.length() > 1) b.append(','); b.append(s); }
        return b.append(']').toString();
    }

    /** Lines that differ only in their numbers. A loop can print thousands a second, so each kind gets three at once, then two a second. */
    private static final class Kind { double free = 3; long seen; int skipped; String level, tag, text; }

    private long clock() { return (System.nanoTime() - zero) / 1000000; }

    private void addLog(String level, String tag, String text) {
        if (!enabled) return;
        if (text.length() > 1000) text = text.substring(0, 1000) + "...";
        StringBuilder key = new StringBuilder(level).append(tag).append('\n');
        for (int i = 0; i < text.length(); i++) { char c = text.charAt(i); if (c < '0' || c > '9') key.append(c); }
        synchronized (lock) {
            long t = clock();
            Kind k = kinds.get(key.toString());
            if (k == null) {
                if (kinds.size() >= 2000) { flushLogs(true); kinds.clear(); }
                kinds.put(key.toString(), k = new Kind());
            } else k.free = Math.min(3, k.free + (t - k.seen) / 500.0);
            k.seen = t; k.level = level; k.tag = tag; k.text = text;
            if (k.free < 1) { k.skipped++; return; }
            k.free--;
            push(t, k);
        }
    }

    /** The count says how many lines this one stands for. */
    private void push(long t, Kind k) {
        int count = k.skipped + 1;
        k.skipped = 0;
        if (server != null && pendingLogs.size() >= LOGS_PER_SEND) { tooMany += count; return; }
        Object l = keep(line(t, k.level, k.tag, k.text, count));
        if (server != null) pendingLogs.add(l);
    }

    private static Object line(long t, String level, String tag, String text, int count) { return Json.obj("t", t, "level", level, "tag", tag, "text", text, "n", count); }
    private Object keep(Object l) { logs.add(l); if (logs.size() > LOGS) logs.poll(); return l; }

    /** A burst that stopped still has its last line and its count waiting. */
    private void flushLogs(boolean all) {
        long t = clock();
        for (Kind k : kinds.values()) if (k.skipped > 0 && (all || t - k.seen > 500)) { k.skipped--; push(k.seen, k); }
    }

    private void all(String text) { Server s = server; if (s != null) s.sendAll(text); }

    private String stateJson() {
        synchronized (lock) { return Json.write(Json.obj("k", "state", "op", opMode, "phase", phase, "battery", battery, "agent", agentHere(), "uses", uses.get(opMode))); }
    }

    private boolean agentHere() { if (server != null) for (Server.Client c : server.clients) if (c.agent) return true; return false; }

    private String helloJson() {
        synchronized (lock) {
            String head = Json.write(Json.obj("k", "hello", "v", 1, "robot", name, "names", new ArrayList<>(ids.keySet()), "ops", robot.opModes(), "constants", constants.json(), "logs", new ArrayList<>(logs).subList(0, Math.max(0, logs.size() - pendingLogs.size()))));
            // The newest samples and log lines are still waiting to go to everyone.
            return head.substring(0, head.length() - 1) + ",\"f\":" + join(new ArrayList<>(history).subList(0, Math.max(0, history.size() - pending.size()))) + "}";
        }
    }

    private void broadcastHello() { Server s = server; if (s != null) synchronized (sending) { s.sendAll(helloJson()); } }

    private void toRole(boolean agent, Object msg) { String t = Json.write(msg); Server s = server; if (s != null) for (Server.Client c : s.clients) if (c.agent == agent) c.send(t); }

    private final class Talk implements Server.Handler {
        public void open(Server.Client c) { synchronized (sending) { synchronized (lock) { c.send(helloJson()); } } c.send(stateJson()); }
        public void close(Server.Client c) { if (c.agent) all(stateJson()); }

        public void message(final Server.Client c, String text) {
            Object o = Json.parse(text);
            if (!(o instanceof Map)) throw new IllegalArgumentException("expected an object");
            final Map<?, ?> m = (Map<?, ?>) o;
            String k = String.valueOf(m.get("k"));
            if (k.equals("agent")) { if (c.browser) throw new IllegalArgumentException("a web page can't be the agent"); c.agent = true; all(stateJson()); return; }
            if (!c.browser) {
                // The whole list of things an agent, or any program that isn't a web page, may do. It can suggest and talk. It can't change a value or run an OpMode.
                if (k.equals("reply")) toRole(false, Json.obj("k", "reply", "text", str(m, "text")));
                else if (k.equals("reading")) toRole(false, Json.obj("k", "reading", "what", str(m, "what")));
                else if (k.equals("propose")) {
                    Constants.Entry e = entry(m);
                    synchronized (lock) { proposal++; }
                    try { toRole(false, Json.obj("k", "propose", "n", proposal, "id", e.id, "from", e.get(), "to", m.get("value"), "why", str(m, "why"))); } catch (IllegalAccessException x) { throw new IllegalStateException(x); }
                } else throw new IllegalArgumentException("An agent can't do that. A person has to.");
                return;
            }
            if (k.equals("set")) {
                final Constants.Entry e = entry(m);
                final Object v = m.get("value");
                changes.add(new Runnable() { public void run() {
                    try { e.set(v); all(Json.write(Json.obj("k", "const", "id", e.id, "value", e.get(), "t", (System.nanoTime() - zero) / 1000000))); }
                    catch (Exception x) { c.send(Json.write(Json.obj("k", "error", "text", x.getMessage(), "id", e.id))); }
                } });
            } else if (k.equals("op")) {
                String cmd = str(m, "cmd");
                if (cmd.equals("init")) robot.init(str(m, "name")); else if (cmd.equals("start")) robot.start(); else if (cmd.equals("stop")) robot.stop();
                else throw new IllegalArgumentException("unknown command " + cmd);
            } else if (k.equals("chat")) {
                if (!agentHere()) throw new IllegalArgumentException("No agent is connected");
                toRole(true, Json.obj("k", "chat", "code", str(m, "code"), "text", str(m, "text"), "context", m.get("context")));
            } else throw new IllegalArgumentException("unknown message " + k);
        }

        private Constants.Entry entry(Map<?, ?> m) { Constants.Entry e = constants.get(str(m, "id")); if (e == null) throw new IllegalArgumentException("No constant called " + m.get("id")); return e; }
        private String str(Map<?, ?> m, String k) { Object v = m.get(k); if (!(v instanceof String)) throw new IllegalArgumentException("missing " + k); return (String) v; }
    }
}
