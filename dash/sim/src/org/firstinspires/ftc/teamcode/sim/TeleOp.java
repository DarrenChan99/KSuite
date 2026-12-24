package org.firstinspires.ftc.teamcode.sim;

import java.lang.annotation.*;

/** Stand-in for the SDK's @TeleOp, so the simulator runs without the FTC SDK. */
@Retention(RetentionPolicy.RUNTIME)
public @interface TeleOp { String name(); }
