package org.ksuite.dash;

import java.io.*;
import java.lang.management.*;
import java.util.*;
import java.util.concurrent.locks.LockSupport;

/**
 * A robot loop left running for hours. "robot OUT MINUTES" is a loop with K Dash at 100 loops a second and 60 signals.
 * "control OUT MINUTES" is the same loop without it, run at the same time, so this computer's own stalls can be told apart.
 * Writes OUT/ROLE-stalls.csv and OUT/ROLE-samples.csv. soak.mjs starts both and the pages.
 */
public final class Soak {
    @KTune("Soak") public static class Tune { public static double gain = 1; }
    static final ThreadMXBean THREADS = ManagementFactory.getThreadMXBean();
    static final RuntimeMXBean RUN = ManagementFactory.getRuntimeMXBean();
    static volatile long loops, over2, over10;
    static volatile double worst, worstCpu, sink;

    public static void main(String[] a) throws Exception {
        final boolean robot = a[0].equals("robot");
        final File out = new File(a[1]);
        long end = System.nanoTime() + (long) (Double.parseDouble(a[2]) * 60e9);
        if (robot) {
            KDash.constants(Tune.class);
            KDash.start(LoopTest.ROBOT, "Soak", 0, null);
            KDash.recordFolder(new File(out, "runs"));
            // SOAK_RECORD=0 leaves recording off, to compare.
            KDash.record(!"0".equals(System.getenv("SOAK_RECORD")));
            System.out.println("port " + KDash.port());
        }
        THREADS.setThreadContentionMonitoringEnabled(true);
        try (final PrintWriter stalls = new PrintWriter(new FileWriter(new File(out, a[0] + "-stalls.csv")), true);
             final PrintWriter samples = new PrintWriter(new FileWriter(new File(out, a[0] + "-samples.csv")), true)) {
            stalls.println("uptimeMs,wallMs,cpuMs,monitorWaits,monitorWaitMs,parks");
            samples.println("seconds,heapUsedMB,liveAfterFullGcMB,threads,openFiles,kdashThreads,clients,recordedMB,loops,over2ms,over10ms,worstMs,worstCpuMs,load");
            Thread sampler = new Thread(() -> sample(out, samples));
            sampler.setDaemon(true);
            sampler.start();
            loop(robot, end, stalls);
        }
        System.out.println(a[0] + " done: " + loops + " loops");
        System.exit(0);
    }

    private static void loop(boolean robot, long end, PrintWriter stalls) {
        long me = Thread.currentThread().getId(), next = System.nanoTime(), phaseEnd = next;
        ThreadInfo before = THREADS.getThreadInfo(me);
        String[] names = new String[55];
        for (int k = 0; k < names.length; k++) names[k] = "soak/" + LoopTest.word(k);
        int phase = 0;
        for (int i = 0; System.nanoTime() < end; i++) {
            next += 10_000_000L;
            while (System.nanoTime() < next) LockSupport.parkNanos(next - System.nanoTime());
            // Fallen far behind (the computer slept or was swamped): don't race to catch up.
            if (System.nanoTime() - next > 100_000_000L) next = System.nanoTime();
            // Counted after the sleep, so only a park inside K Dash's part shows.
            long parked = THREADS.getThreadInfo(me).getWaitedCount();
            long cpu = THREADS.getCurrentThreadCpuTime(), wall = System.nanoTime();
            if (robot) {
                // Like a match: init, two and a half minutes of running, stop, again.
                if (wall >= phaseEnd) {
                    phase = (phase + 1) % 3;
                    KDash.state("Soak", phase == 1 ? "init" : phase == 2 ? "running" : "stopped");
                    phaseEnd = wall + (phase == 2 ? 150_000_000_000L : 2_000_000_000L);
                }
                for (int k = 0; k < names.length; k++) KDash.put(names[k], Tune.gain * Math.sin(i / 50.0 + k));
                if (i % 10 == 0) KDash.log("D", "Soak", "loop " + i + " is fine");
                // As the SDK sends it, four times a second. Five signals, so 60 in all.
                if (i % 25 == 0) KDash.telemetry(Arrays.asList("count : " + i, "Motors : left (" + (i % 7) / 10.0 + "), right (0.5)", "arm | angle : " + i % 90 + " deg | homed : true", "Status : Running"), " : ", " | ");
                KDash.update();
            } else {
                double s = 0;
                for (int k = 0; k < names.length; k++) s += Math.sin(i / 50.0 + k);
                sink = s;
            }
            double ms = (System.nanoTime() - wall) / 1e6, cpuMs = (THREADS.getCurrentThreadCpuTime() - cpu) / 1e6;
            ThreadInfo after = THREADS.getThreadInfo(me);
            loops++;
            worst = Math.max(worst, ms);
            worstCpu = Math.max(worstCpu, cpuMs);
            if (ms > 2) {
                over2++;
                if (ms > 10) over10++;
                stalls.println(String.format(Locale.ROOT, "%d,%.3f,%.3f,%d,%d,%d", RUN.getUptime(), ms, cpuMs, after.getBlockedCount() - before.getBlockedCount(), after.getBlockedTime() - before.getBlockedTime(), after.getWaitedCount() - parked));
            }
            before = after;
        }
    }

    /** Every ten seconds. Every ten minutes it asks for a full GC, so the next line says what is really still held. */
    private static void sample(File out, PrintWriter samples) {
        MemoryMXBean memory = ManagementFactory.getMemoryMXBean();
        com.sun.management.UnixOperatingSystemMXBean os = (com.sun.management.UnixOperatingSystemMXBean) ManagementFactory.getOperatingSystemMXBean();
        for (int n = 0; ; n++) {
            String live = "";
            // The first after one minute, then every ten.
            if (n % 60 == 6) { System.gc(); live = String.format(Locale.ROOT, "%.2f", memory.getHeapMemoryUsage().getUsed() / 1e6); }
            int kdash = 0, clients = 0;
            // One "k-dash send" thread for each laptop connected.
            for (Thread t : Thread.getAllStackTraces().keySet()) { if (t.getName().startsWith("k-dash")) kdash++; if (t.getName().equals("k-dash send")) clients++; }
            long recorded = 0;
            File[] runs = new File(out, "runs").listFiles();
            if (runs != null) for (File f : runs) recorded += f.length();
            samples.println(String.format(Locale.ROOT, "%d,%.2f,%s,%d,%d,%d,%d,%.2f,%d,%d,%d,%.3f,%.3f,%.1f", RUN.getUptime() / 1000, memory.getHeapMemoryUsage().getUsed() / 1e6, live,
                    THREADS.getThreadCount(), os.getOpenFileDescriptorCount(), kdash, clients, recorded / 1e6, loops, over2, over10, worst, worstCpu, os.getSystemLoadAverage()));
            try { Thread.sleep(10000); } catch (InterruptedException e) { return; }
        }
    }
}
