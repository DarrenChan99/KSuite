package com.kalipso.kload.android;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNotSame;
import static org.junit.Assert.assertSame;
import static org.junit.Assert.assertTrue;
import static org.junit.Assert.fail;

import android.app.Application;
import android.content.res.Resources;
import com.kalipso.kload.HotNames;
import com.qualcomm.robotcore.eventloop.opmode.OpMode;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.lang.reflect.Field;
import java.lang.reflect.Modifier;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.TreeSet;
import java.util.zip.ZipEntry;
import java.util.zip.ZipOutputStream;
import org.firstinspires.ftc.robotcore.internal.opmode.OpModeMeta;
import org.firstinspires.ftc.robotcore.internal.opmode.OpModeMetaAndClass;
import org.firstinspires.ftc.robotcore.internal.opmode.RegisteredOpModes;
import org.firstinspires.ftc.robotcore.internal.system.AppUtil;
import org.firstinspires.ftc.teamcode.DeletedByTeam;
import org.firstinspires.ftc.teamcode.HotDrive;
import org.firstinspires.ftc.teamcode.TeamOpModes.Deleted;
import org.firstinspires.ftc.teamcode.TeamOpModes.Library;
import org.firstinspires.ftc.teamcode.TeamOpModes.NewDrive;
import org.firstinspires.ftc.teamcode.TeamOpModes.NotAnOpMode;
import org.firstinspires.ftc.teamcode.TeamOpModes.Off;
import org.firstinspires.ftc.teamcode.TeamOpModes.OldDrive;
import org.firstinspires.ftc.teamcode.TeamOpModes.Red;
import org.junit.BeforeClass;
import org.junit.Test;
import org.ksuite.dash.Fake;

/** Swaps OpModes in the real RegisteredOpModes class from FTC SDK 12.0.0, on a laptop. */
public class OpModeListTest {
    public static class FakeApp extends Application {
        @Override
        public Resources getResources() {
            return make(FakeText.class);
        }
    }

    public static class FakeText extends Resources {
        public FakeText() {
            super(null, null, null);
        }

        @Override
        public String getString(int id) {
            return "text %s";
        }
    }

    /** Makes an object without running its constructor, since Android's need a phone. */
    @SuppressWarnings("unchecked")
    private static <T> T make(Class<T> c) {
        try {
            Field f = Class.forName("sun.misc.Unsafe").getDeclaredField("theUnsafe");
            f.setAccessible(true);
            Object unsafe = f.get(null);
            return (T) unsafe.getClass().getMethod("allocateInstance", Class.class).invoke(unsafe, c);
        } catch (ReflectiveOperationException e) {
            throw new AssertionError(e);
        }
    }

    @BeforeClass
    public static void giveTheSdkAnApp() throws Exception {
        for (Field f : AppUtil.class.getDeclaredFields()) {
            if (Application.class.isAssignableFrom(f.getType())) {
                f.setAccessible(true);
                f.set(Modifier.isStatic(f.getModifiers()) ? null : AppUtil.getInstance(), make(FakeApp.class));
            }
        }
    }

    private final RegisteredOpModes sdk = make(RegisteredOpModes.class);
    private final HotNames names = new HotNames("org.firstinspires.ftc.teamcode");

    private static void set(Object o, String name, Object value) throws Exception {
        Field f = RegisteredOpModes.class.getDeclaredField(name);
        f.setAccessible(true);
        f.set(o, value);
    }

    private void sdkBuildsItsList() throws Exception {
        set(sdk, "opModesLock", new Object());
        set(sdk, "opModeClasses", new java.util.LinkedHashMap<String, OpModeMetaAndClass>());
        set(sdk, "opModeInstances", new java.util.LinkedHashMap<String, Object>());
        for (OpModeMetaAndClass o : found(OldDrive.class, Deleted.class)) sdk.register(o.meta, o.clazz);
        sdk.register("Library", OpModeListTest.library());
    }

    /** A class outside the hot package. */
    private static Class<? extends OpMode> library() {
        return com.qualcomm.robotcore.eventloop.opmode.LinearOpMode.class;
    }

    private static List<OpModeMetaAndClass> found(Class<?>... c) {
        return OpModeList.find(Arrays.asList(c));
    }

    private String listed() {
        TreeSet<String> out = new TreeSet<String>();
        for (OpModeMeta m : sdk.getOpModes()) out.add(m.name);
        return out.toString();
    }

    @Test
    public void hotOpModesReplaceTheTeamsAndOnlyThose() throws Exception {
        sdkBuildsItsList();
        OpModeList list = new OpModeList(sdk, names);
        list.use(found(NewDrive.class, Red.class, Off.class));
        assertEquals("[Drive, Library, Red]", listed());
        assertTrue(sdk.getOpMode("Drive") instanceof NewDrive);
        assertEquals("Drive", sdk.getOpModeMetadata("Red").autoTransition);
        assertEquals("Match", sdk.getOpModeMetadata("Red").group);
        assertSame(OpModeMeta.Flavor.AUTONOMOUS, sdk.getOpModeMetadata("Red").flavor);
    }

    @Test
    public void hotOpModesComeBackAfterTheSdkRebuildsItsList() throws Exception {
        sdkBuildsItsList();
        OpModeList list = new OpModeList(sdk, names);
        list.use(found(NewDrive.class));
        sdkBuildsItsList();
        assertEquals("[Deleted, Drive, Library]", listed());
        list.apply();
        assertEquals("[Drive, Library]", listed());
        assertTrue(sdk.getOpMode("Drive") instanceof NewDrive);
    }

    @Test
    public void goingBackRestoresTheInstalledOnes() throws Exception {
        sdkBuildsItsList();
        OpModeList list = new OpModeList(sdk, names);
        list.use(found(NewDrive.class, Red.class));
        list.use(found(Red.class));
        assertEquals("[Library, Red]", listed());
        list.use(null);
        assertEquals("[Deleted, Drive, Library]", listed());
        assertTrue(sdk.getOpMode("Drive") instanceof OldDrive);
    }

    @Test
    public void aNameALibraryAlreadyUsesFailsAndCanBeUndone() throws Exception {
        sdkBuildsItsList();
        OpModeList list = new OpModeList(sdk, names);
        list.use(found(Red.class));
        try {
            list.use(found(NewDrive.class, Library.class));
            fail();
        } catch (RuntimeException e) {
            assertTrue(String.valueOf(e), String.valueOf(e).contains("Library"));
        }
        list.use(found(Red.class));
        assertEquals("[Library, Red]", listed());
    }

    /** K Dash reads the constants of the running OpMode through opMode.getClass().getClassLoader(). */
    @Test
    public void theRunningOpModeBelongsToTheNewLoaderAndKDashDoesNot() throws Exception {
        sdkBuildsItsList();
        // The bundle also carries a K Dash class, which must be ignored.
        File jar = File.createTempFile("kload", ".jar");
        jar.deleteOnExit();
        ZipOutputStream zip = new ZipOutputStream(new FileOutputStream(jar));
        for (Class<?> c : new Class<?>[]{HotDrive.class, Fake.class}) {
            String file = c.getName().replace('.', '/') + ".class";
            zip.putNextEntry(new ZipEntry(file));
            InputStream in = c.getClassLoader().getResourceAsStream(file);
            byte[] b = new byte[4096];
            for (int n; (n = in.read(b)) > 0; ) zip.write(b, 0, n);
            in.close();
        }
        zip.close();

        HotNames team = new HotNames("org.firstinspires.ftc.teamcode");
        ClassLoader app = getClass().getClassLoader();
        HotLoader loader = new HotLoader(jar.getPath(), jar.getParent(), app, team);
        OpModeList list = new OpModeList(sdk, team);
        list.use(OpModeList.find(Arrays.<Class<?>>asList(Class.forName(HotDrive.class.getName(), false, loader))));

        Class<?> running = sdk.getOpMode("HotDrive").getClass();
        assertSame("K Dash looks here", loader, running.getClassLoader());
        assertNotSame(HotDrive.class, running);
        running.getField("speed").set(null, 0.9);
        assertEquals("the new class has its own constants", 0.5, HotDrive.speed, 0);
        assertSame("there is one K Dash", Fake.class, running.getField("DASH").get(null));
        assertSame(Fake.class, loader.loadClass(Fake.class.getName()));
        assertSame(OpMode.class, loader.loadClass(OpMode.class.getName()));
        try {
            loader.loadClass(DeletedByTeam.class.getName());
            fail("it ran a class the team deleted");
        } catch (ClassNotFoundException expected) {
            assertEquals(app, DeletedByTeam.class.getClassLoader());
        }
        loader.close();
    }

    @Test
    public void aTypoInAnAnnotationIsAnErrorYouCanRead() {
        try {
            found(NotAnOpMode.class);
            fail();
        } catch (IllegalStateException e) {
            assertTrue(e.getMessage().contains("NotAnOpMode"));
        }
    }

    @Test
    public void findKeepsOrder() {
        List<String> n = new ArrayList<String>();
        for (OpModeMetaAndClass o : found(Red.class, OldDrive.class)) n.add(o.meta.name);
        assertEquals("[Red, Drive]", n.toString());
    }
}
