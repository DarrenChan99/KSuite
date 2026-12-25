package org.ksuite.dash.ftc;

import android.util.Log;
import com.qualcomm.robotcore.eventloop.opmode.OpMode;
import com.qualcomm.robotcore.robocol.TelemetryMessage;
import java.lang.reflect.*;
import java.util.*;
import org.firstinspires.ftc.robotcore.internal.opmode.OpModeServices;
import org.ksuite.dash.KDash;

/**
 * Reads telemetry on its way to the Driver Station. The OpMode's telemetry object is left alone, and the message goes on as it was.
 * It sees what the Driver Station gets, so at the SDK's pace: every 250 ms unless the OpMode changes it.
 */
public final class TelemetryTap {
    /** Call before init(), when the SDK has given the OpMode its services. A failure here only means no telemetry signals. */
    public static void attach(final OpMode op) {
        try {
            // OpMode's parent class holds the services. The field is not public.
            Field field = OpMode.class.getSuperclass().getDeclaredField("internalOpModeServices");
            field.setAccessible(true);
            final Object real = field.get(op);
            if (real == null || Proxy.isProxyClass(real.getClass()) && Proxy.getInvocationHandler(real) instanceof Tap) return;
            field.set(op, Proxy.newProxyInstance(OpModeServices.class.getClassLoader(), new Class<?>[] {OpModeServices.class}, new Tap(op, real)));
        } catch (Throwable e) { Log.w("KDash", "No telemetry signals with this SDK", e); }
    }

    private static final class Tap implements InvocationHandler {
        private final OpMode op;
        private final Object real;
        private boolean complained;

        Tap(OpMode op, Object real) { this.op = op; this.real = real; }

        @Override public Object invoke(Object proxy, Method method, Object[] args) throws Throwable {
            List<String> lines = null;
            // Read first: whoever sends the message may empty it.
            if (method.getName().equals("refreshUserTelemetry")) try { lines = new ArrayList<>(new TreeMap<>(((TelemetryMessage) args[0]).getDataStrings()).values()); } catch (Throwable e) { complain(e); }
            Object result;
            try { result = method.invoke(real, args); } catch (InvocationTargetException e) { throw e.getCause(); }
            if (lines != null) try { KDash.telemetry(lines, op.telemetry.getCaptionValueSeparator(), op.telemetry.getItemSeparator()); } catch (Throwable e) { complain(e); }
            return result;
        }

        private void complain(Throwable e) { if (!complained) Log.w("KDash", "telemetry", e); complained = true; }
    }
}
