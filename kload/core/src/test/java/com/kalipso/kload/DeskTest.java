package com.kalipso.kload;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertTrue;

import java.util.Arrays;
import org.junit.Before;
import org.junit.Test;

public class DeskTest {
    private final Rig rig = new Rig().boot();
    private final SimFs shared = new SimFs();
    private Desk desk;

    @Before
    public void open() throws Exception {
        desk = new Desk(shared, rig.engine);
        desk.open();
    }

    private String hand(byte[] raw) throws Exception {
        return hand(raw, Bundle.idOf(raw));
    }

    private String hand(byte[] raw, String id) throws Exception {
        shared.write("upload/" + id, raw);
        shared.rename("upload/" + id, "inbox/" + Desk.inboxName(id, rig.app));
        return id;
    }

    private String answer(String id) throws Exception {
        String s = new String(shared.read("answers/" + id, 9999), Bytes.UTF8);
        assertTrue(s.endsWith("\nend\n"));
        return s;
    }

    @Test
    public void aCutOffUploadIsNeverRead() throws Exception {
        byte[] raw = rig.bundle(1, Rig.GOOD);
        shared.write("upload/" + Bundle.idOf(raw), Arrays.copyOf(raw, 50));
        desk.poll(false);
        assertEquals("base", rig.loaded);
        assertEquals(1, shared.list("upload").size());
        assertTrue(shared.list("answers").isEmpty());
    }

    /**
     * What Sloth 0.2.4 did on the team's robot: an upload died, the cut-off file took the place of the
     * good one, and the app was stuck on it at every start (the team's kload.sh, lines 4 to 6).
     */
    @Test
    public void aCutOffUploadNeverStopsTheNextStarts() throws Exception {
        String good = hand(rig.bundle(1, Rig.GOOD));
        desk.poll(false);
        rig.confirm();
        byte[] next = rig.bundle(2, Rig.GOOD);
        for (int size = 0; size < next.length; size += 7) {
            // Both where uploads go, and handed over by someone who skipped the upload folder.
            shared.write("upload/" + Bundle.idOf(next), Arrays.copyOf(next, size));
            shared.write("inbox/" + Desk.inboxName(Bundle.idOf(next), rig.app), Arrays.copyOf(next, size));
            rig.boot();
            rig.confirm();
            desk = new Desk(shared, rig.engine);
            desk.open();
            desk.poll(false);
            assertEquals(good, rig.engine.running());
            assertEquals(good, rig.loaded);
        }
        hand(next);
        desk.poll(false);
        assertEquals("a complete upload then works", Bundle.idOf(next), rig.loaded);
    }

    @Test
    public void theAnswerFollowsTheBundle() throws Exception {
        String id = hand(rig.bundle(1, Rig.GOOD));
        rig.opModeActive = true;
        desk.poll(true);
        assertTrue(answer(id).startsWith("phase unchecked"));
        assertEquals("nothing is read while an OpMode runs", 1, shared.list("inbox").size());
        rig.opModeActive = false;
        desk.poll(false);
        assertTrue(answer(id).startsWith("phase trial"));
        assertTrue(shared.list("inbox").isEmpty());
        rig.confirm();
        desk.report();
        assertTrue(answer(id).startsWith("phase confirmed"));
        String next = hand(rig.bundle(2, Rig.THROWS));
        desk.poll(false);
        assertTrue(answer(next).startsWith("phase failed\nwhy java.lang.NoClassDefFoundError"));
        assertTrue("the old one is running again", answer(id).startsWith("phase confirmed"));
    }

    @Test
    public void aCrashDuringATrialIsStillAnsweredAfterTheRestart() throws Exception {
        String id = hand(rig.bundle(1, Rig.KILLS_APP));
        for (int i = 0; i < 2; i++) {
            try {
                if (i == 0) desk.poll(false);
                else rig.boot();
            } catch (SimFs.PowerCut e) {
                rig.fs.restart(SimFs.Loss.LOSE_ALL, null);
            }
        }
        rig.boot();
        desk = new Desk(shared, rig.engine);
        desk.open();
        assertTrue(answer(id), answer(id).startsWith("phase failed\nwhy it did not stay up after 2 starts"));
    }

    /** Found in review: an upload that waited for an OpMode used to replace a newer full install. */
    @Test
    public void anUploadFromBeforeAFullInstallNeverRuns() throws Exception {
        rig.opModeActive = true;
        String old = hand(rig.bundle(5, Rig.GOOD));
        desk.poll(true);
        rig.app = Bytes.sha256(new byte[]{9});
        // The power may go at any point of the first start, so try the start twice as well.
        for (int starts = 0; starts < 2; starts++) rig.boot();
        desk = new Desk(shared, rig.engine);
        desk.open();
        desk.poll(false);
        assertEquals("base", rig.loaded);
        assertTrue(answer(old).contains("installed again"));
        String next = hand(rig.bundle(6, Rig.GOOD));
        desk.poll(false);
        assertEquals(next, rig.loaded);
    }

    /** Found in review: a full shared folder used to turn K Load off, and the 9th start lost a good build. */
    @Test
    public void aBrokenSharedFolderNeverCostsAGoodBuild() throws Exception {
        String good = rig.deploy(1, Rig.GOOD);
        for (int start = 0; start < 30; start++) {
            rig.boot();
            SimFs full = new SimFs();
            full.failAt = 0;
            full.failFromThereOn = true;
            Watch w = new Watch(rig.engine, new Desk(full, rig.engine), 1000);
            assertTrue(w.step(false, 0).contains("deploys are off"));
            w.step(false, 1);
            w.step(false, 1001);
            assertEquals("start " + start, good, rig.loaded);
        }
        rig.boot();
        SimFs later = new SimFs();
        later.failAt = 0;
        Watch w = new Watch(rig.engine, new Desk(later, rig.engine), 1000);
        assertTrue(w.step(false, 0) != null);
        assertTrue("it works again once the folder does", w.step(false, 1) == null);
        assertTrue(later.exists("status"));
    }

    @Test
    public void newCodeIsConfirmedOnlyAfterItsWholeWindow() throws Exception {
        Watch w = new Watch(rig.engine, desk, 1000);
        w.step(false, 0);
        String id = hand(rig.bundle(1, Rig.GOOD));
        w.step(false, 5000);
        // Checking and loading took until 5900. That does not count as staying healthy.
        w.step(false, 5900);
        w.step(false, 6899);
        assertEquals("trial", rig.engine.phase(id)[0]);
        w.step(false, 6900);
        w.step(false, 6901);
        assertTrue(answer(id).startsWith("phase confirmed"));
    }

    /** A laptop must never read "not running yet" about code that has started. */
    @Test
    public void noWaitingAnswerOutlivesASwitch() throws Exception {
        String id = rig.engine.accept(rig.bundle(1, Rig.GOOD));
        desk.open();
        assertTrue(answer(id).startsWith("phase waiting"));
        shared.failAt = shared.ops;
        shared.failFromThereOn = true;
        try {
            desk.poll(false);
        } catch (java.io.IOException full) {
            // Expected.
        }
        assertTrue("it started, and the answer still says it waits", !id.equals(rig.loaded) || !shared.exists("answers/" + id));
    }

    @Test
    public void theBeatKeepsChangingOnlyWhileTheRobotAnswers() throws Exception {
        rig.opModeActive = true;
        String id = hand(rig.bundle(1, Rig.GOOD));
        desk.poll(true);
        String first = answer(id);
        assertTrue(first, first.contains("\nbeat "));
        for (int i = 0; i < 4; i++) desk.poll(true);
        assertTrue(!first.equals(answer(id)));
    }

    @Test
    public void storageThatFailsAtTheSwitchIsNotCalledWaiting() throws Exception {
        rig.engine.accept(rig.bundle(1, Rig.GOOD));
        desk.open();
        rig.fs.failAt = rig.fs.ops;
        rig.fs.failFromThereOn = true;
        desk.poll(false);
        assertEquals("base", rig.loaded);
        String a = answer(Bundle.idOf(rig.bundle(1, Rig.GOOD)));
        assertTrue(a, a.startsWith("phase failed") && a.contains("After a restart it may run"));
        rig.opModeActive = true;
        String next = hand(rig.bundle(2, Rig.GOOD));
        desk.poll(true);
        assertTrue(answer(next), answer(next).startsWith("phase refused"));
        assertTrue("a refused upload must not run after a restart", shared.list("inbox").isEmpty());
    }

    @Test
    public void hotCodeIsAnnouncedWhenItStarts() throws Exception {
        assertEquals(0, rig.hotTells);
        rig.deploy(1, Rig.GOOD);
        assertEquals(1, rig.hotTells);
        rig.boot();
        assertEquals(2, rig.hotTells);
        rig.app = Bytes.sha256(new byte[]{9});
        rig.boot();
        assertEquals("not for the installed app", 2, rig.hotTells);
    }

    @Test
    public void junkInTheInboxIsRefusedOrRemoved() throws Exception {
        String wrongName = hand(rig.bundle(1, Rig.GOOD), Bytes.sha256(new byte[5]));
        String junk = hand(new byte[100], Bytes.sha256(new byte[6]));
        shared.write("inbox/..kload", new byte[1]);
        desk.poll(false);
        assertTrue(answer(junk).startsWith("phase refused"));
        assertTrue(answer(wrongName).startsWith("phase refused"));
        assertTrue(shared.list("inbox").isEmpty());
        assertEquals("a refused bundle must not run", "base", rig.loaded);
    }
}
