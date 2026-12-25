package org.ksuite.dash;

import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.*;
import java.util.concurrent.*;

/** One port for the page and the live connection. A slow laptop is dropped. It never slows the robot. */
final class Server implements Closeable {
    interface Handler { void open(Client c); void message(Client c, String text); void close(Client c); }
    interface Files { InputStream open(String path) throws IOException; }

    private static final int MAX_MESSAGE = 256 * 1024, MAX_QUEUE = 800, MAX_CLIENTS = 8;
    private final ServerSocket socket;
    private final Handler handler;
    private final Files files;
    final Media media;
    final Set<Client> clients = Collections.newSetFromMap(new ConcurrentHashMap<Client, Boolean>());

    Server(int port, Handler handler, Files files, Media media) throws IOException {
        this.media = media;
        this.handler = handler;
        this.files = files;
        socket = new ServerSocket();
        socket.setReuseAddress(true);
        socket.bind(new InetSocketAddress(port));
        thread("k-dash accept", this::accept);
    }

    int port() { return socket.getLocalPort(); }

    /** On Android an error that nobody catches, on any thread, closes the whole robot app. */
    private static void thread(String name, Runnable r) { Thread t = new Thread(() -> { try { r.run(); } catch (Throwable ignored) { } }, name); t.setDaemon(true); t.start(); }

    private void accept() {
        while (!socket.isClosed()) try {
            Socket s = socket.accept();
            thread("k-dash client", () -> { try { serve(s); } catch (Throwable e) { quiet(s); } });
        } catch (Throwable e) {
            // Out of files or threads. Trying again at once would use a whole core.
            if (!socket.isClosed()) try { Thread.sleep(200); } catch (InterruptedException x) { return; }
        }
    }

    static void quiet(Closeable c) { try { c.close(); } catch (IOException ignored) { } }

    private void serve(Socket s) throws Exception {
        s.setSoTimeout(15000);
        s.setTcpNoDelay(true);
        InputStream in = new BufferedInputStream(s.getInputStream());
        String[] first = line(in).split(" ");
        Map<String, String> h = new HashMap<>();
        for (String l; !(l = line(in)).isEmpty(); ) {
            if (h.size() > 64) throw new IOException("too many headers");
            int c = l.indexOf(':');
            if (c > 0) h.put(l.substring(0, c).trim().toLowerCase(Locale.ROOT), l.substring(c + 1).trim());
        }
        OutputStream out = new BufferedOutputStream(s.getOutputStream());
        if (first.length < 2 || !first[0].equals("GET")) { reply(out, "405 Method Not Allowed", "text/plain", "GET only".getBytes()); s.close(); return; }
        String key = h.get("sec-websocket-key");
        if (key == null) {
            if (first[1].startsWith("/media/") || first[1].startsWith("/k/media/")) {
                // Only this robot's own page. A browser leaves Origin out when a page reads from where it came from.
                String o = h.get("origin"), host = h.get("host");
                if (host == null || !(o == null ? sameHost("http://" + host, host) : sameHost(o, host))) reply(out, "403 Forbidden", "text/plain", "wrong origin".getBytes());
                else media.serve(s, out, first[1]);
            } else page(out, first[1]);
            s.close(); return;
        }

        // Another website open in the same browser must not be able to reach the robot.
        String origin = h.get("origin");
        if (origin != null && !sameHost(origin, h.get("host"))) { reply(out, "403 Forbidden", "text/plain", "wrong origin".getBytes()); s.close(); return; }
        if (clients.size() >= MAX_CLIENTS) { reply(out, "503 Busy", "text/plain", "too many dashboards open".getBytes()); s.close(); return; }
        byte[] sha = MessageDigest.getInstance("SHA-1").digest((key + "258EAFA5-E914-47DA-95CA-C5AB0DC85B11").getBytes(StandardCharsets.US_ASCII));
        out.write(("HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: " + base64(sha) + "\r\n\r\n").getBytes(StandardCharsets.US_ASCII));
        out.flush();
        Client c = new Client(s, out, origin != null);
        clients.add(c);
        try {
            // K Dash may have been turned off just now. close() did not see this one.
            if (socket.isClosed()) return;
            thread("k-dash send", c::sendLoop);
            handler.open(c);
            c.readLoop(in);
        } finally { clients.remove(c); c.close(); handler.close(c); }
    }

    static boolean sameHost(String origin, String host) {
        try {
            String h = new URI("http://" + host).getHost();
            // A website can point its own name at the robot's address (DNS rebinding), so a public name is never the robot.
            boolean near = h.indexOf('.') < 0 || h.toLowerCase(Locale.ROOT).endsWith(".local") || h.matches("[0-9.]+");
            return host != null && near && h.equalsIgnoreCase(new URI(origin).getHost());
        } catch (Exception e) { return false; }
    }

    private void page(OutputStream out, String target) throws IOException {
        String path = target.split("[?#]")[0];
        if (path.equals("/") || path.equals("/k") || path.equals("/k/")) path = "/index.html";
        if (path.startsWith("/k/")) path = path.substring(2);
        InputStream f = path.contains("..") || files == null ? null : files.open(path.substring(1));
        if (f == null) { reply(out, "404 Not Found", "text/plain", "not found".getBytes()); return; }
        ByteArrayOutputStream b = new ByteArrayOutputStream();
        byte[] buf = new byte[8192];
        try { for (int n; (n = f.read(buf)) > 0; ) b.write(buf, 0, n); } finally { f.close(); }
        String ext = path.substring(path.lastIndexOf('.') + 1);
        String type = ext.equals("html") ? "text/html; charset=utf-8" : ext.equals("js") ? "text/javascript" : ext.equals("css") ? "text/css" : ext.equals("svg") ? "image/svg+xml" : ext.equals("woff2") ? "font/woff2" : "application/octet-stream";
        reply(out, "200 OK", type, b.toByteArray());
    }

    private static void reply(OutputStream out, String status, String type, byte[] body) throws IOException {
        out.write(("HTTP/1.1 " + status + "\r\nContent-Type: " + type + "\r\nContent-Length: " + body.length + "\r\nCache-Control: no-cache\r\nX-Content-Type-Options: nosniff\r\nConnection: close\r\n\r\n").getBytes(StandardCharsets.US_ASCII));
        out.write(body);
        out.flush();
    }

    private static String line(InputStream in) throws IOException {
        StringBuilder b = new StringBuilder();
        for (int c; (c = in.read()) != '\n'; ) {
            if (c < 0) throw new EOFException();
            if (b.length() > 8192) throw new IOException("header too long");
            if (c != '\r') b.append((char) c);
        }
        return b.toString();
    }

    /** java.util.Base64 needs Android 8. Control Hubs can run Android 7. */
    static String base64(byte[] d) {
        String a = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
        StringBuilder b = new StringBuilder();
        for (int i = 0; i < d.length; i += 3) {
            int v = (d[i] & 255) << 16 | (i + 1 < d.length ? (d[i + 1] & 255) << 8 : 0) | (i + 2 < d.length ? d[i + 2] & 255 : 0);
            b.append(a.charAt(v >> 18)).append(a.charAt(v >> 12 & 63)).append(i + 1 < d.length ? a.charAt(v >> 6 & 63) : '=').append(i + 2 < d.length ? a.charAt(v & 63) : '=');
        }
        return b.toString();
    }

    /** Is there anyone to send to? Writing text for nobody is work the robot doesn't need. */
    boolean anyone() { for (Client c : clients) if (c.ready) return true; return false; }

    /** To every page and agent that already got its first message. The rest will find this in theirs. */
    void sendAll(String text) { byte[] d = null; for (Client c : clients) if (c.ready) c.add(d != null ? d : (d = text(text))); }

    private static byte[] text(String s) { return frame(0x81, s.getBytes(StandardCharsets.UTF_8)); }

    private static byte[] frame(int first, byte[] d) {
        ByteArrayOutputStream b = new ByteArrayOutputStream(d.length + 10);
        b.write(first);
        if (d.length < 126) b.write(d.length);
        else if (d.length < 65536) { b.write(126); b.write(d.length >> 8); b.write(d.length); }
        else { b.write(127); for (int k = 7; k >= 0; k--) b.write((int) ((long) d.length >> (8 * k))); }
        b.write(d, 0, d.length);
        return b.toByteArray();
    }

    @Override public void close() { quiet(socket); media.close(); for (Client c : clients) c.close(); }

    final class Client {
        private final Socket s;
        private final OutputStream out;
        private final BlockingQueue<Object> queue = new ArrayBlockingQueue<>(MAX_QUEUE);
        /** True for a web page, false for a program such as the agent bridge. */
        final boolean browser;
        volatile boolean agent, ready;
        /** An agent's pairing code. Only that agent gets the questions typed with it. */
        volatile String code;
        private long asked = System.nanoTime();

        Client(Socket s, OutputStream out, boolean browser) { this.s = s; this.out = out; this.browser = browser; }

        void send(String text) { add(text(text)); }
        /** One message in pieces. They are made on this client's own thread, as it takes them. */
        void send(Iterator<String> pieces) { add(pieces); }

        private void add(Object o) { if (!queue.offer(o)) close(); }

        void sendLoop() {
            try {
                while (!s.isClosed()) {
                    Object o = queue.poll(1, TimeUnit.SECONDS);
                    ping();
                    if (o instanceof byte[]) out.write((byte[]) o);
                    else if (o != null) {
                        Iterator<?> p = (Iterator<?>) o;
                        for (int op = 1; p.hasNext(); op = 0) { byte[] d = ((String) p.next()).getBytes(StandardCharsets.UTF_8); out.write(frame(p.hasNext() ? op : 0x80 | op, d)); ping(); }
                    }
                    if (queue.isEmpty()) out.flush();
                }
            } catch (Throwable e) { close(); }
        }

        /** A page that only watches never sends anything. Its answer to this keeps the read from timing out. */
        private void ping() throws IOException { if (System.nanoTime() - asked > 5_000_000_000L) { asked = System.nanoTime(); out.write(frame(0x89, new byte[0])); } }

        void readLoop(InputStream raw) throws IOException {
            DataInputStream in = new DataInputStream(raw);
            ByteArrayOutputStream msg = new ByteArrayOutputStream();
            while (true) {
                int a = in.readUnsignedByte(), b = in.readUnsignedByte(), op = a & 15;
                long n = b & 127;
                if (n == 126) n = in.readUnsignedShort(); else if (n == 127) n = in.readLong();
                if ((b & 128) == 0 || n < 0 || n + msg.size() > MAX_MESSAGE) return;
                byte[] mask = new byte[4], d = new byte[(int) n];
                in.readFully(mask);
                in.readFully(d);
                for (int k = 0; k < d.length; k++) d[k] ^= mask[k & 3];
                if (op == 8) return;
                if (op == 9) { add(frame(0x8A, d)); continue; }
                if (op == 10) continue;
                msg.write(d, 0, d.length);
                if ((a & 128) == 0) continue;
                String text = new String(msg.toByteArray(), StandardCharsets.UTF_8);
                msg.reset();
                try { handler.message(this, text); } catch (RuntimeException e) { send(Json.write(Json.obj("k", "error", "text", String.valueOf(e.getMessage())))); }
            }
        }

        void close() { quiet(s); }
    }
}
