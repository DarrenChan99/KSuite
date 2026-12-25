package org.firstinspires.ftc.robotcore.internal.network;

import com.qualcomm.robotcore.robocol.Command;

/** Stands in for the SDK's class. There is no Driver Station to tell. */
public class NetworkConnectionHandler {
    private static final NetworkConnectionHandler ONE = new NetworkConnectionHandler();

    public static NetworkConnectionHandler getInstance() {
        return ONE;
    }

    public void sendCommand(Command command) {
    }
}
