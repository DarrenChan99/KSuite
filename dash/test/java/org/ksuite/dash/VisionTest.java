package org.ksuite.dash;

import java.io.*;
import java.net.*;
import java.util.*;
import org.firstinspires.ftc.teamcode.sim.FakeLimelight;

/** The camera and the Limelight pass-through, against a stand-in Limelight. */
public final class VisionTest {
    static int failed;
    static void check(boolean ok, String what) { if (!ok) failed++; System.out.println((ok ? "ok  " : "FAILED  ") + what); }
    static void sleep(long ms) { try { Thread.sleep(ms); } catch (InterruptedException e) { throw new IllegalStateException(e); } }
    static final KDash.Robot ROBOT = new KDash.Robot() {
        public List<Map<String, Object>> opModes() { return new ArrayList<>(); }
        public void init(String n) { } public void start() { } public void stop() { }
    };
    static FakeLimelight ll;

    static final class Got { int status; final Map<String, String> head = new HashMap<>(); byte[] body; String text() { return new String(body); } }
    static Socket ask(String path, String... headers) throws IOException {
        Socket s = new Socket("localhost", KDash.port());
        StringBuilder b = new StringBuilder("GET " + path + " HTTP/1.1\r\n");
        if (headers.length == 0) b.append("Host: localhost\r\n");
        for (String h : headers) b.append(h).append("\r\n");
        s.getOutputStream().write(b.append("\r\n").toString().getBytes("US-ASCII"));
        return s;
    }
    static Got get(String path, String... headers) throws IOException {
        try (Socket s = ask(path, headers)) {
            s.setSoTimeout(5000);
            DataInputStream in = new DataInputStream(new BufferedInputStream(s.getInputStream()));
            Got g = new Got();
            g.status = Integer.parseInt(in.readLine().split(" ")[1]);
            for (String l; !(l = in.readLine()).isEmpty(); ) g.head.put(l.substring(0, l.indexOf(':')).toLowerCase(), l.substring(l.indexOf(':') + 2));
            g.body = new byte[Integer.parseInt(g.head.get("content-length"))];
            in.readFully(g.body);
            return g;
        }
    }
    static Map<?, ?> state() throws IOException { return (Map<?, ?>) Json.parse(get("/media/limelight.json").text()); }
    static Map<?, ?> setting(Map<?, ?> s, String key) { for (Object o : (List<?>) s.get("settings")) if (((Map<?, ?>) o).get("key").equals(key)) return (Map<?, ?>) o; return new HashMap<>(); }
    interface Test { boolean ok(Map<?, ?> s) throws Exception; }
    /** The state once it passes, looking the way a page does, or the last one seen. */
    static Map<?, ?> until(Test t) throws Exception { Map<?, ?> s = null; for (int i = 0; i < 100; i++) { s = state(); if (t.ok(s)) break; sleep(50); } return s; }
    static boolean posted(String start) { synchronized (ll.asked) { for (String a : ll.asked) if (a.startsWith(start)) return true; } return false; }

    public static void main(String[] a) throws Exception {
        System.setProperty("java.awt.headless", "true");
        ll = new FakeLimelight();
        KDash.limelight("127.0.0.1", ll.apiPort(), ll.videoPort());
        KDash.start(ROBOT, "t", 0, null);
        camera(); slow(); limelight(); doubt(); broken(); off();
        System.out.println(failed == 0 ? "All vision tests passed." : failed + " FAILED");
        System.exit(failed == 0 ? 0 : 1);
    }

    /** A JPEG as far as K Dash looks: how it starts and how it ends. */
    static byte[] jpeg(int size, int mark) { byte[] d = new byte[size]; d[0] = -1; d[1] = -40; d[2] = (byte) mark; d[size - 2] = -1; d[size - 1] = -39; return d; }

    private static void camera() throws Exception {
        check(!KDash.cameraWanted(), "nothing is wanted while no page asks");
        Got g = get("/media/camera?after=-1");
        check(g.status == 204 && g.head.get("x-seq").equals("0") && KDash.cameraWanted(), "a page that asks makes the camera wanted, and hears there is no picture yet");
        KDash.camera(jpeg(100, 1)); sleep(100); KDash.camera(jpeg(100, 2)); KDash.camera(jpeg(100, 3));
        g = get("/media/camera?after=-1");
        check(g.status == 200 && g.body[2] == 2 && g.head.get("x-seq").equals("2"), "the newest picture only, and no faster than the cap: the third came too soon");
        check(get("/media/camera?after=2").status == 204, "a page that has it is not sent it again");
        sleep(100); KDash.camera("not a picture".getBytes());
        g = get("/media/camera?after=2");
        check(g.status == 204 && g.head.get("x-problem").contains("not a JPEG") && Long.parseLong(g.head.get("x-age")) >= 100, "bytes that are no JPEG are dropped and said, and the age of the old picture shows");
        KDash.camera(jpeg(Media.MAX_JPEG + 1, 4));
        check(get("/media/camera?after=2").head.get("x-problem").contains("512 KB"), "a picture that is too big is dropped and said");
        sleep(1600); check(!KDash.cameraWanted(), "and nothing is wanted once the page stops asking");
        check(get("/media/camera", "Host: localhost", "Origin: http://evil.example").status == 403 && get("/media/camera", "Host: evil.example").status == 403, "another website, or a name pointed at the robot, gets no picture");
    }

    /** Laptops that ask for big pictures and never read them. The loop and the samples must not notice. */
    private static void slow() throws Exception {
        Page p = new Page(true); p.want("hello");
        List<Socket> stuck = new ArrayList<>();
        final boolean[] stop = {false};
        Thread cam = new Thread(() -> { for (int i = 0; !stop[0]; i++) { KDash.camera(jpeg(Media.MAX_JPEG, i)); sleep(70); } }); cam.start();
        get("/media/camera?after=-1");
        for (int i = 0; i < 20; i++) { Socket s = new Socket(); s.setReceiveBufferSize(1024); s.connect(new InetSocketAddress("localhost", KDash.port())); s.getOutputStream().write("GET /media/camera?after=-1 HTTP/1.1\r\nHost: localhost\r\n\r\n".getBytes()); stuck.add(s); }
        long worst = 0;
        for (int i = 0; i < 300; i++) { long t = System.nanoTime(); for (int k = 0; k < 30; k++) KDash.put("s/" + k, i); KDash.update(); worst = Math.max(worst, System.nanoTime() - t); sleep(5); }
        sleep(400);
        int loops = 0; synchronized (p.got) { for (Map<?, ?> m : p.got) if (m.get("k").equals("s")) loops += ((List<?>) m.get("f")).size(); }
        System.out.printf(Locale.ROOT, "      worst loop %.3f ms with 20 laptops not reading 512 KB pictures; a page got %d of 300 loops%n", worst / 1e6, loops);
        check(worst < 100_000_000L && loops == 300 && !p.closed, "a laptop that reads nothing delays neither the loop nor the samples");
        stop[0] = true; cam.join(); for (Socket s : stuck) s.close(); p.close(); sleep(300);
    }

    private static void limelight() throws Exception {
        check(ll.asked.isEmpty(), "nothing is asked of the Limelight before a page looks");
        Map<?, ?> s = until(x -> !((List<?>) x.get("settings")).isEmpty() && "".equals(x.get("error")) && x.get("fps") != null);
        Map<?, ?> r = (Map<?, ?>) s.get("results");
        check(r.get("tags").toString().equals("[7.0]") && r.get("latency").equals(22.0) && s.get("pipeline").equals(0.0) && setting(s, "exposure").get("saved").equals(1200.0), "numbers, tags, latency, pipeline and saved settings are read");
        Page page = new Page(true), agent = new Page(false); page.want("hello"); agent.want("hello");
        agent.say("k", "limelight", "do", "set", "key", "exposure", "value", 100, "pipeline", 0);
        agent.say("k", "agent", "code", "123456");
        agent.say("k", "limelight", "do", "pipeline", "index", 3);
        sleep(500);
        check(!posted("POST") && agent.all("error").size() == 2, "an agent, or anything that is not a web page, can't change the Limelight");
        for (Object[] bad : new Object[][] {{"set", "key", "pipeline_type", "value", 1}, {"set", "key", "exposure", "value", 99999}, {"set", "key", "exposure", "value", "1&x=2"}, {"pipeline", "index", "../cal-file", "x", 1}, {"delete-snapshots", "a", 1, "b", 1}}) page.say("k", "limelight", "do", bad[0], bad[1], bad[2], bad[3], bad[4]);
        sleep(500);
        check(!posted("POST") && page.all("error").size() == 5, "a setting that isn't on the list, a value out of range and any other command are refused");
        page.say("k", "limelight", "do", "set", "key", "exposure", "value", 300, "pipeline", 0);
        s = until(x -> setting(x, "exposure").get("sent") != null);
        check(ll.running("exposure") == 300 && ll.saved("exposure") == 1200 && setting(s, "exposure").get("sent").equals(300.0) && setting(s, "exposure").get("was").equals(1200.0), "a change is sent but not saved, and what was there before is kept");
        page.say("k", "limelight", "do", "pipeline", "index", 1);
        s = until(x -> !"".equals(x.get("said")));
        check(!posted("POST /pipeline-switch") && String.valueOf(s.get("said")).contains("before switching"), "no pipeline switch while something is unsaved");
        page.say("k", "limelight", "do", "save", "pipeline", 0);
        s = until(x -> setting(x, "exposure").get("saved").equals(300.0));
        check(ll.saved("exposure") == 300 && setting(s, "exposure").get("sent") == null && posted("POST /update-pipeline?flush=1 {\"exposure\":300}"), "Save writes it to the camera");
        page.say("k", "limelight", "do", "set", "key", "exposure", "value", 1200, "pipeline", 0); until(x -> setting(x, "exposure").get("sent") != null);
        page.say("k", "limelight", "do", "save", "pipeline", 0); until(x -> setting(x, "exposure").get("saved").equals(1200.0));
        check(ll.saved("exposure") == 1200, "and there is a way back after saving");
        page.say("k", "limelight", "do", "pipeline", "index", 2);
        until(x -> x.get("pipeline").equals(2.0));
        page.say("k", "limelight", "do", "set", "key", "exposure", "value", 50, "pipeline", 0);
        s = until(x -> !"".equals(x.get("said")));
        check(String.valueOf(s.get("said")).contains("pipeline changed") && ll.running("exposure") == 1200, "a value meant for another pipeline is not sent");
        Got v = null; long seq = -1; for (int i = 0; i < 20 && (v == null || v.status != 200); i++) v = get("/media/limelight?after=" + seq);
        check(v.status == 200 && (v.body[0] & 255) == 255 && (v.body[1] & 255) == 0xD8, "the video arrives as single pictures");
        check(get("/media/pipeline-atindex?index=0").status == 404 && get("/media/results").status == 404 && !posted("DELETE"), "no other path is passed on");
        page.close(); agent.close();
        sleep(2500);
        s = state();
        check(s.get("results") == null && !"".equals(s.get("error")), "after nobody looked for a while, old numbers are not shown as live");
        until(x -> "".equals(x.get("error")));
    }

    /** What the panel says about an unsaved value stays true, and a full house of pictures doesn't blank the numbers. */
    private static void doubt() throws Exception {
        List<Socket> held = new ArrayList<>();
        String seq = get("/media/camera?after=-1").head.get("x-seq");
        for (int i = 0; i < 8; i++) held.add(ask("/media/camera?after=" + seq));
        sleep(150);
        check(get("/media/limelight.json").status == 200, "eight pictures being fetched don't turn away the Limelight's numbers");
        for (Socket x : held) x.close();
        sleep(600);
        Page page = new Page(true); page.want("hello");
        Map<?, ?> s = until(x -> "".equals(x.get("error")) && !((List<?>) x.get("settings")).isEmpty());
        page.say("k", "limelight", "do", "set", "key", "exposure", "value", 300, "pipeline", s.get("pipeline"));
        until(x -> setting(x, "exposure").get("sent") != null);
        ll.hiccups = 1;
        for (int i = 0; i < 20; i++) { state(); sleep(100); }
        s = until(x -> "".equals(x.get("error")) && !((List<?>) x.get("settings")).isEmpty());
        check(ll.hiccups == 0 && Double.valueOf(300).equals(setting(s, "exposure").get("sent")), "one missed answer does not forget what is unsaved");
        sleep(2500);
        s = until(x -> "".equals(x.get("error")) && !((List<?>) x.get("settings")).isEmpty());
        check(String.valueOf(s.get("said")).contains("stopped watching"), "after a spell with nobody looking, an unsaved value is not vouched for");
        page.say("k", "limelight", "do", "set", "key", "exposure", "value", 1200, "pipeline", s.get("pipeline"));
        until(x -> setting(x, "exposure").get("sent") == null);
        page.close();
    }

    private static void broken() throws Exception {
        ll.garbage = true;
        Map<?, ?> s = until(x -> !"".equals(x.get("error")));
        check(String.valueOf(s.get("error")).contains("No answer"), "malformed JSON is no answer, and nothing crashes");
        String problem = ""; for (int i = 0; i < 60 && problem.isEmpty(); i++) { sleep(50); problem = String.valueOf(get("/media/limelight?after=-1").head.get("x-problem")); }
        check(!problem.isEmpty(), "malformed video is said");
        ll.garbage = false; ll.down = true;
        s = until(x -> !"".equals(x.get("error")));
        check(!"".equals(s.get("error")) && ((List<?>) s.get("settings")).isEmpty(), "an unplugged Limelight shows no old numbers or settings");
        ll.down = false;
        s = until(x -> "".equals(x.get("error")));
        check("".equals(s.get("error")), "and comes back when it is plugged in again");
    }

    private static void off() throws Exception {
        final boolean[] stop = {false};
        Thread t = new Thread(() -> { while (!stop[0]) try { get("/media/limelight.json"); get("/media/limelight?after=-1"); sleep(50); } catch (Exception e) { return; } }); t.start();
        sleep(600);
        Socket waiting = ask("/media/camera?after=" + get("/media/camera?after=-1").head.get("x-seq")); sleep(100);
        KDash.setEnabled(false);
        stop[0] = true; t.join(); sleep(1200);
        int before = ll.asked.size(); sleep(700);
        waiting.setSoTimeout(2000);
        int first; try { first = waiting.getInputStream().read(); } catch (IOException e) { first = -1; }
        KDash.camera(jpeg(100, 1));
        int threads = 0; for (Thread x : Thread.getAllStackTraces().keySet()) if (x.getName().startsWith("k-dash")) threads++;
        check(first == -1 && !KDash.cameraWanted() && ll.asked.size() == before && threads == 0, "K Dash off: a waiting picture is cut, the Limelight is left alone, no thread is left (" + threads + ")");
        boolean refused = false; try { get("/media/camera"); } catch (Exception e) { refused = true; }
        check(refused, "and nothing answers");
    }
}
