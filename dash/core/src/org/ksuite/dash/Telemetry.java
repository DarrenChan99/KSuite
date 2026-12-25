package org.ksuite.dash;

import java.util.*;
import java.util.regex.*;

/** Turns the lines a Driver Station shows into numbers to graph and text to log. */
final class Telemetry {
    /** Signal names from telemetry, and numbers in one value. A caption that changes every loop must not use up the names put() needs. */
    private static final int NAMES = 200, NUMBERS = 8;
    /** Not part of a word or a longer number: "motor2" and "v1.2.3" keep their digits. */
    private static final Pattern NUMBER = Pattern.compile("(?<![\\w.])-?(?:\\d+(?:\\.\\d+)?|\\.\\d+)(?:[eE][-+]?\\d+)?");
    private static final Pattern LETTER = Pattern.compile("\\p{L}");

    private final Set<String> names = new HashSet<>();
    private Set<String> said = new HashSet<>();

    /** A new OpMode says its text again. */
    synchronized void reset() { said.clear(); }

    /**
     * values gets "telemetry/caption" for each number. text gets the lines with words that weren't in the last message.
     * A line is "caption : value", or with addLine(), "start | caption : value | caption : value".
     */
    synchronized void read(Iterable<String> lines, String captionSep, String itemSep, Map<String, Double> values, List<String> text) {
        Set<String> now = new HashSet<>();
        for (String line : lines) {
            if (line == null || line.trim().isEmpty()) continue;
            line = Line.hide(line); // Hide secrets before extracting numbers for graphs and recordings.
            List<String> items = new ArrayList<>();
            StringBuilder start = new StringBuilder();
            for (String part : itemSep.isEmpty() ? new String[] {line} : line.split(Pattern.quote(itemSep))) {
                if (!captionSep.isEmpty() && part.contains(captionSep)) items.add(part);
                else if (items.isEmpty()) start.append(part.trim()).append(' ');
                // A separator inside a value.
                else items.set(items.size() - 1, items.get(items.size() - 1) + itemSep + part);
            }
            if (items.isEmpty()) { say(line, line, now, text); continue; }
            for (String item : items) {
                int at = item.indexOf(captionSep);
                String caption = start + item.substring(0, at).trim(), value = item.substring(at + captionSep.length()).trim();
                List<Double> found = new ArrayList<>();
                if (value.equalsIgnoreCase("true") || value.equalsIgnoreCase("false")) found.add(value.equalsIgnoreCase("true") ? 1.0 : 0.0);
                else {
                    Matcher m = NUMBER.matcher(value);
                    while (m.find() && found.size() <= NUMBERS) found.add(Double.parseDouble(m.group()));
                    // With numbers in it, a line is news when its words change. Without, when anything changes.
                    String words = found.isEmpty() ? value : NUMBER.matcher(value).replaceAll("#");
                    if (LETTER.matcher(words).find()) say(caption + captionSep + words, caption + captionSep + value, now, text);
                }
                if (found.size() > NUMBERS) continue;
                for (int i = 0; i < found.size(); i++) {
                    String name = "telemetry/" + caption + (found.size() > 1 ? " " + (i + 1) : "");
                    for (int n = 2; values.containsKey(name); n++) name = "telemetry/" + caption + (found.size() > 1 ? " " + (i + 1) : "") + " (" + n + ")";
                    if (names.contains(name) || names.size() < NAMES && names.add(name)) values.put(name, found.get(i));
                }
            }
        }
        said = now;
    }

    private void say(String key, String line, Set<String> now, List<String> text) { if (now.add(key) && !said.contains(key)) text.add(line); }
}
