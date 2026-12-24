package org.firstinspires.ftc.teamcode.sim;

import org.ksuite.dash.KDash;

/** Drives a square between four points. Invented physics. */
@TeleOp(name = "Drive Square")
public class DriveOp implements SimOp {
    private static final double[][] P = {{1.2, 1.2}, {-1.2, 1.2}, {-1.2, -1.2}, {1.2, -1.2}};
    private double x = 1.2, y = -1.2, h, w, v;
    private int at;

    public void loop(double t, double dt, double volts) {
        double dx = P[at][0] - x, dy = P[at][1] - y, d = Math.hypot(dx, dy);
        double e = Math.atan2(Math.sin(Math.atan2(dy, dx) - h), Math.cos(Math.atan2(dy, dx) - h));
        w += ((DriveConstants.heading.kP * e - DriveConstants.heading.kD * w) - w) * Math.min(1, dt / 0.15);
        double want = DriveConstants.maxSpeed * Math.max(0, Math.cos(e)) * (DriveConstants.slowNearTarget ? Math.min(1, d / 0.4 + 0.1) : 1);
        v += (want - v) * Math.min(1, dt / 0.2);
        h += w * dt; x += v * Math.cos(h) * dt; y += v * Math.sin(h) * dt;
        if (d < 0.08) { at = (at + 1) % 4; KDash.log("I", "Drive", "reached corner " + at); }
        KDash.pose(x, y, h);
        KDash.put("drive/headingError", Math.toDegrees(e));
        KDash.put("drive/speed", v);
    }

    public double load() { return Math.abs(v) / 2; }
}
