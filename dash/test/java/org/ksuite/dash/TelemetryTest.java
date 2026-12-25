package org.ksuite.dash;

import java.util.*;

/** How the lines a Driver Station shows are read. SdkRobot checks the same with the real SDK, when its jars are there. */
public final class TelemetryTest {
    static void check(boolean ok, String what) { if (!ok) { System.out.println("FAILED  " + what); System.exit(1); } System.out.println("ok  " + what); }
    static final Telemetry T = new Telemetry();
    static Map<String, Double> values;
    static List<String> text;
    static void read(String... lines) { values = new LinkedHashMap<>(); text = new ArrayList<>(); T.read(Arrays.asList(lines), " : ", " | ", values, text); }

    public static void main(String[] a) {
        read("Status : Run Time: 1.5 seconds", "Motors : left (0.50), right (-0.25)", "motor2 : ok v1.2.3", "armed : false", "x : 1", "x : 2", "Heading = 90");
        check(values.toString().equals("{telemetry/Status=1.5, telemetry/Motors 1=0.5, telemetry/Motors 2=-0.25, telemetry/armed=0.0, telemetry/x=1.0, telemetry/x (2)=2.0}"), "numbers in values, digits inside words left alone: " + values);
        check(text.equals(Arrays.asList("Status : Run Time: 1.5 seconds", "Motors : left (0.50), right (-0.25)", "motor2 : ok v1.2.3", "Heading = 90")), "words are logged: " + text);
        read("Status : Run Time: 9.9 seconds", "motor2 : ok v1.2.3", "Heading = 91");
        check(text.equals(Arrays.asList("Heading = 91")), "a number moving is not news, a line without a caption changing is: " + text);
        read("Status : Stopped", "pose | x : 3 | note : a | b");
        check(text.equals(Arrays.asList("Status : Stopped", "pose note : a | b")) && values.get("telemetry/pose x") == 3, "new words are logged, addLine's start joins the name, and a separator inside a value stays: " + text + values);
        read("rpm : 42", "password : 72839164", "wifi : password=72839164");
        check(values.equals(Collections.singletonMap("telemetry/rpm", 42.0)) && !text.toString().contains("72839164"), "passwords stay out of signals and text: " + values + text);
        read("table : 1 2 3 4 5 6 7 8 9 10");
        check(values.isEmpty(), "a long list of numbers is not ten signals");
        for (int i = 0; i < 500; i++) read("shot " + i + " : 1");
        check(values.isEmpty(), "a number in a caption can't use up the signal names");
    }
}
