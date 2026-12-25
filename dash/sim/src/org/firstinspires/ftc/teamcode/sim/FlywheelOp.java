package org.firstinspires.ftc.teamcode.sim;

import java.util.*;
import org.ksuite.dash.KDash;

/**
 * One simulated wheel. Its physics use kS, kV and kA that Kalipso measured on December 23, 2026 (one wheel, one run).
 * The ball dip is invented, because the real one hasn't been measured.
 */
@TeleOp(name = "Flywheel Tuner")
public class FlywheelOp implements SimOp {
    private static final double S = 0.17607, V = 0.01246, A = 0.02177;
    private final Random noise = new Random(1);
    private double speed, power;
    private int shot;
    private double said = -1;

    public void loop(double t, double dt, double volts) {
        double target = FlywheelConstants.target;
        double seen = speed + noise.nextGaussian() * 0.08;
        power = FlywheelConstants.kS + FlywheelConstants.kV * target + FlywheelConstants.kP * (target - seen);
        power = Math.max(0, Math.min(1, power));
        speed = Math.max(0, speed + (power * volts / 12 - (speed > 0.01 ? S : Math.min(S, power)) - V * speed) / A * dt);
        if ((int) (t / 6) > shot) { shot = (int) (t / 6); speed *= 0.86; KDash.log("I", "Shooter", "ball " + shot + " at " + Math.round(seen * 10) / 10.0 + " RPS"); }
        KDash.put("flywheel/target", target);
        KDash.put("flywheel/speed", seen);
        KDash.put("flywheel/error", target - seen);
        KDash.put("flywheel/power", power);
        // What a team's ordinary telemetry would send, at the SDK's pace.
        if (t - said >= 0.25) { said = t; KDash.telemetry(Arrays.asList(Math.abs(target - seen) < 1 ? "Ready to shoot" : "Spinning up", String.format(Locale.US, "Speed : %.1f", seen), String.format(Locale.US, "Target : %.1f", target), "Balls shot : " + shot), " : ", " | "); }
    }

    public double load() { return power; }
}
