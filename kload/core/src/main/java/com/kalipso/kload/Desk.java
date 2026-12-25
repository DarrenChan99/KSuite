package com.kalipso.kload;

import java.io.IOException;
import java.util.HashMap;
import java.util.HashSet;
import java.util.Map;
import java.util.Set;

/**
 * The shared folder where a laptop hands over bundles and reads answers.
 *
 * <pre>
 * upload/   adb writes here. The robot never reads it, so a cut-off copy is harmless.
 * inbox/    the laptop moves finished uploads here in one step, named bundle-id.install.kload.
 * taken/    the robot moves a bundle here before it reads it. So a laptop that manages to delete
 *           its file from inbox/ knows the robot never had it.
 * answers/  the robot writes one small file per bundle, replaced whole, ending in "end".
 *           "waiting" and "unchecked" carry a beat that keeps changing, because a file that stopped
 *           changing says nothing about now. They are deleted before anything that could start the
 *           bundle, so they can't outlive the truth.
 * status    what is running, for the laptop to read before it deploys.
 * </pre>
 *
 * Anyone with adb can write here, so nothing in it is trusted until {@link Engine#accept}.
 */
public final class Desk {
    private static final String END = ".kload";
    private final Fs shared;
    private final Engine engine;
    private final Map<String, String> written = new HashMap<String, String>();
    private final Set<String> watched = new HashSet<String>();
    private final Map<String, String> noted = new HashMap<String, String>();
    private long polls = 0;
    private boolean open = false;

    public Desk(Fs shared, Engine engine) {
        this.shared = shared;
        this.engine = engine;
    }

    /** Gets the folder ready. If it fails, {@link #poll} tries again. */
    public void open() throws IOException {
        for (String d : new String[]{"upload", "inbox", "taken", "answers"}) shared.mkdirs(d);
        for (String d : new String[]{"upload", "taken", "answers"}) {
            for (String f : shared.list(d)) shared.delete(d + "/" + f);
        }
        written.clear();
        watched.addAll(engine.known());
        report();
        open = true;
    }

    /** What a laptop calls a bundle in inbox/. */
    public static String inboxName(String id, String app) {
        return id + "." + app + END;
    }

    /**
     * One look at the inbox. While an OpMode runs, K Load only says that something came in: reading
     * and checking a bundle would take time from the robot's loop.
     */
    public void poll(boolean opModeActive) throws IOException {
        if (!open) open();
        polls++;
        for (String name : shared.list("inbox")) {
            if (!name.endsWith(END)) continue;
            String[] parts = name.substring(0, name.length() - END.length()).split("\\.");
            if (parts.length != 2 || !Bytes.isSha256(parts[0])) {
                shared.delete("inbox/" + name);
                continue;
            }
            String id = parts[0];
            if (opModeActive) {
                if (engine.broken()) {
                    // It would be refused later anyway, so don't promise to start it.
                    shared.delete("inbox/" + name);
                    answer(id, "refused", "the robot could not write to storage. Restart it and deploy again");
                } else {
                    answer(id, "unchecked", "an OpMode is running. The robot checks it when that stops");
                }
                continue;
            }
            retract(id);
            try {
                shared.rename("inbox/" + name, "taken/" + id);
            } catch (IOException gone) {
                continue; // The laptop took it back, or it is there again at the next look.
            }
            try {
                // Sent before a full install. The code in that install is newer.
                if (!parts[1].equals(engine.app())) throw new Refused("the app was installed again since you sent it. Deploy again");
                engine.note("received " + Engine.brief(id));
                engine.accept(shared.read("taken/" + id, Bundle.MAX_SIZE), id);
                watched.add(id);
            } catch (Refused e) {
                answer(id, "refused", e.getMessage());
            } catch (IOException e) {
                answer(id, "refused", "the robot could not read the upload: " + e.getMessage());
            } finally {
                shared.delete("taken/" + id);
            }
        }
        if (!opModeActive) {
            for (String id : engine.known()) if (engine.phase(id)[0].equals("waiting")) retract(id);
            engine.tick();
        }
        report();
    }

    /** Brings answers and status up to date. Writes only what changed. */
    public void report() throws IOException {
        for (String id : watched) {
            String[] p = engine.phase(id);
            answer(id, p[0], p[1]);
        }
        put("status", "loader 2\nlibs " + engine.libs() + "\napp " + engine.app() + "\nhighest " + engine.highest()
                + "\nrunning " + engine.running() + "\nend\n");
    }

    private void answer(String id, String phase, String why) throws IOException {
        // Every fourth look, about once a second on a robot.
        boolean live = phase.equals("waiting") || phase.equals("unchecked");
        String text = "phase " + phase + "\nwhy " + Bytes.oneLine(why) + (live ? "\nbeat " + polls / 4 : "") + "\nend\n";
        String said = phase + (why.isEmpty() ? "" : ", " + why);
        if (put("answers/" + id, text) && !said.equals(noted.put(id, said))) {
            engine.note("told the laptop about " + Engine.brief(id) + ": " + said);
        }
    }

    /** Takes an answer away before it can stop being true. If that fails, nothing may go on. */
    private void retract(String id) throws IOException {
        shared.delete("answers/" + id);
        written.remove("answers/" + id);
    }

    private boolean put(String path, String text) throws IOException {
        if (text.equals(written.get(path))) return false;
        shared.write(path + ".new", text.getBytes(Bytes.UTF8));
        shared.rename(path + ".new", path);
        written.put(path, text);
        return true;
    }
}
