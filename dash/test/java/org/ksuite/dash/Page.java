package org.ksuite.dash;

import java.io.*;
import java.net.Socket;
import java.util.*;

/** A small page or agent for tests. It keeps every message it gets. */
final class Page implements Closeable {
    final List<Map<?, ?>> got = Collections.synchronizedList(new ArrayList<Map<?, ?>>());
    private final Socket s;
    private final DataInputStream in;
    volatile boolean closed;

    Page(boolean browser) throws IOException {
        s = new Socket("localhost", KDash.port());
        s.getOutputStream().write(("GET / HTTP/1.1\r\nHost: localhost\r\n" + (browser ? "Origin: http://localhost\r\n" : "") + "Sec-WebSocket-Key: x\r\n\r\n").getBytes());
        in = new DataInputStream(new BufferedInputStream(s.getInputStream(), 1 << 16));
        for (int nl = 0; nl < 4; ) { int c = in.readUnsignedByte(); nl = c == '\r' || c == '\n' ? nl + 1 : 0; }
        Thread t = new Thread(() -> { try { read(); } catch (IOException e) { closed = true; } });
        t.setDaemon(true); t.start();
    }

    private void read() throws IOException {
        ByteArrayOutputStream all = new ByteArrayOutputStream();
        while (true) {
            int a = in.readUnsignedByte(); long n = in.readByte() & 127;
            if (n == 126) n = in.readUnsignedShort(); else if (n == 127) n = in.readLong();
            byte[] d = new byte[(int) n]; in.readFully(d);
            // A browser answers a ping. Without that the robot drops a page after 15 s, which a slow machine reaches.
            if ((a & 15) == 9) { send(new byte[] { (byte) 0x8A, (byte) 0x80, 0, 0, 0, 0 }); continue; }
            if ((a & 15) > 2) continue;
            all.write(d, 0, d.length);
            if ((a & 128) == 0) continue;
            got.add((Map<?, ?>) Json.parse(new String(all.toByteArray(), "UTF-8"))); all.reset();
        }
    }

    void say(Object... kv) throws IOException {
        byte[] d = Json.write(Json.obj(kv)).getBytes("UTF-8");
        ByteArrayOutputStream b = new ByteArrayOutputStream();
        b.write(0x81); b.write(0x80 | 126); b.write(d.length >> 8); b.write(d.length); b.write(new byte[4]); b.write(d);
        send(b.toByteArray());
    }

    private synchronized void send(byte[] frame) throws IOException { s.getOutputStream().write(frame); }

    List<Map<?, ?>> all(String k) { List<Map<?, ?>> l = new ArrayList<>(); synchronized (got) { for (Map<?, ?> m : got) if (m.get("k").equals(k)) l.add(m); } return l; }
    Map<?, ?> want(String k) throws InterruptedException { for (int i = 0; i < 1000; i++) { List<Map<?, ?>> l = all(k); if (!l.isEmpty()) return l.get(0); Thread.sleep(10); } throw new IllegalStateException("no " + k + " came"); }

    /** Log lines after the first message, and the ones inside it. */
    List<Map<?, ?>> lines(String tag) {
        List<Map<?, ?>> l = new ArrayList<>();
        synchronized (got) { for (Map<?, ?> m : got) { Object x = m.get("k").equals("hello") ? m.get("logs") : m.get("k").equals("logs") ? m.get("l") : null; if (x != null) for (Object o : (List<?>) x) if (((Map<?, ?>) o).get("tag").equals(tag)) l.add((Map<?, ?>) o); } }
        return l;
    }

    @Override public void close() { Server.quiet(s); }
}
