package org.ksuite.dash;

import java.io.*;
import java.util.concurrent.TimeUnit;

/** Follows a program that prints log lines like "D/Shooter : ready", which is what "logcat -v tag" does. An app can read its own log without permission. */
public final class LogReader {
    private static LogReader current;
    private final String[] command;
    private volatile boolean stopped;
    private volatile Process process;

    private LogReader(String[] command) { this.command = command; }

    public static synchronized void start(String... command) {
        stop();
        current = new LogReader(command);
        Thread t = new Thread(current::run, "k-dash log");
        t.setDaemon(true);
        t.setPriority(Thread.MIN_PRIORITY);
        t.start();
    }

    public static synchronized void stop() { if (current != null) { current.stopped = true; if (current.process != null) current.process.destroy(); current = null; } }

    private void run() {
        while (!stopped) {
            try {
                process = new ProcessBuilder(command).redirectErrorStream(true).start();
                if (stopped) process.destroy();
                BufferedReader in = new BufferedReader(new InputStreamReader(process.getInputStream(), "UTF-8"));
                for (String l; !stopped && (l = in.readLine()) != null; ) line(l);
            } catch (IOException e) { /* It ended or could not start. Try again below. */ }
            try { TimeUnit.SECONDS.sleep(2); } catch (InterruptedException e) { return; }
        }
    }

    static void line(String l) {
        int cut = l.indexOf(": ");
        if (cut < 0 && l.endsWith(":")) cut = l.length() - 1;
        if (cut < 3 || l.charAt(1) != '/' || "VDIWEFA".indexOf(l.charAt(0)) < 0) return;
        String text = l.substring(Math.min(l.length(), cut + 2)).trim();
        if (!text.isEmpty()) KDash.log(l.substring(0, 1), l.substring(2, cut).trim(), text);
    }
}
