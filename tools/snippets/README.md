# Compile the Java in K Library

```bash
python3 tools/snippets/check.py
```

It takes every `java` block in `site/content/library` and `site/content/docs` and compiles it against FTC SDK 11.0.0 and 12.0.0 (with K Dash's own source for the docs), the newest release on December 24, 2026. A failure names the page and the line. It runs its own self-check first. Needs Python 3 and JDK 11 or newer. The first run downloads about 120 MB into `build/`, and checks each file's hash.

- A block with imports and a class is compiled as it is.
- A part of a class is wrapped in an OpMode. The check adds the imports and a few variables (`motor`, `power`, `target`, `speed`, `voltage`), and prints a **note** for each, because a student has to add them too.
- Compiling doesn't mean it works on a robot.
