# K Library fact check

December 24, 2026, by an agent that didn't write the pages. No robot was involved. "Can't check" means the number comes from team logs or the private robot code. Pages stay draft. The six older pages and everything inside `<Write>` blocks were not edited.

## Pages

| Page | Checked | Wrong | Can't check |
| --- | --- | --- | --- |
| battery (new) | Three formulas, redone by hand [S4]. Figure sums against a simulation (`scripts/concepts.test.mjs`). Code against SDK 11.0.0 and 12.0.0 [S1] | Fixed: a failed voltage read returns 0, so the code sent full power [S1]. Fixed: "power 0.5 is half the battery" is only true in `RUN_WITHOUT_ENCODER` [S2]. Fixed: "the voltage you tuned at" now says 12 V | Whether it matches a real tired battery |
| loop-time (new) | v × Δt and units. AUTO bulk caching [S1, S3]. Code compiles. Figure drawing logic | Fixed: the code comment now says to start the timer after `waitForStart()`, or the slowest loop includes the wait. Open: the bulk read line in the `<Write>` block, fix 1 below | Our loop time (not on the page) |
| two-guesses (new) | K, x and the combined spread, by hand and by multiplying the two curves in the test. Kalman wording [S5]. 3-spread warning (0.27% by chance) | Nothing plainly wrong. See fix 2 | Spreads are stated as examples |
| lucky (new) | (1 − p)^n. All four table rows: 5, 14, 29, 59 give 3.1%, 4.4%, 4.7%, 4.8%, and one run fewer is over 5% | Fixed: the chart's axis said "chance it's luck". It shows the chance all runs are clean if nothing was fixed, which is not the same. Fixed: added that runs must be independent | Nothing |
| pid | Both formulas, the leftover error derived by hand. Diagram and step response sums | Nothing | Nothing beyond the flywheel numbers |
| flywheel | Feedforward formula. Code compiles. Plain least squares on the 65 points in `lib/flywheel-run.json` gives kS 0.160, kV 0.0131, near both fits on the page. Front matter matches the table | Code, fix 3 | Error table, 0.89 and 1.02 RPS, 1,354 and 1,334 ms, the second fit's exact 0.163 and 0.0129 |
| odometry | 17 mm per meter per degree. Arc equations. 0.5% of 3.6 m = 18 mm. Settings the OctoQuad driver takes: counts per mm, center offset, heading scale, no track width [S1] | Wording, fix 4 | Heading 2.0 to 2.7 degrees, 257 s, 3 mm |
| camera | z = fs/p and its slope. Figure arithmetic. 3.25 in. tags in manual section 9.9 [S6] | Wording, fix 5 | All camera log numbers, the limits in the robot code, heading being off |
| sensors | A failed IMU read gives an identity orientation, so 0 degrees, with only a log warning that starts "Failed to retrieve valid quaternion" [S1] | Formula and missing advice, fix 6 | The December 11 and 21 log numbers |
| five-checks | Table against the figure and against the flywheel numbers | Nothing | `FlywheelTuner` and its COMPARE rows |
| lib/ideas.json | Terms: PnP, system identification, iterative learning, motion profiling, EPA [S7] | Wording, fix 7. EPA's source covers FRC only, which its "needs" line already flags | Whether the logs it asks for exist |
| figure captions (`concepts.tsx`, `figures.tsx`) | Each caption against the code that draws it. The 0.05 RPS "holds the target" cutoff | Only the lucky axis above | "Kalipso has it turned off for now" |

## Suggested fixes (not made)

1. **loop-time:** "A bulk read gets every sensor on that hub in one command, except I2C" follows Game Manual 0 [S3], but the SDK's bulk reply holds only encoders, velocities, motor status, digital and analog inputs [S1]. Battery voltage and motor current are separate commands. Suggest: "A bulk read gets the hub's encoders, velocities, digital and analog inputs in one command. I2C, battery voltage and motor current aren't in it."
2. **two-guesses, step 4:** "Use how far off it ends" doesn't say how to make a spread. Suggest: "Note how far off it ends along one direction each time. The root mean square of those is the spread for a path that long."
3. **flywheel code:** same failed-read problem as battery: add `if (voltage <= 0) voltage = 12;`. Also say the motor must be in `RUN_WITHOUT_ENCODER` [S2], and that `speed` is `getVelocity()` divided by the encoder's ticks per motor turn.
4. **odometry, table:** "A fixed shift" for pod offset is fixed on the robot, but on the field it turns with the heading. Suggest: "A shift that turns with the robot. It doesn't grow". The arc equations give Δx and Δy in the robot's frame at the start of the step, which is worth saying.
5. **camera, `<Write>` block:** "The 5 degree limit on heading" can be read as the 3 degree spread or the 5 degrees/s speed limit just before it. Name which one.
6. **sensors:** the rule `|θt − θt−1| > ωmax Δt` rejects good readings when heading crosses ±180°. Wrap the difference to ±180° first. It also can't catch a jump to 0 from near 0. A better check for the IMU: `getAcquisitionTime() == 0` on the returned angles means the read failed [S1].
7. **ideas.json:** "Why does a jump in the target always leave an error?" A step leaves an error for a while, not for ever. Suggest: "Why can't the robot keep up with a jump in the target?"

Also: the top of `lib/physics.ts` names `scripts/figures.test.mjs`, which isn't there.

## Sources

- S1: FTC SDK 12.0.0 sources, [Hardware](https://repo1.maven.org/maven2/org/firstinspires/ftc/Hardware/12.0.0/Hardware-12.0.0-sources.jar) and [RobotCore](https://repo1.maven.org/maven2/org/firstinspires/ftc/RobotCore/12.0.0/RobotCore-12.0.0-sources.jar): `LynxVoltageSensor`, `LynxModule`, `LynxGetBulkInputDataResponse`, `QuaternionBasedImuHelper`, `Quaternion`, `OctoQuad`
- S2: [FTC Docs, motor modes](https://ftc-docs.firstinspires.org/tech_tips/tech-tips/tech-tip-motor-modes/tech-tip-motor-modes.html)
- S3: [Game Manual 0, bulk reads](https://gm0.org/en/latest/docs/software/tutorials/bulk-reads.html)
- S4: worked from the page's own model: applied power = sent power × V / 12
- S5: [kalmanfilter.net, one dimension](https://www.kalmanfilter.net/kalman1d.html)
- S6: [BIOBUZZ competition manual](https://ftc-resources.firstinspires.org/ftc/game/cm-html), section 9.9
- S7: [Statbotics, EPA](https://www.statbotics.io/blog/intro)
