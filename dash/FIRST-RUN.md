# K Dash: first time on a hub

**Nothing here has been run on a Control Hub.** The test OpMode below was compiled on a laptop against FTC SDK 11.0, and that is all. Where a step says what you should see, that comes from the code and the pretend robot.

A person does this, robot on blocks. After each step, write down what you saw. **Stop at the first surprise** and keep the log (last section). About the field: FTC rule R704 doesn't allow this kind of streaming at competitions. Read the current manual yourself.

You need a Control Hub, the Driver Station, one laptop (two for step 6), a USB cable to the hub, this repo, and your team's robot code.

## Set up

1. On the laptop, get the newest version of this repo: `git pull`. The page is already built
2. Add this to the bottom of your `TeamCode/build.gradle`. Change the path to where this repo is:

```groovy
apply from: '../ksuite/dash/kdash.gradle'
```

3. Make the file `TeamCode/src/main/java/org/firstinspires/ftc/teamcode/DashFirstRun.java` with this in it. It uses no motors or sensors.

```java
package org.firstinspires.ftc.teamcode;

import android.util.Log;
import com.qualcomm.robotcore.eventloop.opmode.LinearOpMode;
import com.qualcomm.robotcore.eventloop.opmode.TeleOp;
import com.qualcomm.robotcore.util.RobotLog;
import org.ksuite.dash.KDash;
import org.ksuite.dash.KTune;

@TeleOp(name = "Dash first run")
public class DashFirstRun extends LinearOpMode {
    @KTune("FirstRun")
    public static class Tune { public static double number = 1.0; }

    @Override public void runOpMode() {
        KDash.showCost(true);
        waitForStart();
        long since = System.nanoTime(), said = since;
        int loops = 0;
        double loopMs = 0;
        while (opModeIsActive()) {
            long now = System.nanoTime();
            KDash.put("test/number", Tune.number);
            KDash.put("test/wave", Math.sin(now / 1e9));
            KDash.update();
            if (now - said > 2e9) {
                said = now;
                Log.d("FirstRun", "hello from Log.d");
                RobotLog.d("hello from RobotLog");
            }
            loops++;
            if (now - since > 5e9) {
                loopMs = (now - since) / 1e6 / loops;
                since = now;
                loops = 0;
            }
            telemetry.addData("number", Tune.number);
            telemetry.addData("loop ms, mean of 5 s", loopMs);
            telemetry.update();
            sleep(10);
        }
    }
}
```

4. Put the robot on blocks. Plug in USB and install from Android Studio the normal way (Run). The build should finish with no errors.

## The steps

**1. The page opens over robot Wi-Fi.** Unplug USB. Join the laptop to the robot's Wi-Fi and open `http://192.168.43.1:8003`. You should see K Dash, with the robot's name `Control Hub` at the bottom. The battery voltage shows after you Init an OpMode. Then try `http://192.168.43.1:8080/k`. It should send you to the same page.

**2. Logs appear.** On the Driver Station, pick `Dash first run`, press Init, then Start. On the page, open **Logs** (bottom left). About every 2 seconds you should see `hello from Log.d` and `hello from RobotLog`. Open **Signals** and click `wave` to graph it. You should see a smooth wave. Under **Signals**, `telemetry` should also have `number` and `loop ms, mean of 5 s`, with the same values the Driver Station shows.

**3. No password in the log.** Still in Logs, tick **System lines** and search for `password`, then `passphrase`, then type the start of your robot's Wi-Fi password. The real password must never show. It should be `[hidden]` or not there. If you see it, stop, don't take a screenshot you will share, and report it.

**4. A tuned value reaches the robot.** Open **Tune**. Under FirstRun, change `number` to `7` and press Enter. The Driver Station should show `number : 7.0` at once, and the graph of `test/number` should step up.

**5. Reload during a run.** With the OpMode running, reload the browser. The graphs, the log and `number = 7` should all come back, and the Driver Station should show the OpMode never stopped. Old samples are thinned after 30 seconds, so far back the wave may look rougher.

**6. Two laptops at once.** Open the page on a second laptop on the robot's Wi-Fi. Both should graph the same wave. Change `number` on one and check the other shows it. Close one. The other should carry on.

**7. Init, Start and Stop from the page.** Press Stop on the Driver Station. On the page, pick `Dash first run` in the list at the top, and check the name twice: this starts an OpMode on the real robot. Press Init, Start, Stop. The Driver Station should follow each one.

**8. Loop time, K Dash on and off.** Run `Dash first run` for 30 seconds each way and write down `loop ms` from the Driver Station:

| K Dash | Page | loop ms |
| --- | --- | --- |
| on | open | |
| on | closed | |
| off (step 10 shows how) | none | |

With the page open, also click `updateMs` under Signals, `kdash`. Write down its usual value and its highest. It is what `update()` alone cost, in ms. It doesn't count `put()` or the thread that sends, which is why you also compare `loop ms`.

The test loop does almost nothing. To learn what it costs your robot, add `KDash.showCost(true);` and the same loop timing to your own TeleOp and do the table again, wheels off the ground.

**9. Restart the robot.** Stop the OpMode. Leave the page open. Set `number` to `7` again. On the Driver Station, choose Restart Robot. The page should find the robot again by itself. Write down whether `number` is still 7 or back to 1 (unknown: it depends on whether the app itself restarts). Run steps 2 and 3 again, since the robot logs its network setup when it starts. Then turn the robot off and on. `number` should be back to 1.

**10. Off really closes the port.** On the Driver Station run `K Dash on/off`: Init should say `K Dash is ON`, press Start, and it should say `K Dash is OFF`. Press Stop. Then:

- The open page should say it lost the robot.
- In a terminal: `curl -v --max-time 5 http://192.168.43.1:8003/` must fail with `Connection refused`.
- `http://192.168.43.1:8080/k` should say K Dash is off.
- Restart the robot and run the `curl` line again. It must still be refused.

Now do the "off" row of step 8. Then run `K Dash on/off` again to turn it on, and check the page comes back.

**11. Recording.** Add `KDash.record(true);` next to `KDash.showCost(true);` and install. Turn K Dash off (step 10). Run `Dash first run` for 30 seconds and press Stop. Plug in USB and run `node dash/agent/runs.mjs pull` in the K Suite folder. The `.csv` should be about 30 seconds long, with `test/number` and `test/wave`. Then run it again and pull the hub's power switch mid-run. After a restart, pull again: the second file should open and end within a second or so of the power going. Write down how much was missing.

## The log

Plug in USB and run this on the laptop:

```bash
adb logcat -d -s KDash:V AndroidRuntime:E > kdash-first-run.txt
```

It keeps K Dash's own errors and any app crash. Send it with your notes. The full log (`adb logcat -d`) holds the robot's Wi-Fi password, so never post that one anywhere.

When you're done, delete `DashFirstRun.java` or keep it, and before any match check that K Dash is off. `K Dash on/off` is a switch, so running it can also turn K Dash on: press Init and read the screen. It must say `K Dash is OFF`. If it says ON, press Start, then check that it says OFF.
