package org.firstinspires.ftc.teamcode.sim;

import com.sun.net.httpserver.*;
import java.awt.BasicStroke;
import java.awt.Color;
import java.awt.Font;
import java.awt.Graphics2D;
import java.awt.image.BufferedImage;
import java.io.*;
import java.net.*;
import java.util.*;
import java.util.concurrent.*;
import javax.imageio.ImageIO;

/**
 * A stand-in Limelight for the simulator and the tests: the documented REST paths and an MJPEG stream, on this computer only.
 * No real Limelight was used to make it, so it follows the documentation and nothing else. The scene is invented.
 */
public final class FakeLimelight implements Closeable {
    private final HttpServer api = server(), video = server();
    /** Every request, as "POST /pipeline-switch?index=1 body". */
    public final List<String> asked = Collections.synchronizedList(new ArrayList<String>());
    /** As on disk, and as running. */
    private final Map<String, Double> saved = new LinkedHashMap<>(), running = new LinkedHashMap<>();
    private volatile int pipeline;
    public volatile boolean garbage, down;
    private volatile boolean closed;
    /** This many requests for results fail, then it carries on. */
    public volatile int hiccups;

    public FakeLimelight() throws IOException {
        for (Object[] s : new Object[][] {{"exposure", 1200.0}, {"lcgain", 15.0}, {"black_level", 0.0}, {"red_balance", 1200.0}, {"blue_balance", 1975.0}}) saved.put((String) s[0], (Double) s[1]);
        running.putAll(saved);
        api.createContext("/", x -> { try { api(x); } finally { x.close(); } });
        video.createContext("/", x -> { try { video(x); } catch (IOException gone) { /* The reader left. */ } finally { x.close(); } });
        api.start(); video.start();
    }

    private static HttpServer server() {
        try {
            HttpServer s = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
            s.setExecutor(Executors.newCachedThreadPool(r -> { Thread t = new Thread(r, "fake limelight"); t.setDaemon(true); return t; }));
            return s;
        } catch (IOException e) { throw new UncheckedIOException(e); }
    }

    public int apiPort() { return api.getAddress().getPort(); }
    public int videoPort() { return video.getAddress().getPort(); }

    private void api(HttpExchange x) throws IOException {
        String path = x.getRequestURI().toString(), method = x.getRequestMethod();
        String body = read(x.getRequestBody());
        asked.add((method + " " + path + " " + body).trim());
        if (down) { x.sendResponseHeaders(500, -1); return; }
        if (hiccups > 0 && path.equals("/results")) { hiccups--; x.sendResponseHeaders(500, -1); return; }
        String out = null;
        if (method.equals("GET") && path.equals("/results")) {
            double[] p = tag();
            boolean seen = pipeline == 0;
            out = String.format(Locale.ROOT, "{\"v\":%d,\"pID\":%d,\"tx\":%.2f,\"ty\":%.2f,\"ta\":%.2f,\"tl\":18,\"cl\":4,\"Fiducial\":[%s]}", seen ? 1 : 0, pipeline,
                seen ? (p[0] - 320) / 320 * 27.25 : 0, seen ? (p[1] - 240) / 240 * 21 : 0, seen ? p[2] * p[2] / (640 * 480) * 100 : 0, seen ? "{\"fID\":7,\"fam\":\"36H11C\"}" : "");
        } else if (method.equals("GET") && path.equals("/status")) out = "{\"name\":\"simulated\",\"pipelineIndex\":" + pipeline + ",\"pipelineType\":\"pipe_fiducial\",\"fps\":50,\"temp\":55}";
        else if (method.equals("GET") && path.startsWith("/pipeline-atindex?index=")) out = json(saved);
        else if (method.equals("POST") && path.startsWith("/pipeline-switch?index=")) { pipeline = Integer.parseInt(path.substring(path.indexOf('=') + 1)); synchronized (this) { running.clear(); running.putAll(saved); } out = "{}"; }
        else if (method.equals("POST") && (path.equals("/update-pipeline") || path.equals("/update-pipeline?flush=1"))) {
            synchronized (this) {
                for (String pair : body.replaceAll("[{}\"]", "").split(",")) { String[] kv = pair.split(":"); if (kv.length == 2 && running.containsKey(kv[0])) running.put(kv[0], Double.valueOf(kv[1])); }
                if (path.endsWith("flush=1")) { saved.clear(); saved.putAll(running); }
            }
            out = "{}";
        }
        if (out == null) { x.sendResponseHeaders(404, -1); return; }
        if (garbage) out = "{\"v\":1,\"tx\":[[[[";
        byte[] d = out.getBytes("UTF-8");
        x.sendResponseHeaders(200, d.length);
        x.getResponseBody().write(d);
    }

    private synchronized String json(Map<String, Double> m) {
        StringBuilder b = new StringBuilder("{\"pipeline_type\":3");
        for (Map.Entry<String, Double> e : m.entrySet()) b.append(",\"").append(e.getKey()).append("\":").append(e.getValue());
        return b.append('}').toString();
    }
    public synchronized double saved(String key) { return saved.get(key); }
    public synchronized double running(String key) { return running.get(key); }

    private void video(HttpExchange x) throws IOException {
        asked.add("VIDEO");
        x.getResponseHeaders().set("Content-Type", "multipart/x-mixed-replace; boundary=frame");
        x.sendResponseHeaders(200, 0);
        OutputStream out = x.getResponseBody();
        while (!closed && !down) {
            byte[] d = garbage ? new byte[] {1, 2, 3} : picture(running("exposure"), running("lcgain"), running("black_level"), pipeline == 0);
            out.write(("--frame\r\nContent-Type: image/jpeg\r\nContent-Length: " + d.length + "\r\n\r\n").getBytes("US-ASCII"));
            out.write(d); out.write("\r\n".getBytes("US-ASCII")); out.flush();
            try { Thread.sleep(66); } catch (InterruptedException e) { return; }
        }
    }

    private static double[] tag() {
        double t = System.nanoTime() / 1e9;
        return new double[] {320 + Math.sin(t * 0.7) * 190, 240 + Math.sin(t * 1.3) * 70, 92 + Math.sin(t * 0.45) * 30};
    }

    /** A tag moving over a floor, as a JPEG, marked SIMULATED. Also the simulator's webcam. */
    public static byte[] picture(double exposure, double gain, double black, boolean outline) throws IOException {
        BufferedImage img = new BufferedImage(640, 480, BufferedImage.TYPE_INT_RGB);
        Graphics2D g = img.createGraphics();
        g.setColor(new Color(0x4a4d52)); g.fillRect(0, 0, 640, 202); g.setColor(new Color(0x6b6459)); g.fillRect(0, 202, 640, 278);
        g.setColor(new Color(0x7d766a)); g.setStroke(new BasicStroke(2));
        for (int i = -6; i <= 6; i++) g.drawLine(320 + i * 30, 202, 320 + i * 150, 480);
        for (int y : new int[] {230, 278, 346, 432}) g.drawLine(0, y, 640, y);
        double[] p = tag();
        int s = (int) p[2], x = (int) p[0] - s / 2, y = (int) p[1] - s / 2;
        g.setColor(new Color(0xeeeeee)); g.fillRect(x - s / 7, y - s / 7, s * 9 / 7, s * 9 / 7);
        g.setColor(new Color(0x111111)); g.fillRect(x, y, s, s);
        g.setColor(new Color(0xeeeeee));
        for (int[] c : new int[][] {{1, 1}, {2, 1}, {4, 1}, {3, 2}, {1, 3}, {4, 3}, {2, 4}, {3, 4}}) g.fillRect(x + c[0] * s / 6, y + c[1] * s / 6, s / 6, s / 6);
        double light = Math.sqrt(exposure / 1200 * gain / 15) - black / 60;
        g.setColor(light < 1 ? new Color(0, 0, 0, (int) (255 * Math.min(0.95, 1 - light))) : new Color(255, 255, 255, (int) (255 * Math.min(0.8, (light - 1) / 2))));
        g.fillRect(0, 0, 640, 480);
        if (outline) { g.setColor(new Color(0x5fd39a)); g.setStroke(new BasicStroke(4)); g.drawRect(x, y, s, s); }
        g.setColor(new Color(0, 0, 0, 200)); g.fillRect(10, 10, 138, 30);
        g.setColor(Color.WHITE); g.setFont(new Font(Font.SANS_SERIF, Font.BOLD, 18)); g.drawString("SIMULATED", 24, 31);
        g.dispose();
        ByteArrayOutputStream b = new ByteArrayOutputStream();
        ImageIO.write(img, "jpg", b);
        return b.toByteArray();
    }

    private static String read(InputStream in) throws IOException {
        ByteArrayOutputStream b = new ByteArrayOutputStream();
        byte[] buf = new byte[4096];
        for (int n; (n = in.read(buf)) > 0 && b.size() < 65536; ) b.write(buf, 0, n);
        return b.toString("UTF-8");
    }

    @Override public void close() { closed = true; api.stop(0); video.stop(0); }
}
