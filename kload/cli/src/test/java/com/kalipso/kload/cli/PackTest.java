package com.kalipso.kload.cli;

import static org.junit.Assert.assertArrayEquals;
import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNotEquals;
import static org.junit.Assert.assertTrue;
import static org.junit.Assert.fail;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.List;
import java.util.zip.ZipEntry;
import java.util.zip.ZipOutputStream;
import javax.tools.ToolProvider;
import org.junit.Assume;
import org.junit.Rule;
import org.junit.Test;
import org.junit.rules.TemporaryFolder;

/** The real D8 on small classes. Needs -Dd8.jar and -Dandroid.jar. */
public class PackTest {
    private static final String TEAM = "org.firstinspires.ftc.teamcode";

    @Rule
    public final TemporaryFolder tmp = new TemporaryFolder();
    private int run = 0;

    private Path compile(String... sources) throws Exception {
        Path src = tmp.newFolder().toPath(), out = tmp.newFolder().toPath();
        List<String> args = new ArrayList<>(Arrays.asList("--release", "8", "-Xlint:-options", "-d", out.toString()));
        for (String s : sources) {
            String pkg = s.substring(8, s.indexOf(';'));
            String name = s.replaceAll("(?s).*?public (?:class|@interface) (\\w+).*", "$1");
            Path f = src.resolve(pkg.replace('.', '/')).resolve(name + ".java");
            Files.createDirectories(f.getParent());
            Files.write(f, s.getBytes("UTF-8"));
            args.add(f.toString());
        }
        assertEquals(0, ToolProvider.getSystemJavaCompiler().run(null, null, null, args.toArray(new String[0])));
        return out;
    }

    private byte[] pack(Path classes, Path cache) throws Exception {
        return Pack.dex(Path.of(System.getProperty("d8.jar")), Collections.singleton(Path.of(System.getProperty("android.jar"))),
                Collections.emptyList(), Collections.singleton(classes), TEAM, cache);
    }

    /** With Kotlin in a project, the compiled team classes are on the compile classpath too. */
    @Test
    public void teamClassesOnTheClasspathDoNotEmptyTheCache() throws Exception {
        Assume.assumeTrue("no D8 given", System.getProperty("d8.jar") != null);
        Path cache = tmp.newFolder().toPath(), classes = compile(drive(1), OLD);
        Path d8 = Path.of(System.getProperty("d8.jar")), android = Path.of(System.getProperty("android.jar"));
        Pack.dex(d8, Collections.singleton(android), Collections.singleton(classes), Collections.singleton(classes), TEAM, cache);
        Path edited = compile(drive(2), OLD);
        Files.copy(edited.resolve(TEAM.replace('.', '/') + "/Drive.class"), classes.resolve(TEAM.replace('.', '/') + "/Drive.class"),
                java.nio.file.StandardCopyOption.REPLACE_EXISTING);
        Pack.dex(d8, Collections.singleton(android), Collections.singleton(classes), Collections.singleton(classes), TEAM, cache);
        assertEquals("only the edited class is done again", 1, Pack.lastDexed);
    }

    /** A class dexed against the old version of a library must not be reused with the new one. */
    @Test
    public void aChangedLibraryEmptiesTheCache() throws Exception {
        Assume.assumeTrue("no D8 given", System.getProperty("d8.jar") != null);
        Path cache = tmp.newFolder().toPath(), classes = compile(drive(1), OLD), lib = tmp.newFolder().toPath().resolve("lib.jar");
        Path d8 = Path.of(System.getProperty("d8.jar")), android = Path.of(System.getProperty("android.jar"));
        int all = 0;
        for (String version : new String[] {"one", "one", "two"}) {
            try (ZipOutputStream z = new ZipOutputStream(Files.newOutputStream(lib))) {
                z.putNextEntry(new ZipEntry("version.txt"));
                z.write(version.getBytes("UTF-8"));
            }
            Pack.dex(d8, Collections.singleton(android), Collections.singleton(lib), Collections.singleton(classes), TEAM, cache);
            if (all == 0) all = Pack.lastDexed;
            else if (version.equals("one")) assertEquals("the same library, so nothing is done again", 0, Pack.lastDexed);
        }
        assertEquals("every class is done again", all, Pack.lastDexed);
    }

    @Test
    public void movingAJarFromBootToCompileClasspathInvalidatesDex() throws Exception {
        Assume.assumeTrue("no D8 given", System.getProperty("d8.jar") != null);
        Path d8 = Path.of(System.getProperty("d8.jar")), android = Path.of(System.getProperty("android.jar"));
        Path cache = tmp.newFolder().toPath(), classes = compile(OLD), lib = tmp.newFile("lib.jar").toPath();
        try (ZipOutputStream z = new ZipOutputStream(Files.newOutputStream(lib))) {
            z.putNextEntry(new ZipEntry("version.txt"));
            z.write(1);
        }
        Pack.dex(d8, Arrays.asList(android, lib), Collections.emptyList(), Collections.singleton(classes), TEAM, cache);
        Pack.dex(d8, Collections.singleton(android), Collections.singleton(lib), Collections.singleton(classes), TEAM, cache);
        assertEquals("D8 treats --lib and --classpath differently", 1, Pack.lastDexed);
    }

    private static String drive(int speed) {
        return "package " + TEAM + "; public class Drive { public static int speed = " + speed
                + "; Runnable r = () -> System.out.println(speed); static class In { int x; } }";
    }

    private static final String ARM = "package " + TEAM + "; public class Arm { interface Up { default int go() { return 1; } } "
            + "Up u = new Up() {}; java.util.function.IntSupplier s = () -> u.go() + Drive.speed; }";
    private static final String OLD = "package " + TEAM + "; public class Old { }";

    /** A reused dex must never differ from a clean one, or the robot would run old code. */
    @Test
    public void aCachedPackIsTheSameAsACleanOne() throws Exception {
        Assume.assumeTrue("no D8 given", System.getProperty("d8.jar") != null);
        Path cache = tmp.newFolder().toPath();
        byte[] before = pack(compile(drive(1), ARM, OLD), cache);
        pack(compile(drive(2), ARM, OLD), cache);
        assertEquals("only the edited class is done again", 1, Pack.lastDexed);
        before = pack(compile(drive(1), ARM, OLD), cache);
        String[][] steps = {{drive(2), ARM, OLD}, {drive(2), ARM}, {drive(1), ARM, OLD}, {drive(1)}};
        for (String[] s : steps) {
            Path classes = compile(s);
            byte[] cached = pack(classes, cache);
            assertArrayEquals(pack(classes, tmp.newFolder().toPath()), cached);
            if (run++ == 0) assertFalse("the edit is in it", Arrays.equals(before, cached));
        }
    }

    @Test
    public void aDamagedOrHalfWrittenCacheIsNotUsed() throws Exception {
        Assume.assumeTrue("no D8 given", System.getProperty("d8.jar") != null);
        Path cache = tmp.newFolder().toPath();
        Path one = compile(drive(1), ARM), two = compile(drive(2), ARM);
        byte[] clean = pack(two, tmp.newFolder().toPath());
        pack(one, cache);
        Files.delete(cache.resolve("index"));
        assertArrayEquals(clean, pack(two, cache));
        Files.delete(cache.resolve(TEAM.replace('.', '/') + "/Drive.dex"));
        assertArrayEquals(clean, pack(two, cache));
    }

    private static final String DRIVER_MARK = "package com.qualcomm.robotcore.hardware.configuration.annotations; "
            + "@java.lang.annotation.Retention(java.lang.annotation.RetentionPolicy.RUNTIME) public @interface DeviceProperties { }";

    private String print(String extra, String... team) throws Exception {
        String[] all = Arrays.copyOf(team, team.length + 2);
        all[team.length] = DRIVER_MARK;
        all[team.length + 1] = "package com.lib; public class Lib { int v = " + extra + "; }";
        return Pack.fingerprint(Collections.emptyList(), Collections.singleton(compile(all)), TEAM);
    }

    private static String driver(int v) {
        return "package " + TEAM + "; @com.qualcomm.robotcore.hardware.configuration.annotations.DeviceProperties public class Pinpoint { "
                + "static class Reg { int at = " + v + "; } }";
    }

    @Test
    public void theFingerprintChangesOnlyForWhatAHotLoadCantReplace() throws Exception {
        String base = print("1", drive(1), driver(1));
        assertEquals("team code is free to change", base, print("1", drive(2), driver(1), ARM));
        assertNotEquals("a driver", base, print("1", drive(1), driver(2)));
        assertNotEquals("code outside the hot package", base, print("2", drive(1), driver(1)));
        Path asset = tmp.newFolder().toPath();
        Files.write(asset.resolve("lut.json"), new byte[]{1});
        String a = Pack.fingerprint(Collections.singleton(asset));
        Files.write(asset.resolve("lut.json"), new byte[]{2});
        assertNotEquals("an asset", a, Pack.fingerprint(Collections.singleton(asset)));
    }

    /** Kotlin lists the files with top-level code here. Adding one must not ask for a full install. */
    @Test
    public void aNewKotlinFileDoesNotForceAFullInstall() throws Exception {
        Path classes = compile(drive(1));
        String before = Pack.fingerprint(Collections.emptyList(), Collections.singleton(classes), TEAM);
        Files.createDirectories(classes.resolve("META-INF"));
        Files.write(classes.resolve("META-INF/TeamCode_debug.kotlin_module"), "HelpersKt".getBytes("UTF-8"));
        assertEquals(before, Pack.fingerprint(Collections.emptyList(), Collections.singleton(classes), TEAM));
    }

    /** The FTC SDK's FtcRobotController module puts the time of the build in its classes. */
    @Test
    public void theBuildTimeInTheSdkDoesNotForceAFullInstall() throws Exception {
        String at = "package com.lib; public class BuildConfig { public static final String AT = \"";
        String a = lib(at + "2026-12-24T20:40:52.575+0000\"; int v = 1; }");
        assertEquals(a, lib(at + "2026-12-25T09:01:02.003+0000\"; int v = 1; }"));
        assertNotEquals(a, lib(at + "2026-12-24T20:40:52.575+0000\"; int v = 2; }"));
    }

    private String lib(String source) throws Exception {
        Path classes = compile(source);
        Path jar = tmp.newFile("lib" + run++ + ".jar").toPath();
        try (ZipOutputStream z = new ZipOutputStream(Files.newOutputStream(jar))) {
            z.putNextEntry(new ZipEntry("com/lib/BuildConfig.class"));
            z.write(Files.readAllBytes(classes.resolve("com/lib/BuildConfig.class")));
        }
        return Pack.fingerprint(Collections.singleton(jar));
    }

    @Test
    public void aHotPackageThatReachesKDashIsRefused() throws Exception {
        try {
            Pack.fingerprint(Collections.emptyList(), Collections.emptyList(), "org.ksuite.dash");
            fail();
        } catch (IllegalArgumentException e) {
            assertTrue(e.getMessage(), e.getMessage().contains("K Dash") || e.getMessage().contains("org.ksuite"));
        }
    }
}
