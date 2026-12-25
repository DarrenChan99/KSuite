package com.kalipso.kload;

import java.io.IOException;
import java.util.HashSet;
import java.util.Set;

/**
 * Decides which code runs. The rules, each checked by a test and by the model in formal/:
 *
 * 1. Bytes run only after their signature, hashes and libraries were checked in private storage.
 * 2. The state file is replaced whole, and only after the bundle it names is durable.
 * 3. Code changes only while no OpMode is active.
 * 4. A new bundle is on trial until {@link #confirm}. After too many starts without that, the
 *    engine goes back to the last good bundle, then to the installed app.
 * 5. An older build number is never accepted again.
 */
public final class Engine {
    static final String STATE = "state";
    static final String STATE_NEW = "state.new";
    static final String STAGING = "staging";
    static final String BUNDLES = "bundles";
    /** How the warning about hot code begins. */
    static final String HOT = "K Load started hot loaded code";

    /** Limits a team can change. */
    public static final class Limits {
        /** Starts a bundle on trial gets. Two, so one flat battery during a trial does not cost you the deploy. */
        public int trialStarts = 2;
        /** Starts in a row a good bundle gets without reaching its health window. High, because drivers flick power. */
        public int goodStarts = 8;
    }

    private final Fs fs;
    private final Keys keys;
    private final String app;
    private final String libs;
    private final Host host;
    private final Limits limits;
    private State state;
    private String running = State.BASE;
    /** Set when storage fails half way. No more deploys until the app restarts and reads the disk again. */
    private String broken;

    /**
     * @param app  SHA-256 of the installed app file
     * @param libs fingerprint of the libraries inside it, written by the build
     */
    public Engine(Fs fs, Keys keys, String app, String libs, Host host, Limits limits) {
        this.fs = fs;
        this.keys = keys;
        this.app = app;
        this.libs = libs;
        this.host = host;
        this.limits = limits;
    }

    /** Call once per app start, before any OpMode can run. Never throws: the worst case is the installed app. */
    public synchronized void boot() {
        try {
            fs.mkdirs(STAGING);
            fs.mkdirs(BUNDLES);
            fs.syncDir("");
            for (String f : fs.list(STAGING)) fs.delete(STAGING + "/" + f);
        } catch (IOException e) {
            broken = "storage: " + e.getMessage();
        }
        state = readState();
        State next = state.copy();
        if (!app.equals(next.app)) {
            next = new State();
            next.app = app;
            next.highest = state.highest;
            note("new full install, so older bundles are dropped");
        } else if (!State.NONE.equals(next.pending)) {
            promote(next);
        } else if (!State.BASE.equals(next.current)) {
            int limit = next.good ? limits.goodStarts : limits.trialStarts;
            if (next.tries >= limit) {
                fallBack(next, "it did not stay up after " + next.tries + " starts");
                tell("K Load went back to older code. " + next.failedWhy);
            } else {
                next.tries++;
            }
        }
        if (!save(next)) {
            // The start could not be counted. Only code that was already good may run uncounted.
            state = next;
            if (!next.good) fallBack(state, "storage failed during its trial. After a restart it may run");
        }
        note("start: current " + brief(state.current) + (state.good ? " (confirmed)" : " (trial)") + ", unconfirmed starts "
                + state.tries + ", fallback " + brief(state.previous) + ", highest build " + state.highest);
        collect();
        launch();
    }

    /**
     * A warning on the Driver Station that hot code was started. Also call it at every robot restart. It
     * says what happened, not what runs now, because a warning can't be taken back.
     */
    public synchronized void sayIfHot() {
        if (!State.BASE.equals(running)) tell(HOT + " in place of the installed app's. A normal install replaces it.");
    }

    /** True once storage failed. Nothing new starts until the app restarts. */
    synchronized boolean broken() {
        return broken != null;
    }

    /**
     * Checks a bundle and keeps it for the next idle moment. Safe to call again with the same bytes.
     * Returns the id.
     */
    public String accept(byte[] raw) throws Refused {
        return accept(raw, null);
    }

    /** The same, but only if the bundle has this id. */
    synchronized String accept(byte[] raw, String expected) throws Refused {
        Bundle b = Bundle.open(raw, keys);
        if (expected != null && !b.id.equals(expected)) throw new Refused("the file name does not match the bundle");
        if (b.id.equals(state.pending) || b.id.equals(state.current)) return b.id;
        if (broken != null) throw new Refused("restart the robot first. " + broken);
        if (!b.libs.equals(libs)) {
            throw new Refused("the libraries changed since the last full install. Do a normal install");
        }
        if (b.build <= state.highest) {
            throw new Refused("build " + b.build + " is not newer than " + state.highest + ". Deploy again");
        }
        note("checked " + brief(b.id) + ": signature, file hashes, libraries and build number " + b.build + " are fine, " + raw.length / 1024 + " KB");
        String staged = STAGING + "/" + b.id;
        String kept = BUNDLES + "/" + b.id;
        try {
            fs.write(staged, raw);
            fs.sync(staged);
            fs.rename(staged, kept);
            fs.syncDir(BUNDLES);
        } catch (IOException e) {
            quietDelete(staged);
            quietDelete(kept);
            throw new Refused("the robot could not store the bundle: " + e.getMessage());
        }
        State next = state.copy();
        next.pending = b.id;
        next.highest = b.build;
        if (!save(next)) throw new Refused("the robot could not store its state. After a restart it may run the old code or this one. " + broken);
        collect();
        note("stored " + brief(b.id));
        return b.id;
    }

    /** Starts the pending bundle if no OpMode is active. Call it often. Returns true if it switched. */
    public synchronized boolean tick() {
        if (State.NONE.equals(state.pending) || broken != null) return false;
        return host.whenIdle(new Runnable() {
            @Override
            public void run() {
                State next = state.copy();
                promote(next);
                // Written before the new code gets to run, so a crash in it counts as a try.
                if (!save(next)) return;
                launch();
                collect();
            }
        });
    }

    /** The adapter saw {@code id} stay healthy for its whole window. */
    public synchronized void confirm(String id) {
        if (State.BASE.equals(id) || !id.equals(running) || !id.equals(state.current)) return;
        if (state.good && state.tries == 0) return;
        State next = state.copy();
        next.good = true;
        next.tries = 0;
        if (save(next)) note("confirmed " + brief(id));
    }

    /** The code that is loaded now: a bundle id or "base". */
    public synchronized String running() {
        return running;
    }

    public synchronized long highest() {
        return state.highest;
    }

    public String libs() {
        return libs;
    }

    /** Which full install this is. A laptop names it with every bundle. */
    public String app() {
        return app;
    }

    /** What happened to a bundle, as a phase and an optional reason. */
    public synchronized String[] phase(String id) {
        if (id.equals(state.pending)) {
            if (broken == null) return new String[]{"waiting", "it can start when no OpMode is running"};
            return new String[]{"failed", "the robot could not write to storage, so it has not started. Restart the robot. After a restart it may run. " + broken};
        }
        if (id.equals(state.current)) {
            if (!id.equals(running)) return new String[]{"failed", "it is not the code that is running"};
            return new String[]{state.good ? "confirmed" : "trial", ""};
        }
        if (id.equals(state.failed)) return new String[]{"failed", state.failedWhy};
        return new String[]{"replaced", "a newer deploy took its place, or it and the code before it could not load"};
    }

    /** Ids worth answering for after a restart. */
    synchronized Set<String> known() {
        Set<String> out = new HashSet<String>();
        for (String id : new String[]{state.pending, state.current, state.failed}) {
            if (Bytes.isSha256(id)) out.add(id);
        }
        return out;
    }

    private static void promote(State s) {
        // Code that is still on trial never becomes the thing to fall back to.
        if (s.good) s.previous = s.current;
        s.current = s.pending;
        s.pending = State.NONE;
        s.good = false;
        s.tries = 1;
    }

    private static void fallBack(State s, String why) {
        s.failed = s.current;
        s.failedWhy = Bytes.oneLine(why);
        s.current = s.previous;
        s.previous = State.BASE;
        s.good = true;
        s.tries = State.BASE.equals(s.current) ? 0 : 1;
    }

    /** Runs state.current, stepping back until something loads. The installed app always does. */
    private void launch() {
        while (!State.BASE.equals(state.current)) {
            String why;
            try {
                Bundle b = Bundle.open(fs.read(BUNDLES + "/" + state.current, Bundle.MAX_SIZE), keys);
                if (!b.id.equals(state.current)) throw new Refused("the stored bundle is not the one we saved");
                if (!b.libs.equals(libs)) throw new Refused("it was built for other libraries");
                long start = System.nanoTime();
                host.load(b);
                running = b.id;
                note("running " + brief(b.id) + ", loaded in " + (System.nanoTime() - start) / 1000000 + " ms");
                sayIfHot();
                return;
            } catch (Throwable t) {
                // Team code can throw anything while it loads, errors included.
                why = t instanceof Refused || t instanceof IOException ? t.getMessage() : t.toString();
            }
            State next = state.copy();
            fallBack(next, why);
            tell("K Load could not start the new code, so it went back. " + next.failedWhy);
            if (!save(next)) state = next;
        }
        host.loadBase();
        running = State.BASE;
        note("running the installed app");
    }

    /** Neither of these may get in the way of starting the robot. */
    private void tell(String message) {
        try {
            host.tell(message);
        } catch (RuntimeException e) {
            // Nobody heard it.
        }
        note(message);
    }

    void note(String message) {
        try {
            host.note(message);
        } catch (RuntimeException e) {
            // Not logged.
        }
    }

    static String brief(String id) {
        return id.length() > 12 ? id.substring(0, 12) : id;
    }

    private boolean save(State next) {
        // After a half-finished write the disk may be ahead of us. Never write over it.
        if (broken != null) return false;
        try {
            fs.write(STATE_NEW, next.encode());
            fs.sync(STATE_NEW);
            fs.rename(STATE_NEW, STATE);
            fs.syncDir("");
            state = next;
            return true;
        } catch (IOException e) {
            broken = "storage: " + e.getMessage();
            tell("K Load cannot write to storage. Deploys are off until the robot restarts. " + e.getMessage());
            return false;
        }
    }

    private State readState() {
        if (!fs.exists(STATE)) {
            State s = new State();
            s.app = app;
            return s;
        }
        State s = null;
        try {
            s = State.decode(fs.read(STATE, 64 * 1024));
        } catch (IOException e) {
            // Same as damaged.
        }
        if (s != null) return s;
        // Never seen in the crash tests. Storage itself went bad, so trust only the installed app.
        tell("K Load's saved state was damaged. Running the installed app.");
        s = new State();
        s.app = app;
        try {
            for (String f : fs.list(BUNDLES)) {
                try {
                    s.highest = Math.max(s.highest, Bundle.open(fs.read(BUNDLES + "/" + f, Bundle.MAX_SIZE), keys).build);
                } catch (Refused skip) {
                    // Not ours, so it says nothing about our build numbers.
                }
            }
        } catch (IOException e) {
            broken = "storage: " + e.getMessage();
        }
        return s;
    }

    /** Deletes bundles nothing points to. Only called after the state is durable. */
    private void collect() {
        if (broken != null) return;
        try {
            for (String f : fs.list(BUNDLES)) {
                if (!f.equals(state.current) && !f.equals(state.previous) && !f.equals(state.pending)) {
                    fs.delete(BUNDLES + "/" + f);
                }
            }
        } catch (IOException e) {
            // Only costs space. The next collect tries again.
        }
    }

    private void quietDelete(String path) {
        try {
            fs.delete(path);
        } catch (IOException e) {
            // Staging is emptied at the next start.
        }
    }
}
