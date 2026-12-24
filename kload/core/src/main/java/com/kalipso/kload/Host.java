package com.kalipso.kload;

/** What the engine needs from the robot. The Android version is in android/, the test one in core tests. */
public interface Host {
    /**
     * Makes this bundle the running code. Either all of it takes effect or it throws and the
     * engine moves on to an older one.
     */
    void load(Bundle bundle) throws Exception;

    /** Goes back to the code inside the installed app. Must not throw. */
    void loadBase();

    /**
     * Runs the action while no OpMode is active, and keeps any OpMode from starting until it ends.
     * Returns false, without running it, if an OpMode is active.
     */
    boolean whenIdle(Runnable action);

    /** Something a person should see. */
    void tell(String message);

    /** Something for the log. The engine never depends on it. */
    void note(String message);
}
