package org.ksuite.dash;

import java.lang.management.*;
import java.util.*;

/**
 * What K Dash costs the robot. Not part of check.sh, because timings depend on the machine, and a laptop is not a Control Hub.
 * 60 signals at 100 loops a second. "Loop" is the 60 put() calls and the update(). "Behind" is the thread that sends.
 */
public final class Speed {
    private static final com.sun.management.ThreadMXBean T = (com.sun.management.ThreadMXBean) ManagementFactory.getThreadMXBean();
    private static final String[] NAME = new String[60];

    public static void main(String[] a) throws Exception {
        int loops = a.length > 0 ? Integer.parseInt(a[0]) : 600;
        for (int k = 0; k < NAME.length; k++) NAME[k] = "part" + k % 7 + "/signal" + k;
        KDash.start(LoopTest.ROBOT, "Speed", 0, null);
        KDash.state("Speed", "running");
        for (int i = 0; i < 60000; i++) { loop(i); if (i % 1000 == 0) Thread.sleep(60); }
        measure("no page", loops);
        Page p = new Page(true); p.want("hello"); measure("one page", loops);
        Page g = new Page(false); g.want("hello"); g.say("k", "agent", "code", "111111"); measure("one page and an agent", loops);
        System.exit(0);
    }

    private static void loop(int i) { for (int k = 0; k < NAME.length; k++) KDash.put(NAME[k], Math.sin(i / 50.0 + k)); KDash.update(); }

    private static void measure(String what, int loops) throws InterruptedException {
        long me = Thread.currentThread().getId(), it = 0;
        for (Thread t : Thread.getAllStackTraces().keySet()) if (t.getName().equals("k-dash batch")) it = t.getId();
        Thread.sleep(300);
        long[] each = new long[loops];
        long cpu = T.getThreadCpuTime(it), made = T.getThreadAllocatedBytes(it), mine = 0, began = System.nanoTime();
        for (int i = 0; i < loops; i++) {
            long m = T.getThreadAllocatedBytes(me), t = System.nanoTime(); loop(i); each[i] = System.nanoTime() - t; mine += T.getThreadAllocatedBytes(me) - m;
            Thread.sleep(10);
        }
        double secs = (System.nanoTime() - began) / 1e9;
        cpu = T.getThreadCpuTime(it) - cpu; made = T.getThreadAllocatedBytes(it) - made;
        Arrays.sort(each);
        System.out.printf(Locale.ROOT, "%-22s loop: middle %.1f us, 99%% under %.1f us, %d bytes. Behind: %.2f ms of CPU and %.0f KB a second. Load %.1f%n", what, each[loops / 2] / 1e3, each[loops * 99 / 100] / 1e3, mine / loops, cpu / 1e6 / secs, made / 1e3 / secs, ManagementFactory.getOperatingSystemMXBean().getSystemLoadAverage());
    }
}
