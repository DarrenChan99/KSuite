package org.ksuite.dash.ftc;

import android.content.Context;
import android.util.Log;
import com.qualcomm.ftccommon.FtcEventLoop;
import com.qualcomm.robotcore.eventloop.opmode.*;
import com.qualcomm.robotcore.hardware.VoltageSensor;
import com.qualcomm.robotcore.util.WebHandlerManager;
import fi.iki.elonen.NanoHTTPD;
import java.io.*;
import java.util.*;
import org.firstinspires.ftc.ftccommon.external.OnCreateEventLoop;
import org.firstinspires.ftc.ftccommon.external.WebHandlerRegistrar;
import org.firstinspires.ftc.robotcore.internal.opmode.*;
import org.firstinspires.ftc.robotcore.internal.system.AppUtil;
import org.ksuite.dash.KDash;
import org.ksuite.dash.LogReader;
import org.ksuite.dash.Scan;

/** Starts K Dash when the Robot Controller app starts. Nothing in an OpMode has to change. */
public final class KDashRobot implements OpModeManagerNotifier.Notifications, KDash.Robot {
    private static final String TAG = "KDash";
    static final File OFF = new File(AppUtil.FIRST_FOLDER, "kdash.off");
    private static KDashRobot current;
    private final OpModeManagerImpl manager;
    private String name = "";
    private static final List<String> tunable = new ArrayList<>();
    private static ClassLoader from;

    private KDashRobot(OpModeManagerImpl manager) { this.manager = manager; }

    /** http://192.168.43.1:8080/k sends you to the dashboard's own port. The same trick FTC Dashboard uses for /dash. */
    @WebHandlerRegistrar
    public static void web(Context context, WebHandlerManager web) {
        web.register("/k", session -> NanoHTTPD.newFixedLengthResponse(NanoHTTPD.Response.Status.OK, "text/html",
            OFF.exists() ? "K Dash is off. Run the OpMode called K Dash on/off." : "<script>location.replace('http://' + location.hostname + ':" + KDash.PORT + "/')</script>"));
    }

    @OnCreateEventLoop
    public static void attach(Context context, FtcEventLoop loop) {
        try {
            if (current != null) current.manager.unregisterListener(current);
            current = new KDashRobot(loop.getOpModeManager());
            current.manager.registerListener(current);
            current.open(context);
        } catch (Throwable e) { Log.e(TAG, "K Dash did not start", e); }
    }

    static void toggle(Context context) throws IOException {
        if (OFF.exists()) { if (!OFF.delete()) throw new IOException("could not delete " + OFF); current.open(context); }
        // Off comes first. If the file can't be written it is still off until the app restarts.
        else { off(); if (!OFF.createNewFile()) throw new IOException("could not write " + OFF); }
    }

    private static void off() { LogReader.stop(); KDash.setEnabled(false); }

    private void open(Context context) {
        try {
            // Recording needs these too, and works while K Dash is off.
            KDash.recordFolder(new File(AppUtil.FIRST_FOLDER, "kdash/runs"));
            try (InputStream in = context.getAssets().open("kdash/scan.txt")) { readScan(in); }
            catch (FileNotFoundException e) { Log.w(TAG, "No kdash/scan.txt in the app. Is kdash.gradle applied? Constants won't show."); }
            if (OFF.exists()) { off(); return; }
            KDash.setEnabled(true);
            // A Limelight 3A on the hub's USB port. Nothing is asked of it until a page opens its panel.
            KDash.limelight("172.29.0.1");
            KDash.start(this, "Control Hub", KDash.PORT, path -> { try { return context.getAssets().open("kdash/" + path); } catch (FileNotFoundException e) { return null; } });
            // Everything the app logs, including Log.d and RobotLog from team code. "-T 1" starts from now.
            LogReader.start("logcat", "-v", "tag", "-T", "1");
        } catch (Throwable e) {
            // A dashboard must never stop a robot from starting.
            LogReader.stop();
            Log.e(TAG, "K Dash did not start", e);
        }
    }

    /** Written on the laptop by dash/kdash.gradle. */
    private static void readScan(InputStream in) throws IOException {
        tunable.clear();
        Map<String, List<String>> uses = Scan.parse(new InputStreamReader(in, "UTF-8"), tunable);
        load(KDashRobot.class.getClassLoader());
        KDash.uses(uses);
    }

    /** A hot reload makes a second copy of every class. Tune the copy the OpMode is running, not the old one. */
    private static void load(ClassLoader loader) {
        from = loader;
        KDash.clearConstants();
        for (String c : tunable) try { KDash.constants(Class.forName(c, true, loader)); } catch (Throwable e) { Log.w(TAG, "Could not read " + c, e); }
        KDash.refresh();
    }

    public List<Map<String, Object>> opModes() {
        List<Map<String, Object>> l = new ArrayList<>();
        for (OpModeMeta m : RegisteredOpModes.getInstance().getOpModes()) if (m.flavor != OpModeMeta.Flavor.SYSTEM) {
            Map<String, Object> o = new LinkedHashMap<>();
            o.put("name", m.name);
            o.put("kind", m.flavor == OpModeMeta.Flavor.AUTONOMOUS ? "Auto" : "TeleOp");
            l.add(o);
        }
        return l;
    }

    public void init(String n) { manager.initOpMode(n); }
    public void start() { manager.startActiveOpMode(); }
    public void stop() { manager.stopActiveOpMode(); }

    /** These run inside the SDK's own loop, where an exception would stop the robot. */
    @Override public void onOpModePreInit(OpMode op) {
        try {
            name = manager.getActiveOpModeName();
            if (!isIdle()) { if (op.getClass().getClassLoader() != from) load(op.getClass().getClassLoader()); volts(op); TelemetryTap.attach(op); }
            KDash.state(isIdle() ? "" : name, isIdle() ? "stopped" : "init");
        } catch (Throwable e) { Log.w(TAG, "before init", e); }
    }
    @Override public void onOpModePreStart(OpMode op) { try { if (!isIdle()) KDash.state(name, "running"); } catch (Throwable e) { Log.w(TAG, "before start", e); } }
    @Override public void onOpModePostStop(OpMode op) { try { KDashCamera.show(null); KDash.state(isIdle() ? "" : name, "stopped"); } catch (Throwable e) { Log.w(TAG, "after stop", e); } }
    private boolean isIdle() { return OpModeManager.DEFAULT_OP_MODE_NAME.equals(name); }

    /** Read once at init. Reading it every loop costs a hub command, so that choice stays with the team. */
    private static void volts(OpMode op) {
        try { for (VoltageSensor s : op.hardwareMap.voltageSensor) { double v = s.getVoltage(); if (v > 0) { KDash.battery(v); return; } } } catch (RuntimeException e) { Log.w(TAG, "no battery reading", e); }
    }
}
