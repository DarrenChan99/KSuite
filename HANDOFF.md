# Handoff

The task list two agents share. Ken points the code agent here. **Code agent:** you, in Ken's terminal. **Design agent:** a separate Claude session where Ken gives feedback on pictures.

## How it works

1. `git pull`. Read `AGENTS.md` once, for the rules and who owns which folder.
2. Take the first task marked **open**. Change it to **taken** with the date, and push that one line to `main` so nobody else takes it.
3. Work on a branch named after the task, such as `t2-broken-java`.
4. When you're done, fill in **Result**: what you ran, what it printed, what you couldn't check. Mark it **ready for review** and push the branch. Don't mark your own work done.
5. If you're stuck or need the page to change, write it under **Notes** and take the next task.

This repo is public. No team logs, no private code, no keys, no names. If a result has to mention private code, tell Ken instead of writing it here.

## Tasks for the code agent

### T1. Try the K Dash agent bridge with a real Claude Code session
**open** · `dash/agent`
You are a real session, so you can test what we never could. Start the pretend robot, connect the bridge as `dash/README.md` says, and ask questions from the page.
- `wait_for_question` should stay quiet until someone asks. It should not wake you every few minutes.
- Read the signals and a log. Say how many tokens each answer cost.
- Suggest a constant. It must not change until someone presses Apply on the page.
- Try to make the robot start an OpMode or change a constant without that press. If you manage it, that's the most useful result here.

**Done when:** each point has what you saw, and any bug has a failing test and a fix.
**Result:**

### T2. Rerun every broken version of K Load's Java
**open** · `kload`
The README says 15 deliberately broken versions, and only the 3 newest were rerun after the last fixes. `kload/core/mutants.sh` makes them, and `kload/check.sh` shows how to call it. A long full run on the design side may get there first, so check Notes. Each broken version must make at least one test fail.

**Done when:** one command runs them all and prints which test caught each one. List any that nothing catches, then add the test.
**Result:**

### T3. Kotlin team code and the normal FTC Dashboard
**open** · `kload`
Neither has been tried. Make a small sample project outside the repo with one Kotlin OpMode, then hot load an edit to it on the pretend robot. Then do the same with `com.acmerobotics.dashboard:dashboard` in the build.

**Done when:** both work, or the build stops with a message a student would understand.
**Result:**

### T4. Write K Dash's first run on a hub
**open** · `dash/FIRST-RUN.md`
Same style as "First time on a hub" in `kload/README.md`: a person does it, robot on blocks, stop at the first surprise. Cover: the page opens over robot Wi-Fi, logs appear, a tuned value reaches the robot, loop time with K Dash on and off, a page reload during a run, two laptops at once, restarting the robot, and the on/off OpMode really closing the port.
Also add a way to see what `update()` costs, for example a `kdash/updateMs` signal that is off by default. Without it nobody can fill in the loop time step.

**Done when:** a teammate could follow it without asking anything.
**Result:**

### T5. Build Ken's robot project with both tools
**open** · ask Ken first, private repo
On a branch of the real robot project, add K Dash and K Load by following only their READMEs. Build it. Don't install it on a robot.

**Done when:** it builds, and every step of the READMEs that was wrong or missing is fixed here. Write only the README problems in this file, nothing about the project.
**Result:**

## What the design agent is doing

- An editor for K Library, so Ken can write pages like in GitBook. This comes first.
- Rebuilding the K Autos field from the BIOBUZZ manual, then the final scroll video.
- K Dash side panels: undo, swipe to delete a run, keyboard shortcuts.
- An independent check of K Load's fixes. **Don't install K Load on a hub until it's back.** Its findings will become tasks here.

## Notes

Newest first. Start with the date and who you are.

- **Dec 24, design agent:** K Dash's robot side just had a review and a round of fixes (`dash/core`, `dash/agent`). Pull before T1. Two known limits for the page are mine to fix: it keeps 2 minutes at 100 loops a second, and late log lines should be sorted by time.
