package com.kalipso.kload;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import java.util.Random;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.atomic.AtomicInteger;
import org.junit.Test;

public class EngineTest {
    private final Rig rig = new Rig().boot();

    private void restart() {
        rig.fs.restart(SimFs.Loss.KEEP_ALL, null);
        rig.boot();
    }

    @Test
    public void aDeployRunsAndSurvivesARestart() throws Exception {
        String id = rig.deploy(1, Rig.GOOD);
        assertEquals(id, rig.loaded);
        restart();
        assertEquals(id, rig.loaded);
        assertEquals("confirmed", rig.engine.phase(id)[0]);
    }

    @Test
    public void replayAndOlderBuildsAreRefused() throws Exception {
        byte[] first = rig.bundle(5, Rig.GOOD);
        rig.engine.accept(first);
        rig.engine.tick();
        rig.confirm();
        rig.deploy(6, Rig.GOOD);
        rig.refused(first, "not newer");
        rig.refused(rig.bundle(3, Rig.GOOD), "not newer");
        restart();
        rig.refused(first, "not newer");
    }

    @Test
    public void sendingTheSameBundleTwiceIsFine() throws Exception {
        byte[] raw = rig.bundle(5, Rig.GOOD);
        assertEquals(rig.engine.accept(raw), rig.engine.accept(raw));
        rig.engine.tick();
        rig.engine.accept(raw);
        assertEquals(1, (int) rig.loads.get(Bundle.idOf(raw)));
    }

    /** After a save that failed half way the disk can be newer than memory, so memory must not be saved over it. */
    @Test
    public void aHalfFailedSaveIsNeverWrittenOver() throws Exception {
        int caught = 0;
        for (int at = 0; at < 12; at++) {
            Rig r = new Rig().boot();
            String first = r.engine.accept(r.bundle(1, Rig.GOOD));
            r.engine.tick();
            r.fs.ops = 0;
            r.fs.failAt = at;
            try {
                r.engine.accept(r.bundle(9, Rig.GOOD));
            } catch (Refused expected) {
                caught++;
            }
            r.fs.failAt = Integer.MAX_VALUE;
            long onDisk = State.decode(r.fs.read(Engine.STATE, 9999)).highest;
            r.engine.confirm(first);
            r.fs.restart(SimFs.Loss.KEEP_ALL, null);
            r.boot();
            assertTrue("the counter went back, failing at " + at, r.engine.highest() >= onDisk);
        }
        assertTrue("the disk never failed", caught > 5);
    }

    @Test
    public void staleLibrariesAreRefused() {
        rig.refused(rig.bundle(1, Rig.GOOD, Bytes.sha256(new byte[1]), Rig.KEY), "full install");
    }

    @Test
    public void nothingChangesDuringAnOpMode() throws Exception {
        rig.opModeActive = true;
        String id = rig.engine.accept(rig.bundle(1, Rig.GOOD));
        assertFalse(rig.engine.tick());
        assertEquals("base", rig.loaded);
        assertEquals("waiting", rig.engine.phase(id)[0]);
        rig.opModeActive = false;
        assertTrue(rig.engine.tick());
        assertEquals(id, rig.loaded);
    }

    @Test
    public void codeThatThrowsGoesBackToTheLastGoodOne() throws Exception {
        String good = rig.deploy(1, Rig.GOOD);
        String broken = rig.deploy(2, Rig.THROWS);
        assertEquals(good, rig.loaded);
        assertEquals("failed", rig.engine.phase(broken)[0]);
        assertTrue(rig.engine.phase(broken)[1].contains("team code is broken"));
        restart();
        assertEquals(good, rig.loaded);
        assertEquals(1, (int) rig.loads.get(broken));
    }

    @Test
    public void codeThatKillsTheAppRunsTwiceAtMost() throws Exception {
        String good = rig.deploy(1, Rig.GOOD);
        String killer = rig.engine.accept(rig.bundle(2, Rig.KILLS_APP));
        int starts = 0;
        try {
            rig.engine.tick();
        } catch (SimFs.PowerCut e) {
            starts++;
        }
        while (starts < 10) {
            rig.fs.restart(SimFs.Loss.LOSE_ALL, null);
            try {
                rig.boot();
                break;
            } catch (SimFs.PowerCut e) {
                starts++;
            }
        }
        assertEquals(2, starts);
        assertEquals(2, (int) rig.loads.get(killer));
        assertEquals(good, rig.loaded);
        assertEquals("failed", rig.engine.phase(killer)[0]);
    }

    @Test
    public void unconfirmedCodeIsNeverTheFallback() throws Exception {
        String good = rig.deploy(1, Rig.GOOD);
        rig.engine.accept(rig.bundle(2, Rig.GOOD));
        rig.engine.tick(); // Build 2 runs but is never confirmed.
        rig.deploy(3, Rig.THROWS);
        assertEquals(good, rig.loaded);
    }

    @Test
    public void quickPowerFlicksDoNotLoseGoodCode() throws Exception {
        String good = rig.deploy(1, Rig.GOOD);
        for (int i = 0; i < 6; i++) restart();
        assertEquals(good, rig.loaded);
        rig.confirm();
        for (int i = 0; i < 6; i++) restart();
        assertEquals(good, rig.loaded);
    }

    @Test
    public void aFullInstallDropsHotCodeButKeepsTheCounter() throws Exception {
        rig.deploy(9, Rig.GOOD);
        rig.app = Bytes.sha256(new byte[3]);
        restart();
        assertEquals("base", rig.loaded);
        rig.refused(rig.bundle(8, Rig.GOOD), "not newer");
        assertEquals(rig.deploy(10, Rig.GOOD), rig.loaded);
    }

    @Test
    public void aDamagedBundleFallsBack() throws Exception {
        String one = rig.deploy(1, Rig.GOOD);
        String two = rig.deploy(2, Rig.GOOD);
        rig.fs.damage("bundles/" + two);
        restart();
        assertEquals(one, rig.loaded);
        rig.fs.damage("bundles/" + one);
        restart();
        assertEquals("base", rig.loaded);
    }

    @Test
    public void aDamagedStateFileRunsTheInstalledAppAndStillRefusesOldBuilds() throws Exception {
        rig.deploy(4, Rig.GOOD);
        rig.fs.damage("state");
        restart();
        assertEquals("base", rig.loaded);
        rig.refused(rig.bundle(3, Rig.GOOD), "not newer");
    }

    @Test
    public void aFullDiskAtAnyStepNeverRunsBadCode() throws Exception {
        int cases = 0;
        for (int forever = 0; forever < 2; forever++) {
            for (int at = 0; at < 60; at++) {
                Rig r = new Rig().boot();
                r.deploy(1, Rig.GOOD);
                r.fs.ops = 0;
                r.fs.failAt = at;
                r.fs.failFromThereOn = forever == 1;
                try {
                    r.engine.accept(r.bundle(2, Rig.GOOD));
                } catch (Refused e) {
                    assertTrue(e.getMessage().contains("could not store"));
                }
                r.engine.tick();
                assertEquals(r.engine.running(), r.loaded);
                assertTrue(!r.loaded.equals("base"));
                r.confirm();
                r.fs.restart(SimFs.Loss.KEEP_ALL, null);
                r.fs.failAt = at; // The disk is still full at the next start.
                r.fs.failFromThereOn = forever == 1;
                r.boot();
                r.fs.restart(SimFs.Loss.KEEP_ALL, null);
                r.boot();
                assertTrue("lost the good code, failing at " + at, !r.loaded.equals("base"));
                cases++;
            }
        }
        System.out.println("COUNT full-disk cases: " + cases);
    }

    @Test
    public void manyLaptopsAtOnceLeaveOneClearWinner() throws Exception {
        final Random random = new Random(1);
        for (int round = 0; round < 200; round++) {
            final Rig r = new Rig().boot();
            final int n = 6;
            final byte[][] raw = new byte[n][];
            for (int i = 0; i < n; i++) raw[i] = r.bundle(1 + random.nextInt(1000) * 10 + i, Rig.GOOD);
            final CountDownLatch go = new CountDownLatch(1);
            final AtomicInteger accepted = new AtomicInteger();
            Thread[] t = new Thread[n];
            for (int i = 0; i < n; i++) {
                final byte[] mine = raw[i];
                t[i] = new Thread(new Runnable() {
                    @Override
                    public void run() {
                        try {
                            go.await();
                            r.engine.accept(mine);
                            accepted.incrementAndGet();
                            r.engine.tick();
                        } catch (Refused expected) {
                            // A newer one got there first.
                        } catch (InterruptedException e) {
                            throw new AssertionError(e);
                        }
                    }
                });
                t[i].start();
            }
            go.countDown();
            for (Thread x : t) x.join();
            r.engine.tick();
            long newest = 0;
            String winner = null;
            for (byte[] b : raw) {
                Bundle open = Bundle.open(b, r.keys);
                if (open.build > newest) {
                    newest = open.build;
                    winner = open.id;
                }
            }
            assertEquals(winner, r.loaded);
            assertTrue(accepted.get() >= 1);
        }
        System.out.println("COUNT concurrent deploy rounds: 200 with 6 laptops each");
    }

    /** Found in review: the next start with working storage runs it, so "failed" must not sound final. */
    @Test
    public void storageFailingAtTheStartSaysItMayStillRun() throws Exception {
        Rig r = new Rig().boot();
        r.opModeActive = true;
        String id = r.engine.accept(r.bundle(1, Rig.GOOD));
        r.fs.restart(SimFs.Loss.KEEP_ALL, null);
        r.fs.failAt = 3; // After the two folders and their sync: the first write of the state.
        r.fs.failFromThereOn = true;
        r.boot();
        assertEquals("base", r.loaded);
        String why = r.engine.phase(id)[1];
        assertTrue(why, why.contains("After a restart it may run"));
        r.fs.restart(SimFs.Loss.KEEP_ALL, null);
        r.boot();
        assertEquals("and it does", id, r.loaded);
    }

}
