package com.kalipso.kload.android;

import android.content.Context;
import android.os.Build;
import com.kalipso.kload.Bundle;
import com.kalipso.kload.Bytes;
import com.kalipso.kload.Desk;
import com.kalipso.kload.Engine;
import com.kalipso.kload.Host;
import com.kalipso.kload.HotNames;
import com.kalipso.kload.Journal;
import com.kalipso.kload.Keys;
import com.kalipso.kload.Watch;
import com.qualcomm.ftccommon.CommandList;
import com.qualcomm.ftccommon.FtcEventLoop;
import com.qualcomm.robotcore.eventloop.opmode.OpModeManager;
import com.qualcomm.robotcore.eventloop.opmode.OpModeManagerImpl;
import com.qualcomm.robotcore.hardware.configuration.annotations.DeviceProperties;
import com.qualcomm.robotcore.robocol.Command;
import com.qualcomm.robotcore.util.RobotLog;
import dalvik.system.DexFile;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.IOException;
import java.io.InputStream;
import java.io.RandomAccessFile;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.ThreadFactory;
import java.util.concurrent.TimeUnit;
import org.firstinspires.ftc.ftccommon.external.OnCreateEventLoop;
import org.firstinspires.ftc.robotcore.internal.collections.SimpleGson;
import org.firstinspires.ftc.robotcore.internal.network.NetworkConnectionHandler;
import org.firstinspires.ftc.robotcore.internal.opmode.InstanceOpModeManager;
import org.firstinspires.ftc.robotcore.internal.opmode.InstanceOpModeRegistrar;
import org.firstinspires.ftc.robotcore.internal.opmode.OpModeMetaAndClass;
import org.firstinspires.ftc.robotcore.internal.opmode.RegisteredOpModes;
import org.firstinspires.ftc.robotcore.internal.system.AppUtil;

/**
 * The robot side. The SDK finds {@link #attach} by its annotation, so adding the library is the
 * whole install. All decisions are in {@link Engine}. This class only connects it to the SDK.
 */
public final class KLoad implements Host {
    private static final String TAG = "KLoad";
    private static final String VERSION = "0.1.0";
    /** How long new code must keep the app alive before it counts as good. */
    private static final long HEALTHY_MS = 10_000;
    private static final long POLL_MS = 250;

    /** Told after each switch, for tools that read team classes, such as a dashboard. */
    public interface Listener {
        /** The team's classes now in use. Empty means the installed app's own. */
        void switched(List<Class<?>> classes) throws Exception;
    }

    private static final List<Listener> LISTENERS = new CopyOnWriteArrayList<Listener>();
    private static KLoad instance;
    private static final Journal JOURNAL = new Journal(new File(AppUtil.FIRST_FOLDER, "kload"));

    private final Context context;
    private final HotNames names;
    private final OpModeList opModes;
    private final File runFolder;
    private final Engine engine;
    private final Watch watch;
    private volatile OpModeManagerImpl manager;
    /** True once the SDK has built its OpMode list and ours is in it. */
    private volatile boolean listed = false;
    private String lastProblem = "";

    public static void addListener(Listener l) {
        LISTENERS.add(l);
    }

    @OnCreateEventLoop
    public static synchronized void attach(Context context, FtcEventLoop eventLoop) {
        try {
            if (instance == null) {
                JOURNAL.note("K Load " + VERSION + " starts on " + Build.MODEL + ", Android " + Build.VERSION.RELEASE + " (API " + Build.VERSION.SDK_INT
                        + "), free space: app " + context.getFilesDir().getUsableSpace() / 1000000 + " MB, shared "
                        + AppUtil.FIRST_FOLDER.getUsableSpace() / 1000000 + " MB");
                instance = new KLoad(context);
            } else {
                instance.engine.sayIfHot(); // A robot restart clears the warnings.
            }
            instance.manager = eventLoop.getOpModeManager();
        } catch (Throwable t) {
            // Without K Load the robot simply runs the installed app.
            JOURNAL.note("K Load is off: " + t);
            RobotLog.ee(TAG, t, "K Load is off");
            RobotLog.addGlobalWarningMessage("K Load is off: " + t.getMessage());
        }
    }

    private KLoad(Context context) throws Exception {
        this.context = context.getApplicationContext();
        String apk = this.context.getPackageCodePath();
        // Written by kload.gradle: the fingerprint, then the hot package.
        String[] built = asset("kload.libs").trim().split("\\s+");
        if (built.length != 2) throw new IOException("kload.libs is damaged");
        names = new HotNames(built[1]);
        keepDrivers(apk);
        RegisteredOpModes sdk = RegisteredOpModes.getInstance();
        opModes = new OpModeList(sdk, names);
        runFolder = new File(this.context.getCodeCacheDir(), "kload");
        engine = new Engine(new AndroidFs(new File(this.context.getFilesDir(), "kload")),
                Keys.parse(asset("kload.keys")), appIdentity(this.context, apk), built[0], this, new Engine.Limits());
        addListener(new DashboardLink(this.context.getClassLoader()));
        watch = new Watch(engine, new Desk(new AndroidFs(new File(AppUtil.FIRST_FOLDER, "kload")), engine), HEALTHY_MS);

        final ScheduledExecutorService worker = Executors.newSingleThreadScheduledExecutor(new ThreadFactory() {
            @Override
            public Thread newThread(Runnable r) {
                Thread t = new Thread(r, "K Load");
                t.setDaemon(true);
                t.setPriority(Thread.MIN_PRIORITY);
                return t;
            }
        });
        // The SDK rebuilds its list at every robot restart and calls this while it still holds the
        // list's lock. So the worker puts our OpModes back as soon as the SDK is finished.
        sdk.addInstanceOpModeRegistrar(new InstanceOpModeRegistrar() {
            @Override
            public void register(InstanceOpModeManager ignored) {
                worker.execute(new Runnable() {
                    @Override
                    public void run() {
                        restoreList();
                    }
                });
            }
        });
        // Nothing after this may throw, because a start was counted and must be able to be confirmed.
        engine.boot();
        worker.scheduleWithFixedDelay(new Runnable() {
            @Override
            public void run() {
                look();
            }
        }, POLL_MS, POLL_MS, TimeUnit.MILLISECONDS);
    }

    private void restoreList() {
        try {
            opModes.apply();
            listed = true;
            sendList();
        } catch (Throwable t) {
            problem(t);
        }
    }

    /** Runs four times a second on the K Load thread. An exception here must not stop the next one. */
    private void look() {
        try {
            if (!listed) return;
            String trouble = watch.step(!idle(), System.nanoTime() / 1_000_000);
            if (trouble != null) problem(new IOException(trouble));
        } catch (Throwable t) {
            problem(t);
        }
    }

    private void problem(Throwable t) {
        // Four times a second would flood the log.
        String s = String.valueOf(t);
        if (s.equals(lastProblem)) return;
        lastProblem = s;
        JOURNAL.note("problem: " + t);
        RobotLog.ee(TAG, t, "K Load had a problem");
    }

    private boolean idle() {
        OpModeManagerImpl m = manager;
        return m == null || OpModeManager.DEFAULT_OP_MODE_NAME.equals(m.getActiveOpModeName());
    }

    // ---- Host ----

    @Override
    public void load(Bundle bundle) throws Exception {
        byte[] code = bundle.files().get("code.jar");
        if (code == null) throw new IOException("the bundle has no code.jar");
        if (!runFolder.isDirectory() && !runFolder.mkdirs()) throw new IOException("cannot make " + runFolder);
        AndroidFs run = new AndroidFs(runFolder);
        for (String old : run.list("")) run.delete(old);
        String file = bundle.id + ".jar";
        run.write(file, code);
        File jar = new File(runFolder, file);
        if (!jar.setReadOnly()) throw new IOException("cannot protect " + jar);

        HotLoader loader = new HotLoader(jar.getPath(), runFolder.getPath(), context.getClassLoader(), names);
        List<Class<?>> classes = new ArrayList<Class<?>>();
        for (String name : classNames(jar.getPath())) {
            // Finds missing classes now, not in the middle of a match. Runs no team code.
            if (names.isHot(name)) classes.add(Class.forName(name, false, loader));
        }
        List<OpModeMetaAndClass> found = OpModeList.find(classes);
        opModes.use(found);
        switched(classes);
        note("build " + bundle.build + " has " + classes.size() + " classes and " + found.size() + " OpModes");
    }

    @Override
    public void loadBase() {
        opModes.use(null);
        switched(Collections.<Class<?>>emptyList());
    }

    private void switched(List<Class<?>> classes) {
        if (listed) sendList();
        for (Listener l : LISTENERS) {
            try {
                l.switched(classes);
            } catch (Throwable t) {
                JOURNAL.note("a listener failed: " + t);
                RobotLog.ee(TAG, t, "a listener failed");
            }
        }
    }

    @Override
    public boolean whenIdle(final Runnable action) {
        final boolean[] ran = {false};
        // The SDK needs this same lock to look up an OpMode, so none can start until we are done.
        RegisteredOpModes.getInstance().lockOpModesWhile(new Runnable() {
            @Override
            public void run() {
                if (!idle()) return;
                action.run();
                ran[0] = true;
            }
        });
        return ran[0];
    }

    @Override
    public void tell(String message) {
        RobotLog.ww(TAG, message);
        // The SDK would show the same words again after every swap and robot restart.
        if (!RobotLog.getGlobalWarningMessage().message.contains(message)) RobotLog.addGlobalWarningMessage(message);
    }

    @Override
    public void note(String message) {
        JOURNAL.note(message);
        RobotLog.ii(TAG, "%s", message);
    }

    // ---- Small helpers ----

    /** Sends the Driver Station the new list. Without a network the SDK sends it when one connects. */
    private void sendList() {
        try {
            String json = SimpleGson.getInstance().toJson(RegisteredOpModes.getInstance().getOpModes());
            NetworkConnectionHandler.getInstance().sendCommand(new Command(CommandList.CMD_NOTIFY_OP_MODE_LIST, json));
        } catch (RuntimeException e) {
            problem(e);
        }
    }

    /** Hardware drivers inside TeamCode stay as installed. See {@link HotNames#keep}. */
    private void keepDrivers(String apk) throws IOException {
        ClassLoader app = context.getClassLoader();
        for (String name : classNames(apk)) {
            if (!names.isHot(name)) continue;
            try {
                if (Class.forName(name, false, app).isAnnotationPresent(DeviceProperties.class)) names.keep(name);
            } catch (Throwable t) {
                // A class that can't load is not a driver.
            }
        }
    }

    @SuppressWarnings("deprecation") // Still the only way to list classes, and what the SDK does too.
    private static List<String> classNames(String path) throws IOException {
        DexFile dex = new DexFile(path);
        try {
            return Collections.list(dex.entries());
        } finally {
            dex.close();
        }
    }

    /**
     * Which install this is. Hashes the end of the APK, which holds a checksum of every file in it
     * (hashing all of it would slow every start), and the time Android installed it, so that
     * installing the same file again counts too.
     */
    private static String appIdentity(Context context, String apk) throws Exception {
        long installed = context.getPackageManager().getPackageInfo(context.getPackageName(), 0).lastUpdateTime;
        RandomAccessFile f = new RandomAccessFile(apk, "r");
        try {
            byte[] tail = new byte[(int) Math.min(f.length(), 4 * 1024 * 1024)];
            f.seek(f.length() - tail.length);
            f.readFully(tail);
            return Bytes.sha256((installed + " " + Bytes.sha256(tail)).getBytes(Bytes.UTF8));
        } finally {
            f.close();
        }
    }

    private String asset(String name) throws IOException {
        InputStream in;
        try {
            in = context.getAssets().open(name);
        } catch (IOException e) {
            throw new IOException("the app has no " + name + ". See the K Load README");
        }
        try {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] b = new byte[4096];
            for (int n; (n = in.read(b)) > 0; ) out.write(b, 0, n);
            return new String(out.toByteArray(), Bytes.UTF8);
        } finally {
            in.close();
        }
    }
}
