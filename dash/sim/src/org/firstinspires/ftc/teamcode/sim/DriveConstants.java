package org.firstinspires.ftc.teamcode.sim;

import org.ksuite.dash.KTune;

@KTune("Drive")
public class DriveConstants {
    public static class PID { public double kP, kD; PID(double p, double d) { kP = p; kD = d; } }
    public static PID heading = new PID(2.0, 0.1);
    public static double maxSpeed = 1.2;
    public static boolean slowNearTarget = true;
}
