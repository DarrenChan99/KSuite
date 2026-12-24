package org.ksuite.dash;

import java.util.*;

/** The first message to a page, written piece by piece while it goes out. In one piece it would need megabytes at once, and pages waiting for it. */
final class Hello implements Iterator<String> {
    private static final int LINES = 200, FRAMES = 300;
    private final Map<String, Object> head;
    private final List<Line> logs;
    private final List<Frame> past;
    private int step, at;

    Hello(Map<String, Object> head, List<Line> logs, List<Frame> past) { this.head = head; this.logs = logs; this.past = past; }

    @Override public boolean hasNext() { return step < 3; }

    @Override public String next() {
        StringBuilder b = new StringBuilder();
        if (step == 0) { Json.write(b, head); b.setLength(b.length() - 1); b.append(",\"logs\":["); step++; }
        else if (step == 1) {
            for (int end = Math.min(logs.size(), at + LINES); at < end; at++) { if (at > 0) b.append(','); Json.write(b, logs.get(at).json()); }
            if (at == logs.size()) { b.append("],\"f\":["); at = 0; step++; }
        } else {
            for (int end = Math.min(past.size(), at + FRAMES); at < end; at++) { if (at > 0) b.append(','); past.get(at).write(b); }
            if (at == past.size()) { b.append("]}"); step++; }
        }
        return b.toString();
    }

    @Override public void remove() { throw new UnsupportedOperationException(); }
}
