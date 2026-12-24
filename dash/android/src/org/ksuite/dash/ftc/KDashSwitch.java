package org.ksuite.dash.ftc;

import com.qualcomm.robotcore.eventloop.opmode.LinearOpMode;
import com.qualcomm.robotcore.eventloop.opmode.TeleOp;

/** Turns K Dash off for an event, and back on after. The setting survives a restart. */
@TeleOp(name = "K Dash on/off", group = "K Dash")
public class KDashSwitch extends LinearOpMode {
    @Override public void runOpMode() {
        telemetry.addLine(KDashRobot.OFF.exists() ? "K Dash is OFF. Press start to turn it on." : "K Dash is ON. Press start to turn it off.");
        telemetry.update();
        waitForStart();
        if (isStopRequested()) return;
        try { KDashRobot.toggle(hardwareMap.appContext); telemetry.addLine(KDashRobot.OFF.exists() ? "K Dash is OFF." : "K Dash is ON."); }
        catch (Exception e) { telemetry.addLine("That didn't work: " + e.getMessage()); }
        telemetry.update();
        while (opModeIsActive()) idle();
    }
}
