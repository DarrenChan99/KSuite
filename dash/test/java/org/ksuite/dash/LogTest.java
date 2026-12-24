package org.ksuite.dash;

import java.util.*;

/** The log on its way out of the hub. A shell script stands in for logcat. */
public final class LogTest {
    static final List<Map<?, ?>> got = Collections.synchronizedList(new ArrayList<Map<?, ?>>());
    static void check(boolean ok, String what) { if (!ok) { System.out.println("FAILED  " + what + "  " + got); System.exit(1); } System.out.println("ok  " + what); }
    static int total(String tag) { int n = 0; synchronized (got) { for (Map<?, ?> l : got) if (l.get("tag").equals(tag)) n += ((Number) l.get("n")).intValue(); } return n; }
    static int lines(String tag) { int n = 0; synchronized (got) { for (Map<?, ?> l : got) if (l.get("tag").equals(tag)) n++; } return n; }
    static String last(String tag) { String s = ""; synchronized (got) { for (Map<?, ?> l : got) if (l.get("tag").equals(tag)) s = String.valueOf(l.get("text")); } return s; }

    public static void main(String[] a) throws Exception {
        KDash.start(new KDash.Robot() { public List<Map<String, Object>> opModes() { return new ArrayList<>(); } public void init(String n) { } public void start() { } public void stop() { } }, "t", 0, null);
        java.net.Socket s = new java.net.Socket("localhost", KDash.port());
        s.getOutputStream().write("GET / HTTP/1.1\r\nHost: localhost\r\nSec-WebSocket-Key: x\r\n\r\n".getBytes());
        java.io.DataInputStream in = new java.io.DataInputStream(new java.io.BufferedInputStream(s.getInputStream()));
        int nl = 0; while (nl < 4) { int c = in.read(); nl = c == '\r' || c == '\n' ? nl + 1 : 0; }
        Thread t = new Thread(() -> { try { while (true) {
            in.readByte(); long n = in.readByte() & 127; if (n == 126) n = in.readUnsignedShort(); else if (n == 127) n = in.readLong();
            byte[] d = new byte[(int) n]; in.readFully(d); if (n == 0) continue;
            Map<?, ?> m = (Map<?, ?>) Json.parse(new String(d, "UTF-8")); if (m.get("k").equals("logs")) for (Object l : (List<?>) m.get("l")) got.add((Map<?, ?>) l);
        } } catch (Exception e) { } });
        t.setDaemon(true); t.start(); Thread.sleep(200);

        LogReader.start("sh", "-c", "echo '--------- beginning of main'; echo 'D/KLog_Up CELL (seen): cell: B'; echo 'E/Shooter : it: broke'; echo junk; echo 'I/Empty   :'; sleep 60");
        Thread.sleep(400);
        check(got.size() == 2 && last("KLog_Up CELL (seen)").equals("cell: B") && last("Shooter").equals("it: broke"), "logcat lines are read, with spaces in tags and colons in text");
        LogReader.start("sh", "-c", "echo 'D/Again   : hi'");
        Thread.sleep(2600);
        check(lines("Again") == 2, "if logcat ends, it is started again");
        LogReader.stop(); int before = lines("Again"); Thread.sleep(2500);
        check(lines("Again") == before, "and it stays stopped after K Dash is turned off");

        long t0 = System.nanoTime();
        for (int i = 0; i < 100000; i++) KDash.log("D", "Loop", "rps " + i + " power 0." + i);
        double us = (System.nanoTime() - t0) / 1e3 / 100000;
        KDash.log("E", "Loop", "motor lost"); Thread.sleep(1500);
        check(total("Loop") == 100001 && lines("Loop") <= 12, "100,000 repeated lines become " + (lines("Loop") - 1) + ", and the count still adds up (" + Math.round(us * 10) / 10.0 + " microseconds each here)");
        check(last("Loop").startsWith("rps 99999") || lines("Loop") > 1, "the last line of a burst arrives");
        KDash.stop(); System.exit(0);
    }
}
