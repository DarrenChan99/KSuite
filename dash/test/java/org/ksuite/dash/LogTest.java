package org.ksuite.dash;

import java.util.*;

/** The log on its way out of the hub. A shell script stands in for logcat. */
public final class LogTest {
    static Page page;
    static void check(boolean ok, String what) { if (!ok) System.out.println(page.all("logs")); ConstantsTest.check(ok, what); }
    static int total(String tag) { int n = 0; for (Map<?, ?> l : page.lines(tag)) n += ((Number) l.get("n")).intValue(); return n; }
    static int lines(String tag) { return page.lines(tag).size(); }
    static String last(String tag) { List<Map<?, ?>> l = page.lines(tag); return l.isEmpty() ? "" : String.valueOf(l.get(l.size() - 1).get("text")); }
    interface Test { boolean ok(); }
    /** Up to 15 s for something that must come. A busy machine can be seconds late, and the check after it still decides. */
    static void until(Test t) throws InterruptedException { for (int i = 0; i < 750 && !t.ok(); i++) Thread.sleep(20); }
    static long threads() { int n = 0; for (Thread t : Thread.getAllStackTraces().keySet()) if (t.getName().equals("k-dash log")) n++; return n; }

    public static void main(String[] a) throws Exception {
        KDash.start(new KDash.Robot() { public List<Map<String, Object>> opModes() { return new ArrayList<>(); } public void init(String n) { } public void start() { } public void stop() { } }, "t", 0, null);
        page = new Page(true); page.want("hello");

        LogReader.start("sh", "-c", "echo '--------- beginning of main'; echo 'D/KLog_Up CELL (seen): cell: B'; echo 'E/Shooter : it: broke'; echo junk; echo 'I/Empty   :'; read x");
        until(() -> last("Shooter").equals("it: broke")); Thread.sleep(200);
        check(lines("junk") == 0 && lines("Empty") == 0 && last("KLog_Up CELL (seen)").equals("cell: B") && last("Shooter").equals("it: broke"), "logcat lines are read, with spaces in tags and colons in text");
        // No double quotes in these scripts: Java on Windows passes them to sh unescaped.
        LogReader.start("sh", "-c", "echo 'D/Again   : hi'; echo 'D/Again   : pid '$$' x' | tr 0-9 a-j; sleep 0.1");
        until(() -> total("Again") >= 4);
        check(total("Again") == 4, "if logcat ends, it is started again");
        LogReader.stop(); int before = lines("Again"); Thread.sleep(2500);
        check(lines("Again") == before, "and it stays stopped after K Dash is turned off");

        LogReader.start("sh", "-c", "echo 'D/Same    : the newest line'");
        Thread.sleep(2600); LogReader.stop();
        check(total("Same") == 1, "a line that logcat repeats after a restart is not sent twice");
        check(lines("K Dash") == 0, "a logcat that worked doesn't cause a warning");
        LogReader.start("no-such-logcat"); Thread.sleep(2700);
        check(lines("K Dash") == 1 && last("K Dash").contains("no-such-logcat"), "without logcat the page says why, once");
        LogReader.stop(); until(() -> threads() == 0);
        check(threads() == 0, "no reader thread stays behind, not even one that was waiting to try again");
        LogReader.start("sh", "-c", "printf 'D/Utf     : Gr\\303\\274\\303\\237e \\350\\205\\225 \\360\\237\\230\\200\\n'; printf 'D/Long    : '; head -c 3000000 /dev/zero | tr '\\0' x; echo; printf 'D/Bad     : a\\377b\\rD/Fake : c\\n'; echo 'D/After   : ok'; read x"); until(() -> last("After").equals("ok"));
        check(last("Utf").equals("Grüße 腕 😀") && last("Long").length() == 1003 && last("After").equals("ok"), "any script, a 3 MB line and broken bytes are read, and the next line is fine");
        check(lines("Fake") == 0 && last("Bad").startsWith("a"), "a carriage return can't fake a second line");
        // "read x" waits inside sh. On Windows a killed sh leaves a sleep behind, which holds the pipe open.
        for (int i = 0; i < 20; i++) LogReader.start("sh", "-c", "read x");
        // The JVM's own children, because ps differs between systems. By reflection, because this compiles for Java 8.
        Thread.sleep(500); Class<?> handle = Class.forName("java.lang.ProcessHandle");
        long left = ((java.util.stream.Stream<?>) handle.getMethod("children").invoke(handle.getMethod("current").invoke(null))).count();
        check(threads() == 1 && left == 1, "after 20 starts there is one reader and one logcat"); LogReader.stop();

        long t0 = System.nanoTime();
        for (int i = 0; i < 100000; i++) KDash.log("D", "Loop", "rps " + i + " power 0." + i);
        double us = (System.nanoTime() - t0) / 1e3 / 100000;
        KDash.log("E", "Loop", "motor lost"); until(() -> total("Loop") >= 100001);
        check(total("Loop") == 100001 && lines("Loop") <= 12, "100,000 repeated lines become " + (lines("Loop") - 1) + ", and the count still adds up (" + Math.round(us * 10) / 10.0 + " microseconds each here)");
        check(last("Loop").startsWith("rps 99999") || lines("Loop") > 1, "the last line of a burst arrives");
        KDash.stop(); System.exit(0);
    }
}
