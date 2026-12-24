package com.kalipso.kload.cli;

import com.kalipso.kload.Bundle;
import com.kalipso.kload.Bytes;
import com.kalipso.kload.Desk;
import com.kalipso.kload.Engine;
import com.kalipso.kload.Host;
import com.kalipso.kload.Journal;
import com.kalipso.kload.Keys;
import com.kalipso.kload.Watch;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;

/**
 * The real engine and desk, on a real folder, in a thread that polls like the Android adapter.
 * Only the class loading is pretend. Also runs alone: FakeRobot folder keys-file libs-file.
 */
public final class FakeRobot implements Host, AutoCloseable {
    static final String APP = Bytes.sha256(new byte[1]);
    final Path shared;
    final Path root;
    private final Keys keys;
    private final String libs;
    volatile boolean opMode = false;
    volatile boolean codeThrows = false;
    volatile String loaded = "nothing";
    private Engine engine;
    private Journal journal;
    private Thread thread;
    private volatile boolean stop;

    FakeRobot(Path root, Keys keys, String libs) {
        this.root = root;
        this.shared = root.resolve("shared");
        this.keys = keys;
        this.libs = libs;
    }

    FakeRobot start() throws Exception {
        stop = false;
        journal = new Journal(shared.toFile());
        engine = new Engine(new DiskFs(root.resolve("private")), keys, APP, libs, this, new Engine.Limits());
        engine.boot();
        final Watch watch = new Watch(engine, new Desk(new DiskFs(shared), engine), 200);
        String trouble = watch.step(opMode, System.nanoTime() / 1_000_000);
        if (trouble != null) throw new IOException(trouble);
        thread = new Thread(() -> {
            try {
                while (!stop) {
                    watch.step(opMode, System.nanoTime() / 1_000_000);
                    Thread.sleep(20);
                }
            } catch (InterruptedException e) {
                // Switched off.
            }
        });
        thread.setDaemon(true);
        thread.start();
        return this;
    }

    @Override
    public void close() throws Exception {
        stop = true;
        thread.join();
    }

    @Override
    public void load(Bundle bundle) {
        if (codeThrows) throw new NoClassDefFoundError("TeamCode is broken (test)");
        loaded = bundle.id;
    }

    @Override
    public void loadBase() {
        loaded = "base";
    }

    @Override
    public boolean whenIdle(Runnable action) {
        if (opMode) return false;
        action.run();
        return true;
    }

    @Override
    public void tell(String message) {
        System.out.println("  robot says: " + message);
    }

    @Override
    public void note(String message) {
        journal.note(message);
    }

    public static void main(String[] a) throws Exception {
        Keys keys = Keys.parse(new String(Files.readAllBytes(Path.of(a[1])), "UTF-8"));
        FakeRobot r = new FakeRobot(Path.of(a[0]), keys, new String(Files.readAllBytes(Path.of(a[2])), "UTF-8").trim()).start();
        System.out.println("fake robot ready");
        r.thread.join();
    }
}
