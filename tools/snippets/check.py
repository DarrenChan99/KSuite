#!/usr/bin/env python3
"""Compile every java block in K Library against the FTC SDK. See README.md."""
import hashlib, os, re, shutil, subprocess, sys, tempfile, zipfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
PAGES = HERE.parent.parent / "site/content/library"
DOCS = HERE.parent.parent / "site/content/docs"
# The docs call our own tools. K Dash's source, and the stand-in for FTC Dashboard's @Config that K Load's tests use.
OURS = [HERE.parent.parent / "dash/core/src", HERE.parent.parent / "dash/android/src", HERE.parent.parent / "kload/android/src/test/java"]
LIB = HERE / "build/lib"
SDKS = ["11.0.0", "12.0.0"]  # 12.0.0 is the newest on Maven Central, checked 2026-12-24
AARS = ["RobotCore", "Hardware", "FtcCommon", "RobotServer", "Vision"]
MAVEN = "https://maven-central.storage-download.googleapis.com/maven2"
SHA = {  # sha-256. A file with the wrong hash is never used.
    "android.jar": "6eb4a8049ff343cace89469441215ee14a1ee90295059729ece51821c078248d",
    "RobotCore-11.0.0": "27561eec9519ef3738299a4fc082f357da750cf8e424eb7e9b1b8f16e1ac1074",
    "Hardware-11.0.0": "93b26e0b5dd88f2485273a766b17d74516624047eb52c85665bec0598773457e",
    "FtcCommon-11.0.0": "f60d92200b1fc73fe145e8300b5b04a52e1f9d9100f6945aba95ff68681076ff",
    "RobotServer-11.0.0": "1af42a2f6cadac040234024e59c130b3d5e41ac12a259e6c92b258c5708ba149",
    "Vision-11.0.0": "9506b74e6b00ae1feb796af5f5697192cf6d69341efa78c6f082eabb00c9885d",
    "RobotCore-12.0.0": "9962d23f3c17de03f93ae7509ddab7a92fdccd9acdcf9d7bf9d3de0b5f0ee3eb",
    "Hardware-12.0.0": "aac18059bb25bcd839c2ecd58b1cd3a320a9deec7515ab1182fc0b02b9b19613",
    "FtcCommon-12.0.0": "9a59782b3c1e25d627134b65314a8f5ed1b97e8cc3a711269e86a0d5fbc7da2a",
    "RobotServer-12.0.0": "3db66b7977c949f134a7c5e1cd62cd2321ee0684ea3db02d5a4f24b13a60ae26",
    "Vision-12.0.0": "96a2a8d0c1071612d1656dcf6e90dafc3863ec1f31a5017152e2f66725a536f4",
}
# Names a fragment may use without declaring them. Each one used is reported.
STUBS = {"motor": "DcMotorEx motor", "power": "double power", "target": "double target",
         "speed": "double speed", "voltage": "double voltage",
         "portal": "org.firstinspires.ftc.vision.VisionPortal portal"}


def get(name, sha, url):
    path = LIB / name
    if not (path.exists() and hashlib.sha256(path.read_bytes()).hexdigest() == sha):
        # curl, like kload/check.sh: Python from python.org on a Mac has no certificates of its own.
        data = subprocess.run(['curl', '-fsSL', url], check=True, stdout=subprocess.PIPE).stdout
        if hashlib.sha256(data).hexdigest() != sha:
            sys.exit(f"Wrong hash for {name} from {url}")
        path.write_bytes(data)
    return path


def classpath(v):
    jars = [get("android.jar", SHA["android.jar"], f"{MAVEN}/org/robolectric/android-all/7.1.0_r7-robolectric-r1/android-all-7.1.0_r7-robolectric-r1.jar")]
    for a in AARS:
        aar = get(f"{a}-{v}.aar", SHA[f"{a}-{v}"], f"{MAVEN}/org/firstinspires/ftc/{a}/{v}/{a}-{v}.aar")
        jar = LIB / f"{a}-{v}.jar"
        with zipfile.ZipFile(aar) as z:
            jar.write_bytes(z.read("classes.jar"))
        jars.append(jar)
    return jars


def index(jars):
    """Simple class name -> full name, SDK classes only."""
    found = {n: f"java.util.{n}" for n in ("ArrayList", "Arrays", "HashMap", "List", "Locale", "Map")}
    rank = ["com/qualcomm/robotcore/", "com/qualcomm/hardware/", "org/firstinspires/ftc/robotcore/external/", "com/qualcomm/", "org/firstinspires/"]
    best = {}
    for jar in jars[1:]:
        for n in zipfile.ZipFile(jar).namelist():
            r = next((i for i, p in enumerate(rank) if n.startswith(p)), None)
            if r is None or not n.endswith(".class") or "$" in n:
                continue
            simple = n[:-6].rsplit("/", 1)[1]
            if simple not in best or (r, len(n)) < best[simple][0]:
                best[simple] = ((r, len(n)), n[:-6].replace("/", "."))
    found.update({k: v[1] for k, v in best.items()})
    found.update(KDash="org.ksuite.dash.KDash", KTune="org.ksuite.dash.KTune", KDashCamera="org.ksuite.dash.ftc.KDashCamera", Config="com.acmerobotics.dashboard.config.Config")
    return found


def blocks(root):
    """(page, line number of the first code line, code) for each java block."""
    for page in sorted(root.rglob("*.mdx")):
        lines = page.read_text(encoding="utf-8").split("\n")
        i = 0
        while i < len(lines):
            m = re.match(r"(\s*)(`{3,}|~{3,})\s*([\w+-]*)", lines[i])
            i += 1
            if not m:
                continue
            indent, fence, lang = m.groups()
            start, body = i, []
            while i < len(lines) and not lines[i].strip().startswith(fence):
                body.append(lines[i][len(indent):] if lines[i].startswith(indent) else lines[i].lstrip())
                i += 1
            i += 1
            if lang.lower() == "java":
                yield page, start + 1, "\n".join(body)


def bare(code):
    """The code with comments and strings blanked, keeping line numbers."""
    return re.sub(r'//[^\n]*|/\*.*?\*/|"(\\.|[^"\\\n])*"|\'(\\.|[^\'\\\n])*\'',
                  lambda m: "\n" * m.group().count("\n") + " ", code, flags=re.S)


def top_types(code):
    depth, out = 0, []
    for part in re.split(r"([{}])", bare(code)):
        if part == "{":
            depth += 1
        elif part == "}":
            depth -= 1
        elif depth == 0:
            out += re.findall(r"(?<![.\w])(?:class|interface|enum)\s+(\w+)", part)
    return out


def wrappings(code, names):
    """(source, file name, lines added above the snippet, notes) for each way the block could be meant."""
    plain = bare(code)
    types = top_types(code)
    declared = set(re.findall(r"(?<![.\w])(?:class|interface|enum)\s+(\w+)", plain))
    has_imports = re.search(r"^\s*(import|package)\s", plain, re.M)
    public = re.search(r"public\s+(?:(?:abstract|final)\s+)?(?:class|interface|enum)\s+(\w+)", plain)
    if types and has_imports:  # a whole file: compile it as it is
        return [(code, (public.group(1) if public else types[0]) + ".java", 0, [])]
    used = sorted({n for n in re.findall(r"(?<![.\w])[A-Z]\w*", plain) if n in names and n not in declared})
    own = set(re.findall(r"(?<![.\w])import\s+[\w.]+\.(\w+)\s*;", plain))
    imports = [f"import {names[n]};" for n in used if n not in own]
    notes = [f"needs `{line}` (the check added it)" for line in imports]
    if types:  # classes without imports
        return [("\n".join(imports + [code]), (public.group(1) if public else types[0]) + ".java", len(imports), notes)]
    kept = [l for l in code.split("\n") if re.match(r"\s*import\s", l)]
    body = "\n".join("" if l in kept else l for l in code.split("\n"))  # blank, so lines keep their numbers
    stubs = [s for s in STUBS if re.search(rf"(?<![.\w]){s}(?!\w)", plain)
             and not re.search(rf"(?<![.\w])(?!return\b)[\w\]>]+\s+(?:\w+\s*(?:=[^,;]*)?,\s*)*{s}\b\s*[=;,)]", plain)]
    if stubs:
        notes.append("assumes you already have: " + ", ".join(STUBS[s] for s in stubs))
    base = "" if "DcMotorEx" in used else "import com.qualcomm.robotcore.hardware.DcMotorEx;"
    head = imports + kept + [base, "import com.qualcomm.robotcore.eventloop.opmode.LinearOpMode;",
                             "abstract class Base extends LinearOpMode {",
                             " ".join(f"{d};" for d in STUBS.values()) + " public void runOpMode() throws InterruptedException {}",
                             "}"]
    out = []
    for open_, close in (("public void runOpMode() throws InterruptedException {", "}}"), ("", "}")):  # statements, then members
        lines = head + ["class Snippet extends Base {" + open_]
        out.append(("\n".join(lines + [body, close]), "Snippet.java", len(lines), notes))
    return out


def javac(source, name, jars):
    with tempfile.TemporaryDirectory() as tmp:
        (Path(tmp) / name).write_text(source, encoding="utf-8")
        r = subprocess.run(["javac", "-J-Duser.language=en", "-encoding", "utf-8", "--release", "8", "-proc:none", "-Xlint:-options", "-Xlint:deprecation",
                            "-classpath", os.pathsep.join(map(str, jars)), "-sourcepath", os.pathsep.join(map(str, OURS)), "-implicit:none", "-d", tmp, str(Path(tmp) / name)],
                           capture_output=True, text=True)
    found = []  # [line, "error" or "warning", message]
    for line in r.stderr.split("\n"):
        m = re.match(r".*\.java:(\d+): (error|warning): (.*)", line)
        if m:
            found.append([int(m[1]), m[2], m[3]])
        elif found and re.match(r"\s+(symbol|location):", line):
            found[-1][2] += "; " + " ".join(line.split())
    if r.returncode and not any(f[1] == "error" for f in found):
        found.append([0, "error", r.stderr.strip()])
    return r.returncode == 0, found


def check(root, version):
    """[(page, line, "FAIL" or "note", text)], number of blocks."""
    jars = classpath(version)
    names = index(jars)
    out, count = [], 0
    for page, first, code in blocks(root):
        count += 1
        tries = []
        for source, name, above, notes in wrappings(code, names):
            ok, found = javac(source, name, jars)
            tries.append((not ok, sum(f[1] == "error" for f in found), len(tries), found, above, notes))
            if ok:
                break
        _, _, _, found, above, notes = min(tries)
        rel = page.relative_to(root).as_posix()
        for line, kind, text in found:
            out.append((rel, first + max(0, line - above - 1), "FAIL" if kind == "error" else "note", text))
        out += [(rel, first, "note", n) for n in notes]
    return out, count


def selftest():
    page = """# t

```java
double volts = 12;
motor.setPower(Range.clip(volts, -1, 1));
```

<Write about="x">
  ```java
  int ok = 1;
  int broken = "no";
  ```
</Write>

```java
public void f() { motor.setPower(mtor); }
```

```java
import com.qualcomm.robotcore.hardware.DcMotor;
public class Whole { void f(DcMotor m) { m.setPower(Range.clip(1, 0, 1)); } }
```
"""
    with tempfile.TemporaryDirectory() as tmp:
        (Path(tmp) / "t.mdx").write_text(page, encoding="utf-8")
        out, count = check(Path(tmp), SDKS[0])
    fails = [(line, text) for _, line, kind, text in out if kind == "FAIL"]
    assert count == 4, count
    assert [line for line, _ in fails] == [11, 16, 21], fails
    assert any(line == 4 and "import com.qualcomm.robotcore.util.Range;" in t for _, line, _, t in out), out
    assert not any(line in (4, 5) for line, _ in fails), fails
    print("self-check ok: broken snippets fail at the right lines, a missing import is noted")


def main():
    if not shutil.which("javac"):
        sys.exit("javac not found. Install JDK 11 or newer.")
    LIB.mkdir(parents=True, exist_ok=True)
    selftest()
    bad = 0
    for v in SDKS:
        for root in (PAGES, DOCS):
            out, count = check(root, v)
            fails = sum(kind == "FAIL" for _, _, kind, _ in out)
            bad += fails
            print(f"\n== FTC SDK {v}, {root.name}: {count} java blocks, {fails} errors")
            for page, line, kind, text in out:
                print(f"{kind}  site/content/{root.name}/{page}:{line}  {text}")
    print("\nALL COMPILE. Compiling is not the same as working on a robot." if not bad else "\nSOMETHING FAILED")
    sys.exit(1 if bad else 0)


main()
