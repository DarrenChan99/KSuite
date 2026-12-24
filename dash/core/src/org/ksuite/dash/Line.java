package org.ksuite.dash;

import java.util.*;
import java.util.regex.*;

/** One log line. n is how many lines it stands for. */
final class Line {
    final long t;
    final String level, tag, text;
    final int n;

    Line(long t, String level, String tag, String text, int n) { this.t = t; this.level = level; this.tag = tag; this.text = text; this.n = n; }

    Map<String, Object> json() { return Json.obj("t", t, "level", level, "tag", tag, "text", text, "n", n); }

    static final Comparator<Line> BY_TIME = new Comparator<Line>() { public int compare(Line a, Line b) { return a.t < b.t ? -1 : a.t > b.t ? 1 : 0; } };

    private static final String IS = "[\"']?\\s*(?:value\\s*)?(?:[:=]|\\bis\\b)\\s*";
    /** A password can hold spaces, commas and brackets, so everything goes, up to the next "name=" or the end. */
    private static final Pattern PASS = Pattern.compile("(?i)((?:password|passphrase|passwd|passcode|psk|pre-?shared-?key)" + IS + ")\\S.*?(?=,\\s*[\"']?\\w+[\"']?\\s*[=:]|$)");
    /** "token: 5" is a number a team wants to see. A real token is long. */
    private static final Pattern KEY = Pattern.compile("(?i)((?:token|secret|api[_-]?key|private[_-]?key|authorization|credentials?)" + IS + "(?:bearer |basic )?[\"']?)[^\\s\"',;)\\]}]{8,}");
    private static final Pattern BARE = Pattern.compile("\\b(?:sk-[\\w-]{16,}|gh[pousr]_\\w{16,}|github_pat_\\w{16,}|AKIA[A-Z0-9]{12,}|AIza[\\w-]{20,}|xox[abpr]-[\\w-]{10,}|eyJ[\\w-]{8,}\\.[\\w-]{8,}\\.[\\w-]*)");
    private static final Pattern LOGIN = Pattern.compile("(://[^\\s/:@]*:)[^\\s/@]+@");

    /** The SDK logs the hub's Wi-Fi password. It must not reach a page, an agent or a prompt that someone pastes. */
    static String hide(String s) {
        s = PASS.matcher(s).replaceAll("$1[hidden]");
        s = KEY.matcher(s).replaceAll("$1[hidden]");
        s = BARE.matcher(s).replaceAll("[hidden]");
        return LOGIN.matcher(s).replaceAll("$1[hidden]@");
    }
}
