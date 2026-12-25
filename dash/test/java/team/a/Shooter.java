package team.a;

/** Uses FTC Dashboard's annotation, with every kind of field that one can tune. */
@com.acmerobotics.dashboard.config.Config
public class Shooter {
    public static class Gains { public double kP; public Gains(double p) { kP = p; } }
    public static double kP = 1;
    public static final double FIXED = 2;
    public static int count = 3;
    public static Double boxed = 4.0;
    public static double[] steps = {5, 6};
    public static Gains[] slots = {new Gains(7)};
    public static Gains gains = new Gains(8);
    public static double read() { return kP; }
}
