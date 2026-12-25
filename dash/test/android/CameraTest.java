package org.ksuite.dash;

import java.util.concurrent.*;
import org.ksuite.dash.ftc.KDashCamera;
import org.firstinspires.ftc.robotcore.external.function.Continuation;

/** Run with the FTC and Android jars. Exercise both threads without a camera or bitmap. */
public final class CameraTest {
    public static void main(String[] args) throws Exception {
        try {
            for (boolean off : new boolean[] {true, false}) {
                KDash.setEnabled(true);
                KDash.start(VisionTest.ROBOT, "test", 0, null);
                VisionTest.get("/media/camera?after=-1");
                CompletableFuture<Thread> reader = new CompletableFuture<>(), encoder = new CompletableFuture<>();
                CompletableFuture<Continuation<?>> pending = new CompletableFuture<>();
                KDashCamera.show(c -> {
                    reader.complete(Thread.currentThread());
                    pending.complete(c);
                    c.dispatch(target -> encoder.complete(Thread.currentThread()));
                });
                Thread camera = reader.get(3, TimeUnit.SECONDS), jpeg = encoder.get(3, TimeUnit.SECONDS);
                if (off) KDash.setEnabled(false);
                else KDashCamera.show(null);
                camera.join(2000);
                jpeg.join(2000);
                if (camera.isAlive() || jpeg.isAlive()) throw new AssertionError("camera or JPEG thread still alive");
                pending.get().dispatch(target -> { }); // A late answer must not throw on the SDK thread.
                System.out.println("ok  camera and JPEG threads stopped on " + (off ? "disable" : "OpMode stop"));
            }
        } finally { KDash.stop(); }
    }
}
