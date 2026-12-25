package org.ksuite.dash;

import com.qualcomm.robotcore.eventloop.opmode.LinearOpMode;
import com.qualcomm.robotcore.eventloop.opmode.OpMode;
import com.qualcomm.robotcore.hardware.Gamepad;
import com.qualcomm.robotcore.hardware.HardwareMap;
import com.qualcomm.robotcore.robocol.TelemetryMessage;
import java.lang.reflect.*;
import java.util.*;
import org.firstinspires.ftc.robotcontroller.external.samples.BasicOpMode_Linear;
import org.firstinspires.ftc.robotcontroller.external.samples.ConceptTelemetry;
import org.firstinspires.ftc.robotcore.external.Telemetry;
import org.firstinspires.ftc.robotcore.internal.opmode.OpModeServices;
import org.ksuite.dash.ftc.TelemetryTap;

/**
 * A pretend robot that runs FIRST's own samples, unchanged, with the SDK's real telemetry code on this computer.
 * Only the motors, the gamepad and the Driver Station are pretend.
 */
public final class SdkRobot {
    static void check(boolean ok, String what) { if (!ok) { System.out.println("FAILED  " + what); System.exit(1); } System.out.println("ok  " + what); }
    static void set(Object op, String field, Object v) throws Exception { Field f = OpMode.class.getSuperclass().getDeclaredField(field); f.setAccessible(true); f.set(op, v); }

    /** What the Driver Station was sent. */
    static final List<List<String>> station = Collections.synchronizedList(new ArrayList<List<String>>());

    static void ready(LinearOpMode op) throws Exception {
        set(op, "internalOpModeServices", new OpModeServices() {
            public void refreshUserTelemetry(TelemetryMessage m, double seconds) { station.add(new ArrayList<>(new TreeMap<>(m.getDataStrings()).values())); }
            public void requestOpModeStop(OpMode o) { }
        });
        op.gamepad1 = new Gamepad(); op.gamepad2 = new Gamepad();
        op.hardwareMap = new HardwareMap(null, null) {
            // The SDK's own lookup needs libraries a laptop doesn't have. Every name is a motor that does nothing.
            @Override public <T> T get(Class<? extends T> kind, String name) { return kind.cast(Proxy.newProxyInstance(kind.getClassLoader(), new Class<?>[] {kind}, (p, m, a) -> null)); }
        };
    }

    /** Init, start and stop, the way the SDK does them. */
    static void run(String name, LinearOpMode op, long initMs, long runMs) throws Exception {
        KDash.state(name, "init");
        final Throwable[] died = {null};
        // The SDK only sends every 250 ms, counted from when the OpMode is made. Loading hardware takes a real robot longer than that.
        Thread.sleep(300);
        Thread t = new Thread(() -> { try { op.runOpMode(); } catch (Throwable e) { died[0] = e; } });
        t.start();
        Thread.sleep(initMs);
        KDash.state(name, "running");
        set(op, "isStarted", true);
        // What pressing Start does: wakes waitForStart().
        Method wake = LinearOpMode.class.getDeclaredMethod("internalOnStart"); wake.setAccessible(true); wake.invoke(op);
        Thread.sleep(runMs);
        set(op, "stopRequested", true); t.interrupt(); t.join();
        KDash.state(name, "stopped");
        if (died[0] != null && !(died[0] instanceof InterruptedException)) throw new AssertionError(died[0]);
    }

    private static Map<String, List<Double>> signals(Page p) {
        List<Object> names = new ArrayList<>(); Map<String, List<Double>> v = new LinkedHashMap<>();
        synchronized (p.got) { for (Map<?, ?> m : p.got) {
            if (m.get("k").equals("hello")) names.addAll((List<?>) m.get("names"));
            if (m.get("k").equals("name")) names.add(m.get("name"));
            if (m.get("k").equals("hello") || m.get("k").equals("s")) for (Object f : (List<?>) m.get("f")) {
                List<?> l = (List<?>) f;
                for (int i = 1; i < l.size(); i += 2) v.computeIfAbsent((String) names.get(((Number) l.get(i)).intValue()), k -> new ArrayList<>()).add(((Number) l.get(i + 1)).doubleValue());
            }
        } }
        return v;
    }

    /** Fixed text and numbers, to compare what the Driver Station gets with and without K Dash. log().add() sends a message too. */
    static final class Fixed extends LinearOpMode {
        @Override public void runOpMode() {
            telemetry.setMsTransmissionInterval(0);
            for (int i = 0; i < 3; i++) {
                telemetry.addData("Status", "Ready");
                telemetry.addData("ticks", i);
                telemetry.addLine("arm | ").addData("angle", "%.1f deg", 12.5).addData("homed", true);
                telemetry.log().add("hello");
                telemetry.update();
            }
        }
    }

    private static List<List<String>> fixed(boolean tapped) throws Exception {
        station.clear();
        LinearOpMode op = new Fixed();
        ready(op);
        if (tapped) TelemetryTap.attach(op);
        Telemetry before = op.telemetry;
        op.runOpMode();
        check(op.telemetry == before, "the OpMode's telemetry object is the SDK's own" + (tapped ? ", also with K Dash" : ""));
        return new ArrayList<>(station);
    }

    public static void main(String[] a) throws Exception {
        KDash.start(LoopTest.ROBOT, "SDK samples", 0, null);
        Page p = new Page(true); p.want("hello");

        List<List<String>> without = fixed(false);
        KDash.state("Fixed", "init");
        List<List<String>> with = fixed(true);
        check(without.size() == 6 && without.equals(with), "the Driver Station gets the same lines with K Dash and without");
        Thread.sleep(300);
        Map<String, List<Double>> s = signals(p);
        check(s.get("telemetry/ticks").equals(Arrays.asList(0.0, 0.0, 1.0, 1.0, 2.0)) && s.get("telemetry/arm angle").get(0) == 12.5 && s.get("telemetry/arm homed").get(0) == 1, "addData and addLine numbers become signals: " + s.keySet());
        // A unit is a word too, so "12.5 deg" is logged the first time.
        check(lines(p).equals(Arrays.asList("hello", "Status : Ready", "arm angle : 12.5 deg")), "words go to the log once each, not once a loop: " + lines(p));

        LinearOpMode basic = new BasicOpMode_Linear();
        ready(basic); TelemetryTap.attach(basic); TelemetryTap.attach(basic);
        basic.gamepad1.left_stick_y = -0.5f; basic.gamepad1.right_stick_x = 0.25f;
        run("Basic: Linear OpMode", basic, 500, 1200);
        Thread.sleep(300);
        s = signals(p);
        List<Double> left = s.get("telemetry/Motors 1"), time = s.get("telemetry/Status");
        check(left != null && left.get(0) == 0.75 && s.get("telemetry/Motors 2").get(0) == 0.25, "BasicOpMode_Linear: both motor powers are signals");
        check(time.size() >= 3 && time.size() <= 7 && time.get(time.size() - 1) > time.get(0), "its run time too, at the Driver Station's pace: " + time.size() + " samples in 1.2 s");
        check(lines(p).contains("Status : Initialized") && count(p, "Status : Run Time:") == 1, "its text is logged when the words change");

        ConceptTelemetry concept = new ConceptTelemetry();
        ready(concept); TelemetryTap.attach(concept);
        run("Concept: Telemetry", concept, 600, 2000);
        Thread.sleep(300);
        s = signals(p);
        check(s.containsKey("telemetry/time") && s.containsKey("telemetry/loop count") && s.containsKey("telemetry/ms/loop") && s.containsKey("telemetry/left joystick x") && !s.containsKey("telemetry/voltage"), "ConceptTelemetry: its numbers are signals, and 'Infinity volts' is left as text");
        check(count(p, "Mary had a little lamb,") == 1 && count(p, "His fleece was white as snow,") == 1, "each line of its telemetry log is logged once");

        KDash.showTelemetry(false);
        int before = signals(p).get("telemetry/ticks").size();
        KDash.state("Fixed", "init"); fixed(true); Thread.sleep(300);
        check(signals(p).get("telemetry/ticks").size() == before, "KDash.showTelemetry(false) turns it off");
        System.exit(0);
    }

    private static List<String> lines(Page p) { List<String> l = new ArrayList<>(); for (Map<?, ?> m : p.lines("Telemetry")) l.add(String.valueOf(m.get("text"))); return l; }
    private static int count(Page p, String start) { int n = 0; for (String l : lines(p)) if (l.startsWith(start)) n++; return n; }
}
