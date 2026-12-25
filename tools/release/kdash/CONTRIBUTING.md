# Changing KDash

Bug reports, first runs on real robots and pull requests are all welcome.

KDash is developed inside [K Suite](https://github.com/DarrenChan99/ksuite), and this repository is made from its `dash/` folder. Open your pull request here. We bring it over with your name on it, and it comes back with the next update.

## Set up

You need JDK 11 or newer, and Node 20.19, 22.12 or newer (Vite needs it, and Node 21 won't do).

```bash
(cd ui && npm install) && (cd agent && npm install) && ./check.sh
```

- The page tests need Playwright: `npm install --no-save playwright && npx playwright install chromium`.
- The check that compiles against the FTC SDK needs its jars: `bash .github/sdk-jars.sh && FTC_JARS="$PWD/build/ftc" ./check.sh`.

After a change in `ui/src`, run `npm run build` in `ui` and commit `ui/dist` too. It is in git so nobody needs Node to use KDash.

## Rules

- **A person starts the robot.** Nothing may start an OpMode by itself, and an agent may never set a constant.
- **`core/` stays plain Java 8 with no libraries.** Control Hubs can run Android 7.
- **A fix comes with a test that failed before it.**
- **A number in the docs needs a source.** If nobody measured it, write "unknown".
