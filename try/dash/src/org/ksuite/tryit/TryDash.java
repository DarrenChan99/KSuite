package org.ksuite.tryit;

import java.io.IOException;
import java.net.*;

/** Starts K Dash's pretend robot and opens the page. Arguments: folder of the page, "quiet" to not open a browser. */
public final class TryDash {
    public static void main(String[] a) throws Exception {
        int port = 0;
        for (int p = 8003; port == 0; p++) try (ServerSocket s = new ServerSocket(p)) { port = p; } catch (BindException e) { if (p > 8020) throw e; }
        final int at = port;
        Thread t = new Thread(() -> {
            try {
                for (int i = 0; i < 100; i++) try (Socket s = new Socket("localhost", at)) { break; } catch (IOException e) { Thread.sleep(100); }
                String url = "http://localhost:" + at, os = System.getProperty("os.name").toLowerCase();
                System.out.println("K Dash: " + url + "\nClose this window to stop it.");
                if (!(a.length > 1 && a[1].equals("quiet"))) new ProcessBuilder(os.contains("mac") ? new String[] {"open", url} : os.contains("win") ? new String[] {"cmd", "/c", "start", "", url} : new String[] {"xdg-open", url}).start();
            } catch (IOException | InterruptedException e) {
                System.out.println("Open http://localhost:" + at + " in a browser.");
            }
        });
        t.setDaemon(true);
        t.start();
        org.firstinspires.ftc.teamcode.sim.Main.main(new String[] {a[0], "" + port});
    }
}
