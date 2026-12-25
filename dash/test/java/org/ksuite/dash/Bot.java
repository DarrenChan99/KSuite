package org.ksuite.dash;

import java.util.*;

/** A pretend robot with every kind of constant, run by test/ui.mjs and test/test.mjs. Type a command on stdin to make something happen. */
public final class Bot {
    public enum Mode { SLOW, FAST }

    @KTune("Arm v1.2")
    public static class ArmConstants {
        public static double exact = 0.123456789012, tiny = 1.5e-9, huge = 2.5e12;
        public static int ticks = 1234567;
        public static float ratio = 0.1f;
        public static long stamp = 5;
        public static boolean on = true;
        public static Mode mode = Mode.SLOW;
        public static String label = "Überarm 腕";
        public static String empty = null;
    }

    private static volatile int loops;

    public static void main(String[] a) throws Exception {
        final java.io.File web = new java.io.File(a[0]);
        final String[] now = {"", "stopped"};
        KDash.constants(ArmConstants.class);
        KDash.start(new KDash.Robot() {
            public List<Map<String, Object>> opModes() { return new ArrayList<>(Arrays.asList(Json.obj("name", "Bras été 机器人", "kind", "TeleOp"), Json.obj("name", "Second", "kind", "Auto"))); }
            public void init(String n) { now[0] = n; go("init"); }
            public void start() { go("running"); }
            public void stop() { go("stopped"); }
            private void go(String p) { now[1] = p; KDash.state(now[0], p); }
        }, "Test robot", Integer.parseInt(a[1]), p -> { java.io.File f = new java.io.File(web, p); return f.isFile() ? new java.io.FileInputStream(f) : null; });
        System.out.println("port " + KDash.port());
        Scanner in = new Scanner(System.in, "UTF-8");
        Thread t = new Thread(() -> { while (in.hasNextLine()) command(in.nextLine()); System.exit(0); });
        t.setDaemon(true); t.start();
        for (int i = 0; ; i++) {
            KDash.put("arm/target", 10); KDash.put("arm/speed", Math.sin(i / 50.0) * 10); KDash.put("arm/角度", i % 50 == 0 ? Double.NaN : i % 50 == 1 ? Double.POSITIVE_INFINITY : i % 100);
            KDash.put("arm/huge", 1e300 * Math.sin(i / 50.0));
            KDash.update();
            loops = i;
            Thread.sleep(20);
        }
    }

    private static void command(String c) {
        if (c.startsWith("log ")) KDash.log("W", "Test", c.substring(4));
        else if (c.startsWith("say ")) { String[] p = c.split(" ", 4); KDash.log(p[1], p[2], p[3]); }
        else if (c.startsWith("screen ")) KDash.telemetry(Arrays.asList(c.substring(7).split("~")), " : ", " | ");
        else if (c.startsWith("many ")) for (int i = Integer.parseInt(c.substring(5)); i > 0; i--) KDash.log("I", "Many", "kind " + Integer.toString(i, 36).replaceAll("[0-9]", "z") + "-" + Integer.toBinaryString(i).replace('0', 'a').replace('1', 'b'));
        else if (c.startsWith("burst ")) for (int i = Integer.parseInt(c.substring(6)); i > 0; i--) KDash.log("I", "Burst", "line " + i);
        else if (c.startsWith("soak ")) { for (int i = Integer.parseInt(c.substring(5)); i > 0; i--) { KDash.put("arm/speed", i % 100); KDash.update(); if (i % 4 == 0) try { Thread.sleep(1); } catch (InterruptedException e) { return; } } System.gc(); System.out.println("soaked " + (Runtime.getRuntime().totalMemory() - Runtime.getRuntime().freeMemory()) / 1000000); }
        else if (c.equals("config")) { KDash.constants(team.a.Shooter.class); KDash.refresh(); }
        else if (c.equals("shooter")) System.out.println("shooter " + team.a.Shooter.read() + " " + team.a.Shooter.steps[1]);
        else if (c.startsWith("code ")) ArmConstants.exact = Double.parseDouble(c.substring(5));
        else if (c.equals("loops")) System.out.println("loops " + loops);
        else if (c.equals("values")) System.out.println("values " + ArmConstants.exact + " " + ArmConstants.ticks + " " + ArmConstants.ratio + " " + ArmConstants.stamp + " " + ArmConstants.mode + " " + ArmConstants.empty);
    }
}
