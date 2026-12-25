package org.ksuite.dash;

import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.util.*;
import java.util.concurrent.*;

/**
 * Talks to one Limelight for the pages, on its own threads. It is not a proxy: a page names a pipeline or a setting,
 * and this class builds the request. The only requests it can make are the ones written here, to the one address it was given.
 * Paths and methods: https://docs.limelightvision.io/docs/docs-limelight/apis/rest-http-api
 */
final class Limelight implements Closeable {
    /**
     * The settings a page may change, with the lowest and highest value K Dash sends. The names are the keys in real pipeline files.
     * The limits are not Limelight's: they are the ones a third-party tool uses (ConnorSawaya/limelight-training-recorder).
     */
    static final Map<String, double[]> SETTINGS = new LinkedHashMap<>();
    static {
        SETTINGS.put("exposure", new double[] {2, 3300});
        SETTINGS.put("lcgain", new double[] {1, 45});
        SETTINGS.put("black_level", new double[] {0, 40});
        SETTINGS.put("red_balance", new double[] {500, 2500});
        SETTINGS.put("blue_balance", new double[] {500, 2500});
    }
    private static final int MAX_JSON = 256 * 1024, IDLE_MS = 2000;

    private final String base;
    private final URL stream;
    private final Media.Slot video;
    private final BlockingQueue<Runnable> commands = new ArrayBlockingQueue<>(16);
    private volatile long looked = -IDLE_MS, watched = -IDLE_MS;
    private volatile boolean closed;
    private Thread poller, reader;
    private volatile HttpURLConnection live;

    // What the pages see. Guarded by this.
    private String error = "No answer yet", said = "", name = "", type = "";
    private Map<String, Object> results;
    private Double fps, temp;
    private int pipeline = -1;
    /** The current pipeline as the camera has it on disk. */
    private Map<String, Double> saved = new LinkedHashMap<>();
    /** Sent to the camera and not saved. The camera has no way to read these back, so they are what K Dash sent. */
    private final Map<String, Double> sent = new LinkedHashMap<>();
    /** By pipeline: what each setting was before K Dash first changed it. */
    private final Map<Integer, Map<String, Double>> before = new HashMap<>();

    Limelight(String host, int apiPort, int streamPort, Media.Slot video) {
        this.base = "http://" + host + ":" + apiPort;
        try { this.stream = new URL("http://" + host + ":" + streamPort + "/"); } catch (MalformedURLException e) { throw new IllegalArgumentException(e); }
        this.video = video;
    }

    /** A page is looking at the numbers. */
    synchronized void look() {
        looked = Media.now();
        if (!closed && (poller == null || !poller.isAlive())) {
            // Numbers from before the last page closed are old.
            error = "No answer yet"; results = null; fps = null; temp = null;
            // Nobody asked the camera in between, so it could have restarted and K Dash would not know.
            if (!sent.isEmpty()) said = "K Dash stopped watching for a while. If the camera restarted, unsaved changes are gone";
            poller = thread("k-dash limelight", this::poll);
        }
    }
    /** A page is looking at the picture. */
    synchronized void watch() {
        watched = Media.now();
        if (!closed && (reader == null || !reader.isAlive())) reader = thread("k-dash limelight video", this::read);
    }

    private static Thread thread(String name, Runnable r) { Thread t = new Thread(() -> { try { r.run(); } catch (Throwable ignored) { } }, name); t.setDaemon(true); t.start(); return t; }

    synchronized Map<String, Object> state() {
        List<Object> l = new ArrayList<>();
        Map<String, Double> was = before.get(pipeline);
        for (String k : SETTINGS.keySet()) if (error.isEmpty() && saved.containsKey(k))
            l.add(Json.obj("key", k, "min", SETTINGS.get(k)[0], "max", SETTINGS.get(k)[1], "saved", saved.get(k), "sent", sent.get(k), "was", was == null ? null : was.get(k)));
        return Json.obj("set", true, "error", error, "said", said, "name", name, "type", type, "fps", fps, "temp", temp, "pipeline", pipeline, "results", results, "settings", l);
    }

    // ---- what a page may ask for ----

    /** {"do": "pipeline", "index": 0..9}, {"do": "set", "key": one of SETTINGS, "value": number} or {"do": "save"}. */
    void command(Map<?, ?> m) {
        Object what = m.get("do");
        Runnable r;
        if ("pipeline".equals(what)) {
            Double i = num(m.get("index"));
            if (i == null || i != Math.rint(i) || i < 0 || i > 9) throw new IllegalArgumentException("A pipeline is a whole number from 0 to 9");
            final int index = i.intValue();
            r = () -> switchTo(index);
        } else if ("set".equals(what)) {
            final String key = String.valueOf(m.get("key"));
            double[] range = SETTINGS.get(key);
            final Double v = num(m.get("value"));
            if (range == null) throw new IllegalArgumentException("K Dash doesn't change " + key);
            if (v == null || !(v >= range[0] && v <= range[1])) throw new IllegalArgumentException(key + " goes from " + (int) range[0] + " to " + (int) range[1]);
            final Object shown = m.get("pipeline");
            r = () -> set(key, v, num(shown));
        } else if ("save".equals(what)) {
            final Object shown = m.get("pipeline");
            r = () -> save(num(shown));
        } else throw new IllegalArgumentException("unknown Limelight command");
        look();
        synchronized (this) { said = ""; }
        if (!commands.offer(r)) throw new IllegalArgumentException("The Limelight is busy. Try again");
    }

    private static Double num(Object o) {
        if (o instanceof Double) return (Double) o;
        if (o instanceof String) try { return Double.valueOf((String) o); } catch (NumberFormatException e) { return null; }
        return null;
    }

    private void switchTo(int index) {
        synchronized (this) { if (!sent.isEmpty()) { said = "Save or put back your changes before switching pipelines"; return; } }
        if (call("POST", "/pipeline-switch?index=" + index, null) == null) say("The Limelight did not switch");
    }

    /** The page says which pipeline it was showing, so a value never lands in another one. */
    private boolean still(Double shown) {
        synchronized (this) { if (shown != null && shown.intValue() == pipeline && pipeline >= 0) return true; said = "The pipeline changed. Nothing was sent"; return false; }
    }

    private void set(String key, double v, Double shown) {
        if (!still(shown)) return;
        synchronized (this) { if (!saved.containsKey(key)) { said = "This pipeline has no " + key; return; } }
        if (call("POST", "/update-pipeline", Json.write(Json.obj(key, v))) == null) { say("The Limelight did not take " + key); return; }
        synchronized (this) {
            Map<String, Double> was = before.get(pipeline);
            if (was == null) before.put(pipeline, was = new HashMap<>());
            if (!was.containsKey(key)) was.put(key, saved.get(key));
            if (saved.get(key) == v) sent.remove(key); else sent.put(key, v);
        }
    }

    private void save(Double shown) {
        if (!still(shown)) return;
        String body;
        synchronized (this) { if (sent.isEmpty()) return; body = Json.write(new LinkedHashMap<Object, Object>(sent)); }
        if (call("POST", "/update-pipeline?flush=1", body) == null) { say("Not saved. The Limelight did not answer"); return; }
        synchronized (this) { saved.putAll(sent); sent.clear(); }
    }

    private synchronized void say(String s) { said = s; }

    // ---- reading ----

    private void poll() {
        long status = 0, file = 0;
        int misses = 0;
        while (!closed && Media.now() - looked < IDLE_MS) {
            for (Runnable r; !closed && (r = commands.poll()) != null; ) r.run();
            Map<?, ?> res = json(call("GET", "/results", null));
            if (res == null) {
                synchronized (this) {
                    error = "No answer from the Limelight"; results = null; fps = null; temp = null;
                    // One slow answer is not a restart: the camera is still running what was sent.
                    if (++misses >= 3) {
                        if (!sent.isEmpty()) said = "The Limelight stopped answering. Changes that were not saved may be lost";
                        sent.clear(); saved = new LinkedHashMap<>(); pipeline = -1; file = 0;
                    }
                }
                pause(500);
                continue;
            }
            misses = 0;
            Double p = num(res.get("pID"));
            List<Object> tags = new ArrayList<>();
            if (res.get("Fiducial") instanceof List) for (Object o : (List<?>) res.get("Fiducial")) if (o instanceof Map && tags.size() < 32) tags.add(((Map<?, ?>) o).get("fID"));
            Double tl = num(res.get("tl")), cl = num(res.get("cl"));
            int index = p == null ? -1 : p.intValue();
            synchronized (this) {
                error = "";
                results = Json.obj("v", res.get("v"), "tx", num(res.get("tx")), "ty", num(res.get("ty")), "ta", num(res.get("ta")), "latency", tl == null || cl == null ? null : tl + cl, "tags", tags);
                if (index != pipeline) {
                    if (!sent.isEmpty()) said = "The pipeline changed. Changes that were not saved may be lost";
                    sent.clear(); saved = new LinkedHashMap<>(); pipeline = index; file = 0; status = 0;
                }
            }
            if (Media.now() - status > 1000) {
                status = Media.now();
                Map<?, ?> s = json(call("GET", "/status", null));
                synchronized (this) { if (s != null) { name = text(s.get("name")); type = text(s.get("pipelineType")); fps = num(s.get("fps")); temp = num(s.get("temp")); } }
            }
            // Read again now and then, so a save from the Limelight's own page shows up.
            if (index >= 0 && index <= 9 && Media.now() - file > 2000) {
                file = Media.now();
                Map<?, ?> f = json(call("GET", "/pipeline-atindex?index=" + index, null));
                Map<String, Double> now = new LinkedHashMap<>();
                if (f != null) for (String k : SETTINGS.keySet()) { Double v = num(f.get(k)); if (v != null) now.put(k, v); }
                synchronized (this) { saved = now; for (Iterator<Map.Entry<String, Double>> i = sent.entrySet().iterator(); i.hasNext(); ) { Map.Entry<String, Double> e = i.next(); if (e.getValue().equals(now.get(e.getKey()))) i.remove(); } }
            }
            pause(100);
        }
    }

    private static String text(Object o) { String s = o == null ? "" : String.valueOf(o); return s.length() > 60 ? s.substring(0, 60) : s; }
    private static void pause(long ms) { try { Thread.sleep(ms); } catch (InterruptedException e) { throw new IllegalStateException(e); } }

    private static Map<?, ?> json(String s) {
        if (s == null) return null;
        try { Object o = Json.parse(s); return o instanceof Map ? (Map<?, ?>) o : null; } catch (IllegalArgumentException e) { return null; }
    }

    /** One request, bounded in time and size. null when it didn't work. */
    private String call(String method, String path, String body) {
        HttpURLConnection c = null;
        try {
            c = (HttpURLConnection) new URL(base + path).openConnection(Proxy.NO_PROXY);
            c.setInstanceFollowRedirects(false);
            c.setRequestMethod(method);
            c.setConnectTimeout(500);
            c.setReadTimeout(body == null ? 800 : 3000);
            if (body != null) {
                c.setDoOutput(true);
                c.setRequestProperty("Content-Type", "application/json");
                try (OutputStream o = c.getOutputStream()) { o.write(body.getBytes(StandardCharsets.UTF_8)); }
            }
            if (c.getResponseCode() != 200) return null;
            try (InputStream in = c.getInputStream()) {
                ByteArrayOutputStream b = new ByteArrayOutputStream();
                byte[] buf = new byte[8192];
                long end = Media.now() + 2000;
                for (int n; (n = in.read(buf)) > 0; ) { b.write(buf, 0, n); if (b.size() > MAX_JSON || Media.now() > end) return null; }
                return new String(b.toByteArray(), StandardCharsets.UTF_8);
            }
        } catch (IOException e) {
            return null;
        } finally { if (c != null) c.disconnect(); }
    }

    /** The video is a multipart MJPEG stream. Every frame is read, so it stays current, and only the newest is kept. */
    private void read() {
        while (!closed && Media.now() - watched < IDLE_MS) {
            try {
                HttpURLConnection c = (HttpURLConnection) stream.openConnection(Proxy.NO_PROXY);
                c.setInstanceFollowRedirects(false);
                c.setConnectTimeout(500);
                c.setReadTimeout(2000);
                live = c;
                try (InputStream in = new BufferedInputStream(c.getInputStream(), 1 << 16)) {
                    int length = -1;
                    for (int lines = 0; !closed && Media.now() - watched < IDLE_MS; ) {
                        String l = line(in);
                        if (l.regionMatches(true, 0, "Content-Length:", 0, 15)) length = Integer.parseInt(l.substring(15).trim());
                        else if (l.isEmpty() && length >= 0) {
                            if (length > Media.MAX_JPEG) throw new IOException("frame too big");
                            byte[] d = new byte[length];
                            new DataInputStream(in).readFully(d);
                            video.put(d, 60);
                            length = -1; lines = 0;
                        } else if (++lines > 100) throw new IOException("not a video stream");
                    }
                } finally { c.disconnect(); }
            } catch (IOException | RuntimeException e) {
                if (!closed) { video.problem("No video from the Limelight"); pause(500); }
            }
        }
    }

    private static String line(InputStream in) throws IOException {
        StringBuilder b = new StringBuilder();
        for (int c; (c = in.read()) != '\n'; ) {
            if (c < 0) throw new EOFException();
            if (b.length() > 1000) throw new IOException("not a video stream");
            if (c != '\r') b.append((char) c);
        }
        return b.toString();
    }

    @Override public void close() {
        closed = true;
        commands.clear();
        HttpURLConnection c = live;
        if (c != null) try { c.disconnect(); } catch (RuntimeException ignored) { }
    }
}
