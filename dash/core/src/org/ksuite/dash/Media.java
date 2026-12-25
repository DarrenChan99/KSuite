package org.ksuite.dash;

import java.io.*;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Pictures and the Limelight, over plain HTTP from the same port, so a big picture never sits in front of samples on the live connection.
 * A page asks for the next picture when it has drawn the last one. So there is never a queue: a slow laptop just skips pictures.
 * It lives and dies with the server: turning K Dash off closes all of it.
 */
final class Media implements Closeable {
    static final int MAX_JPEG = 512 * 1024;
    private static final int MAX_WAITING = 8;
    /** A page that stopped asking this long ago is gone, and nothing more is encoded for it. */
    private static final long WANTED_MS = 1500;

    /** The newest picture only. */
    static final class Slot {
        private byte[] jpeg;
        private long seq, at;
        private String problem = "";
        private volatile long asked = -1;

        boolean wanted() { long a = asked; return a >= 0 && now() - a < WANTED_MS; }

        synchronized void put(byte[] d, int minGapMs) {
            if (d == null || d.length < 4 || (d[0] & 255) != 0xFF || (d[1] & 255) != 0xD8 || (d[d.length - 2] & 255) != 0xFF || (d[d.length - 1] & 255) != 0xD9) { problem = "The last picture was not a JPEG"; return; }
            if (d.length > MAX_JPEG) { problem = "The last picture was over 512 KB. Send a smaller one"; return; }
            long t = now();
            if (seq > 0 && t - at < minGapMs) return;
            jpeg = d.clone(); at = t; seq++; problem = "";
            notifyAll();
        }
        synchronized void problem(String p) { problem = p; }
    }

    final Slot camera = new Slot(), video = new Slot();
    final Limelight limelight;
    /** Picture requests being answered, by when they began. */
    private final Map<Socket, Long> waiting = new ConcurrentHashMap<>();
    private volatile boolean closed;

    Media(String host, int apiPort, int streamPort) { limelight = host == null ? null : new Limelight(host, apiPort, streamPort, video); }

    static long now() { return System.nanoTime() / 1000000; }

    /** GET media/camera, media/limelight (both: ?after=the last number seen) or media/limelight.json. */
    void serve(Socket s, OutputStream out, String target) throws IOException, InterruptedException {
        // A laptop that went to sleep mid-picture holds its place for ever otherwise.
        for (Map.Entry<Socket, Long> e : waiting.entrySet()) if (now() - e.getValue() > 10000) Server.quiet(e.getKey());
        int q = target.indexOf('?');
        String path = q < 0 ? target : target.substring(0, q);
        // The numbers are small and never wait, so pictures can't crowd them out.
        if (path.endsWith("/limelight.json")) {
            if (closed) return;
            if (limelight != null) limelight.look();
            reply(out, "200 OK", "application/json", "", Json.write(limelight == null ? Json.obj("set", false) : limelight.state()).getBytes(StandardCharsets.UTF_8));
            return;
        }
        if (closed || waiting.size() >= MAX_WAITING) { reply(out, "503 Busy", "text/plain", "", "too many pictures being fetched".getBytes()); return; }
        waiting.put(s, now());
        try {
            if (closed) return;
            long after = -1;
            if (q >= 0 && target.startsWith("after=", q + 1)) try { after = Long.parseLong(target.substring(q + 7)); } catch (NumberFormatException ignored) { }
            if (path.endsWith("/camera")) picture(out, camera, after);
            else if (path.endsWith("/limelight")) { if (limelight != null) limelight.watch(); picture(out, video, after); }
            else reply(out, "404 Not Found", "text/plain", "", "not found".getBytes());
        } finally { waiting.remove(s); }
    }

    /** Waits up to half a second for a picture newer than the page has. X-Age is how old it is, in ms. */
    private void picture(OutputStream out, Slot slot, long after) throws IOException, InterruptedException {
        slot.asked = now();
        byte[] d = null;
        String head;
        synchronized (slot) {
            for (long end = now() + 500, left; !closed && (slot.seq == 0 || slot.seq == after) && (left = end - now()) > 0; ) slot.wait(left);
            if (slot.seq > 0 && slot.seq != after) d = slot.jpeg;
            head = "X-Seq: " + slot.seq + "\r\nX-Age: " + (slot.seq == 0 ? -1 : now() - slot.at) + "\r\nX-Problem: " + slot.problem.replaceAll("[^ -~]", "?") + "\r\n";
        }
        if (closed) return;
        if (d == null) reply(out, "204 No Content", "image/jpeg", head, new byte[0]);
        else reply(out, "200 OK", "image/jpeg", head, d);
    }

    private static void reply(OutputStream out, String status, String type, String more, byte[] body) throws IOException {
        out.write(("HTTP/1.1 " + status + "\r\nContent-Type: " + type + "\r\nContent-Length: " + body.length + "\r\n" + more + "Cache-Control: no-store\r\nX-Content-Type-Options: nosniff\r\nCross-Origin-Resource-Policy: same-origin\r\nConnection: close\r\n\r\n").getBytes(StandardCharsets.US_ASCII));
        out.write(body);
        out.flush();
    }

    @Override public void close() {
        closed = true;
        if (limelight != null) limelight.close();
        for (Socket s : waiting.keySet()) Server.quiet(s);
        for (Slot x : new Slot[] {camera, video}) synchronized (x) { x.notifyAll(); }
    }
}
