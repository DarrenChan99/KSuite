package org.firstinspires.ftc.teamcode;

import com.qualcomm.robotcore.eventloop.opmode.OpMode;
import com.qualcomm.robotcore.eventloop.opmode.TeleOp;
import com.qualcomm.robotcore.hardware.DcMotor;
import com.qualcomm.robotcore.hardware.DcMotorSimple;

import org.ksuite.dash.KDash;

/** Two motor drive. Left stick drives, right stick turns. */
@TeleOp(name = "Drive")
public class Drive extends OpMode {
    private DcMotor left, right;

    @Override
    public void init() {
        // These names must match the robot's configuration on the Driver Station.
        left = hardwareMap.get(DcMotor.class, "left");
        right = hardwareMap.get(DcMotor.class, "right");
        // If the robot drives backwards or spins, change which side is reversed.
        left.setDirection(DcMotorSimple.Direction.REVERSE);
    }

    @Override
    public void loop() {
        double forward = -gamepad1.left_stick_y;
        double turn = gamepad1.right_stick_x;
        left.setPower(forward + turn);
        right.setPower(forward - turn);

        KDash.put("drive/left", left.getPower());
        KDash.put("drive/right", right.getPower());
        KDash.update();
    }
}
