package org.ksuite.dash;

import java.util.*;

/** What the robot loop feels, and what a page gets, when everything happens at once. Uses only what teams and the adapter can call, so it runs against older versions too. */
public final class LoopTest {
    @KTune("Loop") public static class LoopConstants { public static volatile double k = 1; }
    static volatile long slowList;
    static final KDash.Robot ROBOT = new KDash.Robot() {
        public List<Map<String, Object>> opModes() { if (slowList > 0) sleep(slowList); if (slowList < 0) throw new IllegalStateException("not ready"); return new ArrayList<>(); }
        public void init(String n) { } public void start() { } public void stop() { }
    };
    static int failed;
    static void check(boolean ok, String what) { if (!ok) failed++; System.out.println((ok ? "ok  " : "FAILED  ") + what); }
    static void sleep(long ms) { try { Thread.sleep(ms); } catch (InterruptedException e) { throw new IllegalStateException(e); } }
    static String word(int i) { StringBuilder b = new StringBuilder(); for (int k = 0; k < 6; k++, i /= 26) b.append((char) ('a' + i % 26)); return b.toString(); }
    static long threads(String name) { int n = 0; for (Thread t : Thread.getAllStackTraces().keySet()) if (t.getName().startsWith(name)) n++; return n; }

    public static void main(String[] a) throws Exception {
        KDash.constants(LoopConstants.class);
        KDash.start(ROBOT, "t", 0, null);
        midLoop(); worst(); order(); secrets(); names(); agents(); silent(); restart();
        System.out.println(failed == 0 ? "All loop tests passed." : failed + " FAILED");
        System.exit(failed == 0 ? 0 : 1);
    }

    private static void midLoop() throws Exception {
        Page p = new Page(true); p.want("hello");
        KDash.state("A", "init"); p.say("k", "set", "id", "Loop.k", "value", 2.0); sleep(500);
        check(LoopConstants.k == 2, "a change lands during init, when no loop is running yet");
        KDash.state("A", "running"); KDash.update();
        p.say("k", "set", "id", "Loop.k", "value", 3.0); sleep(900);
        check(LoopConstants.k == 2, "a loop that takes 900 ms never sees a constant change halfway");
        KDash.update();
        check(LoopConstants.k == 3, "and gets it at its next update()");
        p.say("k", "set", "id", "Loop.k", "value", 4.0); sleep(400); KDash.state("A", "stopped"); sleep(400);
        check(LoopConstants.k == 4, "a change that was waiting lands when the OpMode stops");
        KDash.state("B", "init"); KDash.state("B", "running"); p.say("k", "set", "id", "Loop.k", "value", 5.0); sleep(2700);
        check(LoopConstants.k == 5, "an OpMode that never calls update() can still be tuned");
        KDash.state("B", "stopped"); p.close();
    }

    private static void worst() throws Exception {
        for (int i = 0; i < 2100; i++) { KDash.log("D", "Fill", word(i) + " a line of ordinary length from a robot"); if (i % 90 == 0) sleep(55); }
        for (int i = 0; i < 6000; i++) loop(i);
        final boolean[] stop = {false};
        Thread log = new Thread(() -> { for (int i = 0; !stop[0]; i++) { for (int k = 0; k < 15; k++) KDash.log("D", "Flood", word(i * 15 + k) + " value " + i + " and some more words to make it long"); sleep(5); } });
        log.setPriority(Thread.MIN_PRIORITY); log.start();
        slowList = 150;
        List<Page> pages = new ArrayList<>();
        long worst = 0, sum = 0; List<Long> each = new ArrayList<>();
        for (int i = 0; i < 1000; i++) {
            if (i % 200 == 50) { final Page p = new Page(true); pages.add(p); }
            long t = System.nanoTime(); loop(i); t = System.nanoTime() - t;
            worst = Math.max(worst, t); sum += t; each.add(t);
            Thread.sleep(5);
        }
        stop[0] = true; slowList = 0; log.join();
        Collections.sort(each);
        System.out.printf(Locale.ROOT, "      30 put() and an update(): middle %.3f ms, 99%% under %.3f ms, worst %.3f ms, with 3,000 lines a second and 5 pages connecting%n", each.get(500) / 1e6, each.get(990) / 1e6, worst / 1e6);
        check(worst < 100_000_000L, "the robot loop never waits for a page that connects, even if listing OpModes takes 150 ms");
        for (Page p : pages) { p.want("hello"); }
        sleep(300);
        boolean fine = true; for (Page p : pages) { boolean good = !p.closed && ordered(p); if (!good) System.out.println("      page " + pages.indexOf(p) + (p.closed ? " was dropped" : " is open") + ", in order with over 1000 loops: " + ordered(p)); fine &= good; }
        check(fine, "every page got every loop once, in order"); for (Page p : pages) p.close();
    }
    private static void loop(int i) { for (int k = 0; k < 30; k++) KDash.put("sig/" + word(k), Math.sin(i / 50.0 + k)); KDash.update(); }
    private static boolean ordered(Page p) {
        long last = -1; int id = -1, seen = -1; boolean ok = true, first = true;
        synchronized (p.got) { for (Map<?, ?> m : p.got) if (m.get("k").equals("hello") || m.get("k").equals("s")) { for (Object f : (List<?>) m.get("f")) { long t = ((Number) ((List<?>) f).get(0)).longValue(); ok &= t >= last; last = t; seen++; } } }
        return ok && seen > 1000;
    }

    private static void order() throws Exception {
        Page p = new Page(true); p.want("hello"); sleep(100);
        for (int i = 0; i < 20; i++) KDash.log("D", "Old", "burst " + i);
        for (int i = 0; i < 24; i++) { sleep(50); KDash.log("D", "New", word(i)); }
        KDash.state("C", "init"); KDash.log("I", "Mark", "after init"); KDash.state("C", "running"); KDash.state("C", "stopped"); sleep(700);
        List<String> seen = new ArrayList<>(); synchronized (p.got) { for (Map<?, ?> m : p.got) if (m.get("k").equals("state") && "C".equals(m.get("op"))) seen.add(String.valueOf(m.get("phase"))); }
        check(seen.size() >= 3 && seen.subList(0, 3).equals(Arrays.asList("init", "running", "stopped")), "a page sees every phase in order, also three within a millisecond");
        Page late = new Page(true); Map<?, ?> h = late.want("hello"); double last = -1; boolean sorted = true;
        for (Object l : (List<?>) h.get("logs")) { double t = ((Number) ((Map<?, ?>) l).get("t")).doubleValue(); sorted &= t >= last; last = t; }
        int n = 0; for (Map<?, ?> l : late.lines("Old")) n += ((Number) l.get("n")).intValue();
        check(sorted && n == 20, "the log a new page gets is in order of time, with nothing missing");

        // A page is connecting while the state changes. The first thing it may hear is the hello.
        boolean first = true;
        final boolean[] stop = {false};
        Thread t = new Thread(() -> { while (!stop[0]) { KDash.state("C", "running"); KDash.put("sig/x", 1); KDash.update(); sleep(1); } }); t.start();
        for (int i = 0; i < 15; i++) { Page q = new Page(true); q.want("hello"); first &= q.got.get(0).get("k").equals("hello"); q.close(); }
        stop[0] = true; t.join(); KDash.state("C", "stopped"); check(first, "nothing reaches a page before its hello");
        for (int i = 0; i < 230; i++) KDash.log("D", "Crowd", word(i)); KDash.log("E", "Crowd", "motor lost"); sleep(300);
        boolean lost = false; for (Map<?, ?> l : p.lines("Crowd")) lost |= l.get("text").equals("motor lost"); check(lost, "an error still gets through when debug lines fill the limit");
        KDash.log("D", "Wide", word(1) + new String(new char[993]).replace('\0', '腕') + "😀😀 tail"); sleep(200);
        String w = String.valueOf(p.lines("Wide").get(0).get("text")); check(w.length() <= 1003 && w.indexOf('?') < 0 && w.indexOf('\ufffd') < 0 && w.contains("腕"), "a long line is cut between characters, not through one");
        slowList = -1; Page e = new Page(true); boolean came = true; try { e.want("hello"); } catch (IllegalStateException x) { came = false; } slowList = 0; e.close();
        check(came, "a page still opens if the SDK can't list OpModes");
        KDash.log(null, null, null); p.close(); late.close();
    }

    /** The first three copy the shape of lines in the FTC SDK. The values are made up. */
    private static void secrets() throws Exception {
        Page p = new Page(true); p.want("hello");
        String jwt = "eyJ" + "hbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NSJ9.c2lnbmF0dXJl";
        String[] bad = {"Robot controller password: hun ter2, really", "Network Connection Passphrase: hunter2)x", "setNetworkProperties(deviceName=1-RC, password=hunter2,x, ApChannel=6)", "{\"password\":\"hunter2\",\"user\":\"kim\"}", "psk=hunter2hunter2", "writing pref name=password value=hunter2", "Authorization: Bearer hunter2hunter2", "api_key='hunter2hunter2'", "got " + jwt, "http://kim:hunter2@10.0.0.1/", "key sk-" + "ant-hunter2hunter2hunter2"};
        for (String s : bad) KDash.log("I", "Secret", s);
        String[] good = {"token: 5", "pass 3 of 4", "next token is ;", "password length is wrong", "secret sauce = 4", "a://b c:d @ e"};
        for (String s : good) KDash.log("I", "Plain", s);
        sleep(300);
        String all = p.lines("Secret").toString();
        check(p.lines("Secret").size() == bad.length && !all.contains("hunter2") && !all.contains("ter2") && !all.contains("c2lnbmF0dXJl") && all.contains("ApChannel=6") && all.contains("kim"), "Wi-Fi passwords and keys in the log never leave the robot");
        List<String> kept = new ArrayList<>(); for (Map<?, ?> l : p.lines("Plain")) kept.add(String.valueOf(l.get("text")));
        check(kept.containsAll(Arrays.asList(good)), "ordinary lines with the same words are left alone");
        p.close();
    }

    private static void names() throws Exception {
        Page p = new Page(true); p.want("hello");
        for (int i = 0; i < 20000; i++) { KDash.put("made/" + i, i); if (i % 100 == 0) KDash.update(); }
        sleep(600); Page q = new Page(true);
        int n = ((List<?>) q.want("hello").get("names")).size();
        check(n <= 1001 && !p.closed, "a number in a signal's name can't fill the memory: 20,000 names became " + n);
        p.close(); q.close();
    }

    private static void agents() throws Exception {
        Page p = new Page(true), x = new Page(false), y = new Page(false); p.want("hello"); x.want("hello"); y.want("hello");
        x.say("k", "agent", "code", "111111"); y.say("k", "agent", "code", "222222"); sleep(200);
        p.say("k", "chat", "code", "222222", "text", "why?"); y.want("chat"); sleep(200);
        check(x.all("chat").isEmpty(), "with two agents connected, only the one with that code gets the question");
        p.say("k", "chat", "code", "333333", "text", "guess"); sleep(200);
        check(x.all("chat").size() == 1 && y.all("chat").size() == 2 && !String.valueOf(x.got).contains("guess"), "a wrong code is counted by both, and neither sees the question");
        p.close(); x.close(); y.close();
    }

    /** A laptop that went to sleep: it connected, and never says another thing. */
    private static void silent() throws Exception {
        try (java.net.Socket s = new java.net.Socket("localhost", KDash.port())) {
            s.getOutputStream().write("GET / HTTP/1.1\r\nHost: localhost\r\nSec-WebSocket-Key: x\r\n\r\n".getBytes("US-ASCII"));
            s.setSoTimeout(30000);
            long began = System.nanoTime();
            boolean dropped = true;
            try { byte[] some = new byte[8192]; while (s.getInputStream().read(some) >= 0 && System.nanoTime() - began < 30_000_000_000L) { } dropped = System.nanoTime() - began < 30_000_000_000L; }
            catch (java.net.SocketTimeoutException e) { dropped = false; }
            catch (java.io.IOException reset) { /* Closed by the robot. */ }
            check(dropped, "a page that stops answering is dropped, here after " + (System.nanoTime() - began) / 1_000_000_000L + " s");
        }
    }

    private static void restart() throws Exception {
        sleep(300); final boolean[] stop = {false};
        Thread t = new Thread(() -> { while (!stop[0]) { KDash.put("sig/x", 1); KDash.update(); sleep(5); } }); t.start();
        for (int i = 0; i < 20; i++) { Page p = new Page(true); KDash.start(ROBOT, "t", 0, null); if (i % 5 == 0) { KDash.setEnabled(false); KDash.setEnabled(true); KDash.start(ROBOT, "t", 0, null); } }
        sleep(1500); stop[0] = true; t.join();
        check(threads("k-dash batch") == 1 && threads("k-dash accept") == 1 && threads("k-dash send") == 0 && threads("k-dash client") == 0, "after 24 restarts there is one of each thread and no old page: batch " + threads("k-dash batch") + ", accept " + threads("k-dash accept") + ", send " + threads("k-dash send") + ", client " + threads("k-dash client"));
        KDash.setEnabled(false); sleep(300);
        check(threads("k-dash") == 0, "turned off, no K Dash thread is left");
    }
}
