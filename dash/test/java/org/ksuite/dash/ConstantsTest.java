package org.ksuite.dash;

import java.net.*;

/** Other dashboards' annotations, two classes with one name, and a hot reload. */
public final class ConstantsTest {
    public static void main(String[] a) throws Exception {
        Constants c = new Constants();
        c.add(Class.forName("team.a.Shooter")); c.add(Class.forName("team.b.Shooter")); c.add(String.class);
        check(c.json().size() == 8, "finds @Config and @Configurable, skips final fields and plain classes");
        check(c.get("Shooter.kP") != null && c.get("Shooter (b).kP") != null, "two classes with the same name both show");

        c.get("Shooter.boxed").set(40.0); c.get("Shooter.steps[1]").set(60.0); c.get("Shooter.slots[0].kP").set(70.0);
        check(team.a.Shooter.boxed == 40 && team.a.Shooter.steps[1] == 60 && team.a.Shooter.slots[0].kP == 70, "@Config: a Double, an array and an object in an array all change in the running class");
        team.a.Shooter.gains = new team.a.Shooter.Gains(80); c.get("Shooter.gains.kP").set(81.0);
        check(team.a.Shooter.gains.kP == 81, "a change reaches the object the code uses now, not the one it replaced");
        check(c.moved().size() == 4, "it can tell which values differ from what the page was told");
        team.a.Shooter.steps = new double[]{1}; boolean gone = false; try { c.get("Shooter.steps[1]").set(2.0); } catch (IllegalStateException x) { gone = true; }
        check(gone && c.json().size() == 7, "a place that no longer exists is refused and left out");

        URL here = ConstantsTest.class.getProtectionDomain().getCodeSource().getLocation();
        // Loads its own copy of the team's classes, the way a hot reload does.
        ClassLoader fresh = new URLClassLoader(new URL[]{here}, ConstantsTest.class.getClassLoader()) {
            @Override protected Class<?> loadClass(String n, boolean r) throws ClassNotFoundException { if (n.startsWith("team.")) { Class<?> k = findLoadedClass(n); return k != null ? k : findClass(n); } return super.loadClass(n, r); }
        };
        Class<?> now = Class.forName("team.a.Shooter", true, fresh);
        c.clear(); c.add(now); c.get("Shooter.kP").set(9.0);
        check((double) now.getMethod("read").invoke(null) == 9, "after a hot reload, tuning reaches the running code");
        check(team.a.Shooter.read() == 1, "and leaves the old copy alone");

        c.clear(); c.add(Bot.ArmConstants.class);
        check(String.valueOf(c.json()).contains("name=exact"), "a group name with a dot in it doesn't leak into the constant's name");
        Constants.Entry ratio = c.get("Arm v1.2.ratio"), ticks = c.get("Arm v1.2.ticks"), stamp = c.get("Arm v1.2.stamp");
        check(ratio.get().equals(0.1), "a float reads back as it was typed");
        check(refuses(ratio, 1e300) && refuses(stamp, 1e30) && refuses(stamp, 0x1p63) && refuses(ticks, 2147483648.0) && refuses(ticks, 1.5), "a number too big for its field is refused, not turned into infinity or the largest whole number");
        ticks.set(-2147483648.0); check(ticks.get().equals(Integer.MIN_VALUE), "the smallest int is allowed");
        restart();

        // Pass a folder of compiled classes to check a real robot app instead of the simulator.
        Scan s = new Scan(); s.dir(a.length > 0 ? new java.io.File(a[0]) : new java.io.File(here.toURI()));
        java.util.List<String> tune = new java.util.ArrayList<>();
        java.util.Map<String, java.util.List<String>> back = Scan.parse(new java.io.StringReader(s.text()), tune);
        check(!tune.isEmpty() && !back.isEmpty() && back.equals(s.result()), "the robot reads back the same list the laptop wrote: " + tune.size() + " classes, " + back.size() + " OpModes");
    }
    private static boolean refuses(Constants.Entry e, double v) throws Exception { Object was = e.get(); try { e.set(v); return false; } catch (IllegalArgumentException x) { return was.equals(e.get()); } }

    /** K Dash off and on again, as the switch OpMode does. Also a robot where the port was taken, so nothing is listening. */
    private static void restart() throws Exception {
        KDash.Robot none = new KDash.Robot() { public java.util.List<java.util.Map<String, Object>> opModes() { return new java.util.ArrayList<>(); } public void init(String n) { } public void start() { } public void stop() { } };
        java.lang.reflect.Field all = KDash.class.getDeclaredField("I"), held = KDash.class.getDeclaredField("out"), old = KDash.class.getDeclaredField("history");
        all.setAccessible(true); held.setAccessible(true); old.setAccessible(true);
        for (int i = 0; i < 20000; i++) { KDash.put("x", i); KDash.update(); }
        check(((java.util.List<?>) held.get(all.get(null))).isEmpty(), "with no server running, samples don't pile up in memory");
        KDash.start(none, "a", 0, null); Thread.sleep(300); KDash.put("x", 1); KDash.update();
        KDash.setEnabled(false); KDash.setEnabled(true); KDash.start(none, "a", 0, null); KDash.put("x", 2); KDash.update(); KDash.stop();
        long last = -1; boolean ordered = true;
        for (Frame f : ((History) old.get(all.get(null))).all()) { ordered &= f.t >= last; last = f.t; }
        check(ordered, "turning K Dash off and on doesn't send time backwards");
    }

    static void check(boolean ok, String what) { if (!ok) { System.out.println("FAILED  " + what); System.exit(1); } System.out.println("ok  " + what); }
}
