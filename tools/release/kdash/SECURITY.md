# Security

KDash can start OpModes and change constants, so it matters who can reach it. **Found a way around a limit below? Please don't open a public issue.** Use **Report a vulnerability** on this repository's [Security tab](https://github.com/DarrenChan99/KDash/security).

## How it is meant to work

- Anyone on the robot's Wi-Fi who opens the page can use it. There is no login. Change the Wi-Fi password.
- An AI agent can read and suggest. The robot refuses it if it tries to set a constant or start an OpMode.
- Your agent only takes questions typed with its 6-digit code, so other pages on the Wi-Fi can't talk to it. It looks for a robot only after you ask it for KDash, on this laptop and then at `192.168.43.1`. The code travels unencrypted through the robot, so it does not protect you from a fake robot or from someone recording the Wi-Fi.
- Passwords and long keys in the log are replaced with `[hidden]` before a line leaves the hub. This goes by words like "password", so it can't catch every secret.
