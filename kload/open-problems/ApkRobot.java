package com.kalipso.kload.cli;
import com.kalipso.kload.*; import java.nio.file.*; import java.util.zip.*;
/** Pretend robot that takes its identity, keys and libs from a real APK, exactly as KLoad.java does. args: root apk [once] */
public class ApkRobot {
    static String identity(Path apk) throws Exception { // KLoad.appIdentity, copied
        try (java.io.RandomAccessFile f = new java.io.RandomAccessFile(apk.toFile(), "r")) {
            byte[] tail = new byte[(int) Math.min(f.length(), 4 * 1024 * 1024)];
            f.seek(f.length() - tail.length); f.readFully(tail); return Bytes.sha256(tail);
        }
    }
    static String asset(Path apk, String n) throws Exception { try (ZipFile z = new ZipFile(apk.toFile())) { return new String(z.getInputStream(z.getEntry("assets/" + n)).readAllBytes(), "UTF-8"); } }
    public static void main(String[] a) throws Exception {
        Path apk = Path.of(a[1]);
        if (a[0].equals("id")) { System.out.println(identity(apk).substring(0, 12) + " libs " + asset(apk, "kload.libs").substring(0, 12)); return; }
        Path root = Path.of(a[0]);
        Journal j = new Journal(root.resolve("shared").toFile());
        String[] loaded = {"nothing"}; 
        Host h = new Host() {
            public void load(Bundle b) { loaded[0] = b.id; }
            public void loadBase() { loaded[0] = "base"; }
            public boolean whenIdle(Runnable r) { r.run(); return true; }
            public void tell(String m) { System.out.println("TELL " + m); }
            public void note(String m) { j.note(m); }
        };
        Engine e = new Engine(new DiskFs(root.resolve("private")), Keys.parse(asset(apk, "kload.keys")), identity(apk), asset(apk, "kload.libs").trim().split("\\s+")[0], h, new Engine.Limits());
        e.boot();
        System.out.println("BOOT identity " + identity(apk).substring(0, 12) + " runs " + (loaded[0].length() > 12 ? loaded[0].substring(0, 12) : loaded[0]));
        Watch w = new Watch(e, new Desk(new DiskFs(root.resolve("shared")), e), 500);
        for (int i = 0; a.length < 3 || i < 40; i++) { String t = w.step(false, System.nanoTime() / 1000000); if (t != null) System.out.println(t); Thread.sleep(25); }
        System.out.println("END runs " + (loaded[0].length() > 12 ? loaded[0].substring(0, 12) : loaded[0]));
    }
}
