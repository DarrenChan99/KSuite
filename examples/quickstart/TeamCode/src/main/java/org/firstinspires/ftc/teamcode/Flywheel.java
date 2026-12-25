package org.firstinspires.ftc.teamcode;

import com.qualcomm.robotcore.eventloop.opmode.OpMode;
import com.qualcomm.robotcore.eventloop.opmode.TeleOp;
import com.qualcomm.robotcore.hardware.DcMotorEx;
import com.qualcomm.robotcore.util.Range;

import org.ksuite.dash.KDash;

/** Holds one motor at a speed while you hold A. Tune the numbers live in K Dash. */
@TeleOp(name = "Flywheel")
public class Flywheel extends OpMode {
    private DcMotorEx motor;

    @Override
    public void init() {
        // Needs a motor with its encoder cable plugged in, named "flywheel" on the Driver Station.
        motor = hardwareMap.get(DcMotorEx.class, "flywheel");
    }

    @Override
    public void loop() {
        double speed = motor.getVelocity();
        double power = 0;
        double target = FlywheelConstants.target;
        if (gamepad1.a && target > 0) {
            power = Range.clip(FlywheelConstants.kS + FlywheelConstants.kV * target + FlywheelConstants.kP * (target - speed), 0, 1);
        }
        motor.setPower(power);

        telemetry.addData("speed", speed);
        KDash.put("flywheel/target", target);
        KDash.put("flywheel/speed", speed);
        KDash.put("flywheel/power", power);
        KDash.update();
    }
}
