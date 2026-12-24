package org.ksuite.dash;

import java.io.IOException;
import java.io.InputStream;

/** Follows a program that prints log lines like "D/Shooter : ready", which is what "logcat -v tag" does. An app can read its own log without permission. */
public final class LogReader {
    /** Room for a tag and the 1,000 characters that are kept, even if each takes 4 bytes. */
    private static final int MAX_BYTES = 4400;
    private static LogReader current;
    private final String[] command;
    private volatile boolean stopped;
    private volatile Process process;
    private Thread thread;
    private String last, other;
    private boolean again;

    private LogReader(String[] command) { this.command = command; }

    public static synchronized void start(String... command) {
        stop();
        final LogReader r = current = new LogReader(command);
        r.thread = new Thread(r::run, "k-dash log");
        r.thread.setDaemon(true);
        r.thread.setPriority(Thread.MIN_PRIORITY);
        r.thread.start();
    }

    public static synchronized void stop() {
        if (current == null) return;
        current.stopped = true;
        if (current.process != null) current.process.destroy();
        current.thread.interrupt();
        current = null;
    }

    private void run() {
        boolean told = false;
        for (long wait = 2000; !stopped; ) {
            long began = System.nanoTime();
            String why = null;
            try { follow(); } catch (IOException e) { why = e.getMessage(); } catch (Throwable e) { why = e.toString(); }
            if (stopped) return;
            // logcat ends by itself when the app logs faster than it reads. Then every second counts. If it can't run at all, there is no hurry.
            boolean ran = System.nanoTime() - began > 10_000_000_000L;
            if (ran) KDash.log("W", "K Dash", "logcat stopped and was started again. Some lines may be missing.");
            else if (!told && last == null) { told = true; KDash.log("W", "K Dash", "Can't read the robot's log. " + (why != null ? why : other != null ? other : command[0] + " ended without a line.")); }
            wait = ran ? 100 : Math.max(2000, wait);
            try { Thread.sleep(wait); } catch (InterruptedException e) { if (stopped) return; }
            wait = Math.min(60000, wait * 2);
            again = last != null;
        }
    }

    private void follow() throws IOException {
        Process p = process = new ProcessBuilder(command).redirectErrorStream(true).start();
        try {
            InputStream in = p.getInputStream();
            byte[] some = new byte[8192], line = new byte[MAX_BYTES];
            for (int n, len = 0; !stopped && (n = in.read(some)) >= 0; )
                for (int i = 0; i < n; i++) {
                    if (some[i] != '\n') { if (len < MAX_BYTES) line[len++] = some[i]; continue; }
                    take(new String(line, 0, len, "UTF-8"));
                    len = 0;
                }
        } finally { p.destroy(); Server.quiet(p.getInputStream()); }
    }

    private void take(String l) {
        // "-T 1" begins with the newest line there is. After a restart that can be one we already have.
        boolean seen = again && l.equals(last);
        if (!line(l, !seen)) { if (!l.startsWith("---")) other = l; return; }
        again = false;
        last = l;
    }

    /** False if it isn't a log line. */
    private static boolean line(String l, boolean send) {
        int cut = l.indexOf(": ");
        if (cut < 0 && l.endsWith(":")) cut = l.length() - 1;
        if (cut < 3 || l.charAt(1) != '/' || "VDIWEFA".indexOf(l.charAt(0)) < 0) return false;
        String text = l.substring(Math.min(l.length(), cut + 2)).trim();
        if (send && !text.isEmpty()) KDash.log(l.substring(0, 1), l.substring(2, cut).trim(), text);
        return true;
    }
}
