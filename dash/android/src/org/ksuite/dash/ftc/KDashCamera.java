package org.ksuite.dash.ftc;

import android.graphics.Bitmap;
import android.util.Log;
import java.io.ByteArrayOutputStream;
import java.util.concurrent.*;
import org.firstinspires.ftc.robotcore.external.function.Consumer;
import org.firstinspires.ftc.robotcore.external.function.Continuation;
import org.firstinspires.ftc.robotcore.external.stream.CameraStreamSource;
import org.ksuite.dash.KDash;

/**
 * Puts a camera in K Dash's Camera panel. After building your VisionPortal:
 *   KDashCamera.show(portal);
 * Anything that is a CameraStreamSource works. It stops when the OpMode stops.
 */
public final class KDashCamera {
    private static volatile CameraStreamSource source;
    private static volatile Thread thread;

    /** null stops both workers. Share the server lock so shutdown cannot race a new camera. */
    public static void show(CameraStreamSource from) {
        synchronized (KDash.class) {
            if (from == null) {
                source = null;
                if (thread != null) thread.interrupt();
                thread = null;
                return;
            }
            if (!KDash.onCameraStop(() -> show(null))) return;
            source = from;
            if (thread != null) return;
            thread = new Thread(KDashCamera::run, "k-dash camera");
            thread.setDaemon(true);
            thread.setPriority(Thread.MIN_PRIORITY);
            thread.start();
        }
    }

    /** Asks for a picture only while a page wants one, one at a time, and makes the JPEG on this class's own thread. */
    private static void run() {
        ExecutorService encode = Executors.newSingleThreadExecutor(r -> { Thread t = new Thread(r, "k-dash jpeg"); t.setDaemon(true); t.setPriority(Thread.MIN_PRIORITY); return t; });
        // The SDK can dispatch an outstanding request after shutdown.
        Executor dispatch = task -> { try { encode.execute(task); } catch (RejectedExecutionException stopped) { } };
        try { read(dispatch); } finally { encode.shutdownNow(); }
    }

    private static void read(Executor encode) {
        Thread owner = Thread.currentThread();
        while (thread == owner) try {
            CameraStreamSource s = source;
            if (s == null || !KDash.cameraWanted()) { Thread.sleep(200); continue; }
            long began = System.nanoTime();
            final CountDownLatch done = new CountDownLatch(1);
            s.getFrameBitmap(Continuation.create(encode, (Consumer<Bitmap>) frame -> {
                try { if (thread == owner && source == s) send(frame); }
                // An error here must not close the robot app.
                catch (Throwable e) { Log.w("KDash", "camera picture", e); }
                finally { done.countDown(); }
            }));
            // A camera that isn't streaming never answers.
            done.await(1, TimeUnit.SECONDS);
            Thread.sleep(Math.max(5, 1000 / KDash.cameraFps() - (System.nanoTime() - began) / 1000000));
        } catch (InterruptedException e) {
            return;
        } catch (Throwable e) {
            Log.w("KDash", "camera", e);
            try { Thread.sleep(1000); } catch (InterruptedException x) { return; }
        }
    }

    private static void send(Bitmap frame) {
        int w = Math.min(KDash.cameraWidth(), frame.getWidth()), h = Math.max(1, frame.getHeight() * w / frame.getWidth());
        Bitmap small = w == frame.getWidth() ? frame : Bitmap.createScaledBitmap(frame, w, h, true);
        ByteArrayOutputStream out = new ByteArrayOutputStream(1 << 16);
        small.compress(Bitmap.CompressFormat.JPEG, KDash.cameraQuality(), out);
        if (small != frame) small.recycle();
        KDash.camera(out.toByteArray());
    }
}
