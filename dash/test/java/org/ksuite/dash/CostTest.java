package org.ksuite.dash;

import java.util.*;

/** kdash/updateMs is off unless a team asks for it. */
public final class CostTest {
    static void check(boolean ok, String what) { if (!ok) { System.out.println("FAILED  " + what); System.exit(1); } System.out.println("ok  " + what); }
    static void loops(int n) throws InterruptedException { for (int i = 0; i < n; i++) { KDash.put("sig/x", i); KDash.update(); Thread.sleep(2); } Thread.sleep(200); }

    /** Every value of kdash/updateMs a page has, from the first message and the ones after. */
    static List<Double> cost(Page p) {
        List<Object> names = new ArrayList<>(); List<Double> v = new ArrayList<>();
        synchronized (p.got) { for (Map<?, ?> m : p.got) {
            if (m.get("k").equals("hello")) names.addAll((List<?>) m.get("names"));
            if (m.get("k").equals("name")) names.add(m.get("name"));
            if (m.get("k").equals("hello") || m.get("k").equals("s")) for (Object f : (List<?>) m.get("f")) {
                List<?> l = (List<?>) f;
                for (int i = 1; i < l.size(); i += 2) if ("kdash/updateMs".equals(names.get(((Number) l.get(i)).intValue()))) v.add(((Number) l.get(i + 1)).doubleValue());
            }
        } }
        return v;
    }

    public static void main(String[] a) throws Exception {
        KDash.start(LoopTest.ROBOT, "t", 0, null);
        Page p = new Page(true); p.want("hello");
        loops(20);
        check(cost(p).isEmpty(), "kdash/updateMs is off by default");
        KDash.showCost(true); loops(20);
        List<Double> v = cost(p);
        boolean sane = v.size() >= 15; for (double x : v) sane &= x >= 0 && x < 1000;
        check(sane, "turned on, each loop says what update() cost in ms: " + v.size() + " values");
        KDash.showCost(false); loops(2); int n = cost(p).size(); loops(20);
        check(cost(p).size() == n, "turned off again, it stops");
        // Make update() wait 200 ms on purpose, so the number has to be real and in milliseconds.
        KDash.showCost(true); loops(2);
        java.lang.reflect.Field one = KDash.class.getDeclaredField("I"), held = KDash.class.getDeclaredField("lock");
        one.setAccessible(true); held.setAccessible(true);
        final Object lock = held.get(one.get(null));
        final java.util.concurrent.CountDownLatch holding = new java.util.concurrent.CountDownLatch(1);
        KDash.put("sig/x", 1);
        Thread other = new Thread(() -> { synchronized (lock) { holding.countDown(); try { Thread.sleep(200); } catch (InterruptedException e) { throw new IllegalStateException(e); } } });
        other.start(); holding.await(); KDash.update(); other.join(); loops(2);
        double most = Collections.max(cost(p));
        check(most >= 150 && most < 5000, "a 200 ms update() is reported as " + Math.round(most) + " ms");
        System.exit(0);
    }
}
