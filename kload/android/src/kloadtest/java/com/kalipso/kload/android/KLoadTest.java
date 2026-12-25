package com.kalipso.kload.android;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertTrue;

import android.content.Context;
import android.content.ContextWrapper;
import android.content.pm.PackageManager;
import android.content.res.AssetManager;
import com.kalipso.kload.Bundle;
import com.kalipso.kload.Bytes;
import com.kalipso.kload.Desk;
import com.kalipso.kload.Keys;
import com.qualcomm.ftccommon.FtcEventLoop;
import com.qualcomm.robotcore.util.RobotLog;
import java.io.BufferedReader;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.nio.file.Files;
import java.security.KeyFactory;
import java.security.KeyPair;
import java.security.KeyPairGenerator;
import java.security.PrivateKey;
import java.security.spec.PKCS8EncodedKeySpec;
import java.util.Collections;
import java.util.zip.ZipEntry;
import java.util.zip.ZipOutputStream;
import org.firstinspires.ftc.robotcore.internal.opmode.OpModeMeta;
import org.firstinspires.ftc.robotcore.internal.opmode.RegisteredOpModes;
import org.firstinspires.ftc.robotcore.internal.system.AppUtil;
import org.firstinspires.ftc.teamcode.HotDrive;
import org.junit.Rule;
import org.junit.Test;
import org.junit.rules.TemporaryFolder;

/**
 * Starts the real KLoad class, with stand-ins only for Android and the robot. Each life of the app is
 * its own Java process, as on a robot.
 */
public class KLoadTest {
    static final String LIBS = Bytes.sha256("libs".getBytes(Bytes.UTF8));
    @Rule public final TemporaryFolder tmp = new TemporaryFolder();

    private File apk(String content) throws Exception {
        File f = tmp.newFile();
        ZipOutputStream z = new ZipOutputStream(new FileOutputStream(f));
        z.putNextEntry(new ZipEntry("assets/something"));
        z.write(content.getBytes("UTF-8"));
        z.close();
        return f;
    }

    /** One life of the app. Returns what it printed. */
    private String life(File apk, long installed, String keys, String send) throws Exception {
        Process p = new ProcessBuilder(System.getProperty("java.home") + "/bin/java", "-Djava.io.tmpdir=" + tmp.getRoot(),
                "-Djava.library.path=" + System.getProperty("java.library.path"), "-cp", System.getProperty("java.class.path"),
                KLoadTest.class.getName(), apk.getPath(), "" + installed, keys, send).redirectErrorStream(true).start();
        BufferedReader in = new BufferedReader(new InputStreamReader(p.getInputStream(), "UTF-8"));
        StringBuilder all = new StringBuilder();
        for (String line; (line = in.readLine()) != null; ) all.append(line).append('\n');
        assertEquals(all.toString(), 0, p.waitFor());
        return all.toString();
    }

    @Test public void aNormalInstallBeatsHotCodeEvenOfTheSameFile() throws Exception {
        KeyPairGenerator g = KeyPairGenerator.getInstance("EC");
        g.initialize(256);
        KeyPair pair = g.generateKeyPair();
        String keys = Keys.line("laptop", pair.getPublic());
        String key = Bytes.hex(pair.getPrivate().getEncoded());
        File first = apk("one");

        // Code that was never confirmed gets two starts. So each install below comes right after a send,
        // where only the app's identity can stop the hot code.
        String hot = "\nrunning hot, OpMode listed, warned 1 time\n", base = "\nrunning base, OpMode not listed, warned 0 time\n";
        String out = life(first, 1000, keys, key);
        assertTrue(out, out.contains(hot));
        out = life(first, 2000, keys, "");
        assertTrue("the same APK installed again\n" + out, out.contains(base));

        out = life(first, 2000, keys, key);
        assertTrue(out, out.contains(hot));
        out = life(first, 2000, keys, "");
        assertTrue("an app restart keeps hot code, and says so\n" + out, out.contains(hot));

        life(first, 2000, keys, key);
        out = life(apk("two"), 2000, keys, "");
        assertTrue("another APK, at the same time on the clock\n" + out, out.contains(base));
    }

    // ---- The app's own process ----

    private static final class App extends ContextWrapper {
        final String apk;
        final PackageManager packages = new PackageManager();
        final AssetManager assets = new AssetManager();

        App(String apk) {
            super(null);
            this.apk = apk;
        }

        @Override public Context getApplicationContext() { return this; }
        @Override public String getPackageName() { return "com.qualcomm.ftcrobotcontroller"; }
        @Override public String getPackageCodePath() { return apk; }
        @Override public PackageManager getPackageManager() { return packages; }
        @Override public AssetManager getAssets() { return assets; }
        @Override public ClassLoader getClassLoader() { return KLoadTest.class.getClassLoader(); }
        @Override public File getFilesDir() { return folder("files"); }
        @Override public File getCodeCacheDir() { return folder("cache"); }

        private static File folder(String name) {
            File f = new File(System.getProperty("java.io.tmpdir"), name);
            f.mkdirs();
            return f;
        }
    }

    /** args: apk, install time, kload.keys line, and the private key in hex to send a bundle, or "". */
    public static void main(String[] a) throws Exception {
        OpModeListTest.giveTheSdkAnApp();
        App app = new App(a[0]);
        app.packages.lastUpdateTime = Long.parseLong(a[1]);
        app.assets.files.put("kload.libs", LIBS + "\norg.firstinspires.ftc.teamcode\n");
        app.assets.files.put("kload.keys", a[2] + "\n");
        File shared = new File(AppUtil.FIRST_FOLDER, "kload");
        FtcEventLoop loop = new FtcEventLoop();
        KLoad.attach(app, loop);
        RegisteredOpModes.getInstance().registerInstanceOpModes(); // The SDK builds its list.
        long end = System.currentTimeMillis() + 20000;
        File status = new File(shared, "status");
        status.delete(); // The last life's.
        String now = await(status, end);

        if (a.length > 3 && !a[3].isEmpty()) {
            PrivateKey key = KeyFactory.getInstance("EC").generatePrivate(new PKCS8EncodedKeySpec(Bytes.unhex(a[3])));
            byte[] raw = Bundle.sign(System.currentTimeMillis(), LIBS, "", Collections.singletonMap("code.jar", codeJar()), key);
            String id = Bundle.idOf(raw);
            new File(shared, "upload").mkdirs();
            File upload = new File(shared, "upload/" + id);
            Files.write(upload.toPath(), raw);
            String install = field(now, "app");
            if (!upload.renameTo(new File(shared, "inbox/" + Desk.inboxName(id, install)))) throw new AssertionError("no hand over");
            while (!field(now = await(status, end), "running").equals(id)) Thread.sleep(50);
        }
        // A robot restart inside the same app life. The warning must not double.
        KLoad.attach(app, loop);
        boolean listed = false;
        for (OpModeMeta m : RegisteredOpModes.getInstance().getOpModes()) listed |= m.name.equals("HotDrive");
        String warnings = RobotLog.getGlobalWarningMessage().message;
        System.out.println("warnings: " + warnings);
        System.out.println("running " + (field(now, "running").equals("base") ? "base" : "hot") + ", OpMode " + (listed ? "listed" : "not listed")
                + ", warned " + (warnings.split("hot loaded code", -1).length - 1) + " time");
        System.exit(0);
    }

    private static String await(File status, long end) throws Exception {
        while (System.currentTimeMillis() < end) {
            if (status.isFile()) {
                String s = new String(Files.readAllBytes(status.toPath()), "UTF-8");
                if (s.endsWith("\nend\n")) return s;
            }
            Thread.sleep(50);
        }
        throw new AssertionError("K Load did not get there in 20 s");
    }

    private static String field(String status, String name) {
        for (String line : status.split("\n")) if (line.startsWith(name + " ")) return line.substring(name.length() + 1);
        throw new AssertionError(status);
    }

    private static byte[] codeJar() throws Exception {
        String name = HotDrive.class.getName().replace('.', '/') + ".class";
        ByteArrayOutputStream bytes = new ByteArrayOutputStream();
        ZipOutputStream z = new ZipOutputStream(bytes);
        z.putNextEntry(new ZipEntry(name));
        InputStream in = HotDrive.class.getClassLoader().getResourceAsStream(name);
        byte[] b = new byte[4096];
        for (int n; (n = in.read(b)) > 0; ) z.write(b, 0, n);
        z.close();
        return bytes.toByteArray();
    }
}
