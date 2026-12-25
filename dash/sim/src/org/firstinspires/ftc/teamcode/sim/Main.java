package org.firstinspires.ftc.teamcode.sim;

import java.io.*;
import java.util.*;
import org.ksuite.dash.*;

/** A pretend robot running the real K Dash server. */
public class Main {
    private static volatile SimOp op;
    private static volatile String name = "", phase = "stopped";
    private static volatile long began;

    public static void main(String[] a) throws Exception {
        final File web = new File(a.length > 0 ? a[0] : "ui/dist");
        int port = a.length > 1 ? Integer.parseInt(a[1]) : KDash.PORT;
        KDash.constants(FlywheelConstants.class, DriveConstants.class);
        System.setProperty("java.awt.headless", "true");
        FakeLimelight limelight = new FakeLimelight();
        KDash.limelight("127.0.0.1", limelight.apiPort(), limelight.videoPort());
        KDash.start(new KDash.Robot() {
            public List<Map<String, Object>> opModes() {
                List<Map<String, Object>> l = new ArrayList<>();
                for (String n : new String[] {"Flywheel Tuner", "Drive Square"}) { Map<String, Object> m = new LinkedHashMap<>(); m.put("name", n); m.put("kind", "TeleOp"); l.add(m); }
                return l;
            }
            public void init(String n) { op = n.equals("Flywheel Tuner") ? new FlywheelOp() : new DriveOp(); set(n, "init"); }
            public void start() { if (phase.equals("init")) { began = System.nanoTime(); set(name, "running"); } }
            public void stop() { set(name, "stopped"); op = null; }
        }, a.length > 2 ? a[2] : "Simulated robot", port, p -> { File f = new File(web, p); return f.isFile() ? new FileInputStream(f) : null; });
        Scan s = new Scan();
        s.dir(new File(Main.class.getProtectionDomain().getCodeSource().getLocation().toURI()));
        KDash.uses(s.result());
        System.out.println("K Dash simulator: http://localhost:" + KDash.port() + "/k");
        // The pretend webcam. It draws only while a page has the Camera panel open.
        Thread camera = new Thread(() -> {
            try { while (true) { if (KDash.cameraWanted()) KDash.camera(FakeLimelight.picture(1200, 15, 0, false)); Thread.sleep(66); } }
            catch (IOException | InterruptedException e) { System.out.println("The pretend camera stopped: " + e); }
        });
        camera.setDaemon(true);
        camera.start();
        double volts = 12.9;
        for (long last = System.nanoTime(); ; ) {
            Thread.sleep(18);
            long now = System.nanoTime();
            double dt = Math.min(0.1, (now - last) / 1e9);
            last = now;
            SimOp o = op;
            double load = 0;
            if (o != null && phase.equals("running")) { o.loop((now - began) / 1e9, dt, volts); load = o.load(); KDash.put("robot/loopMs", dt * 1000); }
            volts += (12.9 - 1.1 * load - volts) * Math.min(1, dt / 0.3);
            KDash.battery(volts);
            KDash.update();
        }
    }

    private static void set(String n, String p) { name = n; phase = p; KDash.state(n, p); KDash.log("I", "OpMode", n + " " + p); }
}
