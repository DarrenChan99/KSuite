package com.kalipso.kload;
import static org.junit.Assert.*;
import org.junit.Test;
/** Exact counts of starts. A "start" is a load of that code by a new app process. */
public class StartsTest {
    /** Restarts while no start is ever confirmed. Returns what ran at each start. */
    private static java.util.List<String> starts(Rig r, int n) {
        java.util.List<String> out = new java.util.ArrayList<>();
        for (int i = 0; i < n; i++) { r.fs.restart(SimFs.Loss.KEEP_ALL, null); try { r.boot(); out.add(r.loaded); } catch (SimFs.PowerCut e) { out.add("died"); } }
        return out;
    }
    private static int count(java.util.List<String> l, String x) { return java.util.Collections.frequency(l, x); }

    @Test public void confirmedCodeGetsEightUnconfirmedStartsThenTheOneBefore() throws Exception {
        Rig r = new Rig().boot(); String a = r.deploy(1, Rig.GOOD), b = r.deploy(2, Rig.GOOD);
        java.util.List<String> s = starts(r, 30);
        assertEquals(8, count(s, b)); assertEquals(8, count(s, a)); assertEquals(14, count(s, "base")); assertEquals("base", s.get(29));
        assertEquals("told at each step back", 2, r.tells);
    }
    @Test public void trialCodeThatNeverSettlesRunsTwice() throws Exception {
        Rig r = new Rig().boot(); r.engine.accept(r.bundle(1, Rig.GOOD)); r.engine.tick();
        assertEquals("one more after the first", 1, count(starts(r, 10), Bundle.idOf(r.bundle(1, Rig.GOOD))));
    }
    @Test public void aWaitingBundleThatKillsTheAppAtBootRunsTwice() throws Exception {
        Rig r = new Rig().boot(); String good = r.deploy(1, Rig.GOOD); r.engine.accept(r.bundle(2, Rig.KILLS_APP));
        java.util.List<String> s = starts(r, 6); assertEquals(2, count(s, "died")); assertEquals(good, s.get(2));
    }
    @Test public void killerCodeWithStorageThatStopsWorkingNeverLoops() throws Exception {
        for (int at = 0; at < 8; at++) {
            Rig r = new Rig().boot(); r.deploy(1, Rig.GOOD); r.engine.accept(r.bundle(2, Rig.KILLS_APP));
            int died = 0; for (int i = 0; i < 12; i++) { r.fs.restart(SimFs.Loss.KEEP_ALL, null); r.fs.failAt = at; r.fs.failFromThereOn = true; try { r.boot(); } catch (SimFs.PowerCut e) { died++; } }
            Integer n = r.loads.get(Bundle.idOf(r.bundle(2, Rig.KILLS_APP))); // Counted at the load, because launch() swallows the pretend death when storage is broken.
            assertTrue("killer code loaded " + n + " times, storage failing at " + at, n == null || n <= 2);
        }
    }
    /** Files left in private storage as another version would, or half way states. */
    @Test public void confirmOnlyOnceAndSurvives() throws Exception {
        Rig r = new Rig().boot(); String a = r.deploy(1, Rig.GOOD);
        for (int i = 0; i < 100; i++) { r.fs.restart(SimFs.Loss.LOSE_ALL, null); r.boot(); r.confirm(); assertEquals(a, r.loaded); }
    }
}
