package com.kalipso.kload;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;
import static org.junit.Assert.fail;

import java.security.KeyPair;
import java.security.KeyPairGenerator;
import java.security.spec.ECGenParameterSpec;
import java.util.Collections;
import java.util.HashMap;
import java.util.HashSet;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;

/** A robot on a desk: a fake disk, a fake SDK, and the real engine. Checks the rules on every load. */
final class Rig implements Host {
    static final String LIBS = Bytes.sha256("libs".getBytes(Bytes.UTF8));
    static final String APP = Bytes.sha256("app".getBytes(Bytes.UTF8));
    static final KeyPair KEY = newKey();
    static final KeyPair STRANGER = newKey();

    private static final Map<String, byte[]> SIGNED = new ConcurrentHashMap<String, byte[]>();
    static final int GOOD = 0, THROWS = 1, KILLS_APP = 2;

    final SimFs fs;
    final Keys keys;
    String app = APP;
    Engine engine;
    boolean opModeActive = false;
    /** What each bundle does when it loads. */
    final Map<String, Integer> behaviour = new HashMap<String, Integer>();
    final Set<String> signedByUs = new HashSet<String>();
    final Map<String, Integer> loads = new HashMap<String, Integer>();
    final Set<String> everGood = new HashSet<String>();
    String loaded = "nothing";
    int tells = 0;
    /** Warnings that hot code is running, counted apart from the warnings that something went wrong. */
    int hotTells = 0;

    Rig() {
        this(new SimFs());
    }

    Rig(SimFs fs) {
        this.fs = fs;
        try {
            keys = Keys.parse(Keys.line("laptop", KEY.getPublic()));
        } catch (Exception e) {
            throw new AssertionError(e);
        }
    }

    static KeyPair newKey() {
        try {
            KeyPairGenerator g = KeyPairGenerator.getInstance("EC");
            g.initialize(new ECGenParameterSpec("secp256r1"));
            return g.generateKeyPair();
        } catch (Exception e) {
            throw new AssertionError(e);
        }
    }

    byte[] bundle(long build, int behaves) {
        return bundle(build, behaves, LIBS, KEY);
    }

    byte[] bundle(long build, int behaves, String libs, KeyPair key) {
        try {
            // Signing is slow and the crash tests need the same few bundles thousands of times.
            String same = build + " " + libs + " " + (key == KEY);
            byte[] raw = SIGNED.get(same);
            if (raw == null) {
                raw = Bundle.sign(build, libs, "test " + build,
                        Collections.singletonMap("code.jar", ("code " + build).getBytes(Bytes.UTF8)), key.getPrivate());
                SIGNED.put(same, raw);
            }
            behaviour.put(Bundle.idOf(raw), behaves);
            if (key == KEY && libs.equals(LIBS)) signedByUs.add(Bundle.idOf(raw));
            return raw;
        } catch (Exception e) {
            throw new AssertionError(e);
        }
    }

    Rig boot() {
        opModeActive = false;
        loaded = "nothing";
        engine = new Engine(fs, keys, app, LIBS, this, new Engine.Limits());
        engine.boot();
        assertEquals("the engine and the robot agree", engine.running(), loaded);
        return this;
    }

    void confirm() {
        String id = engine.running();
        engine.confirm(id);
        if (!id.equals("base") && engine.phase(id)[0].equals("confirmed")) everGood.add(id);
    }

    /** Deploys and lets it run its health window. */
    String deploy(long build, int behaves) throws Refused {
        String id = engine.accept(bundle(build, behaves));
        engine.tick();
        confirm();
        return id;
    }

    void refused(byte[] raw, String why) {
        try {
            engine.accept(raw);
            fail("should have been refused: " + why);
        } catch (Refused e) {
            assertTrue(e.getMessage() + " should mention " + why, e.getMessage().contains(why));
        }
    }

    @Override
    public void load(Bundle b) {
        if (fs.dead) throw new SimFs.PowerCut();
        assertFalse("code changed while an OpMode was running", opModeActive);
        assertTrue("ran a bundle we never signed", signedByUs.contains(b.id));
        assertEquals("code " + b.build, new String(b.files().get("code.jar"), Bytes.UTF8));
        Integer n = loads.get(b.id);
        loads.put(b.id, n == null ? 1 : n + 1);
        int behaves = behaviour.get(b.id);
        if (behaves == THROWS) throw new NoClassDefFoundError("team code is broken (test)");
        if (behaves == KILLS_APP) {
            fs.dead = true;
            throw new SimFs.PowerCut();
        }
        loaded = b.id;
    }

    @Override
    public void loadBase() {
        assertFalse(opModeActive);
        loaded = "base";
    }

    @Override
    public boolean whenIdle(Runnable action) {
        if (opModeActive) return false;
        action.run();
        return true;
    }

    @Override
    public void tell(String message) {
        if (message.startsWith(Engine.HOT)) hotTells++;
        else tells++;
        // The one allowed way to lose confirmed code: it never stayed up, this many starts in a row. Only
        // the one before it is still kept, so only that one stays protected.
        if (message.endsWith("did not stay up after " + new Engine.Limits().goodStarts + " starts")) {
            State before = null; // Not saved yet, so it still names the dropped bundle and its fallback.
            try {
                before = State.decode(fs.read(Engine.STATE, 64 * 1024));
            } catch (java.io.IOException e) {
                // Nothing to protect.
            }
            everGood.retainAll(Collections.singleton(before == null ? null : before.previous));
        }
    }

    @Override
    public void note(String message) {
        // A log that is broken must change nothing, so in every test it is.
        throw new IllegalStateException("the log is broken (test)");
    }
}
