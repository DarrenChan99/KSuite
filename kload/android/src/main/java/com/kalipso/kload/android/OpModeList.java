package com.kalipso.kload.android;

import com.kalipso.kload.HotNames;
import com.qualcomm.robotcore.eventloop.opmode.Autonomous;
import com.qualcomm.robotcore.eventloop.opmode.Disabled;
import com.qualcomm.robotcore.eventloop.opmode.OpMode;
import com.qualcomm.robotcore.eventloop.opmode.TeleOp;
import java.lang.reflect.Field;
import java.lang.reflect.InvocationTargetException;
import java.lang.reflect.Method;
import java.lang.reflect.Modifier;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.firstinspires.ftc.robotcore.internal.opmode.OpModeMeta;
import org.firstinspires.ftc.robotcore.internal.opmode.OpModeMetaAndClass;
import org.firstinspires.ftc.robotcore.internal.opmode.RegisteredOpModes;

/**
 * Swaps the team's OpModes in the SDK's list. The SDK has no public way to remove one, so this uses
 * two protected members of RegisteredOpModes. If a future SDK renames them, the constructor throws
 * and K Load turns itself off.
 */
final class OpModeList {
    private final RegisteredOpModes sdk;
    private final HotNames names;
    private final Field classes;
    private final Method unregister;
    /** The installed app's own OpModes, while hot ones stand in for them. */
    private final Map<String, OpModeMetaAndClass> installed = new LinkedHashMap<String, OpModeMetaAndClass>();
    /** Null means the installed app's OpModes. */
    private List<OpModeMetaAndClass> hot;
    /** The hot classes that are in the SDK's list now. */
    private final Set<Class<?>> placed = new HashSet<Class<?>>();

    OpModeList(RegisteredOpModes sdk, HotNames names) throws ReflectiveOperationException {
        this.sdk = sdk;
        this.names = names;
        classes = RegisteredOpModes.class.getDeclaredField("opModeClasses");
        classes.setAccessible(true);
        unregister = RegisteredOpModes.class.getDeclaredMethod("unregister", OpModeMeta.class);
        unregister.setAccessible(true);
    }

    /** Finds the OpModes among these classes. */
    @SuppressWarnings("unchecked")
    static List<OpModeMetaAndClass> find(List<Class<?>> all) {
        List<OpModeMetaAndClass> out = new ArrayList<OpModeMetaAndClass>();
        for (Class<?> c : all) {
            TeleOp t = c.getAnnotation(TeleOp.class);
            Autonomous a = c.getAnnotation(Autonomous.class);
            if (t == null && a == null || c.isAnnotationPresent(Disabled.class)) continue;
            if (!OpMode.class.isAssignableFrom(c) || Modifier.isAbstract(c.getModifiers()) || !Modifier.isPublic(c.getModifiers())) {
                throw new IllegalStateException(c.getSimpleName() + " has an OpMode annotation but is not a public OpMode class");
            }
            String name = t != null ? t.name() : a.name();
            String group = t != null ? t.group() : a.group();
            OpModeMeta.Builder m = new OpModeMeta.Builder()
                    .setName(name.isEmpty() ? c.getSimpleName() : name)
                    .setGroup(group.isEmpty() ? OpModeMeta.DefaultGroup : group)
                    .setFlavor(t != null ? OpModeMeta.Flavor.TELEOP : OpModeMeta.Flavor.AUTONOMOUS)
                    .setSource(OpModeMeta.Source.ANDROID_STUDIO);
            if (t == null && !a.preselectTeleOp().isEmpty()) m.setTransitionTarget(a.preselectTeleOp());
            out.add(new OpModeMetaAndClass(m.build(), (Class<OpMode>) c));
        }
        return out;
    }

    /** Uses these OpModes from now on. Null for the installed app's own. */
    void use(List<OpModeMetaAndClass> next) {
        hot = next;
        apply();
    }

    /** Puts the chosen OpModes in the SDK's list. Also needed after the SDK rebuilds its list. */
    void apply() {
        sdk.lockOpModesWhile(new Runnable() {
            @Override
            public void run() {
                for (OpModeMetaAndClass o : current()) {
                    if (!names.isHot(o.clazz.getName())) continue;
                    if (!placed.contains(o.clazz)) installed.put(o.meta.name, o);
                    remove(o.meta);
                }
                placed.clear();
                if (hot == null) {
                    for (OpModeMetaAndClass o : installed.values()) sdk.register(o.meta, o.clazz);
                    installed.clear();
                } else {
                    for (OpModeMetaAndClass o : hot) {
                        placed.add(o.clazz);
                        sdk.register(o.meta, o.clazz);
                    }
                }
            }
        });
    }

    @SuppressWarnings("unchecked")
    private List<OpModeMetaAndClass> current() {
        try {
            return new ArrayList<OpModeMetaAndClass>(((Map<String, OpModeMetaAndClass>) classes.get(sdk)).values());
        } catch (IllegalAccessException e) {
            throw new IllegalStateException(e);
        }
    }

    private void remove(OpModeMeta meta) {
        try {
            unregister.invoke(sdk, meta);
        } catch (IllegalAccessException e) {
            throw new IllegalStateException(e);
        } catch (InvocationTargetException e) {
            throw new IllegalStateException(e.getCause());
        }
    }
}
