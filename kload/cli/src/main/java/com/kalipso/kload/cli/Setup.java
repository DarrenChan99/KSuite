package com.kalipso.kload.cli;

import com.kalipso.kload.Bytes;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardOpenOption;
import java.security.GeneralSecurityException;
import java.util.UUID;

/**
 * Gets a laptop ready without anyone typing anything. Every debug build runs it, so the first normal
 * install already trusts the laptop it came from. That gives nobody new rights: whoever can install
 * the app can already run any code on the robot.
 */
final class Setup {
    private static final String HEADER = "# Laptops that may send code with K Load. These are public halves, so commit this file.\n"
            + "# To shut a laptop out, delete its line and do a full install.\n";
    /** Two people can add a laptop on the same day. Git then keeps both lines instead of a conflict. */
    private static final String MERGE = "kload.keys merge=union\n";

    private Setup() {
    }

    /** Returns true if it added this laptop to the list. */
    static boolean run(Path key, Path list, String name) throws IOException, GeneralSecurityException {
        Path pub = key.resolveSibling("signing.pub");
        if (!Files.exists(key)) {
            // The robot tells laptops apart by name. A random one says nothing about its owner.
            String line = KeyFile.create(key, name != null ? name : "laptop-" + UUID.randomUUID().toString().substring(0, 8));
            Files.write(pub, (line + "\n").getBytes(Bytes.UTF8));
        }
        if (!Files.exists(pub)) throw new IOException(pub + " is missing. Delete " + key + " and run this again to make a new pair");
        String line = new String(Files.readAllBytes(pub), Bytes.UTF8).trim();
        String half = line.substring(line.indexOf(' ') + 1);
        String text = Files.exists(list) ? new String(Files.readAllBytes(list), Bytes.UTF8) : "";
        for (String l : text.split("\n")) {
            if (!l.trim().startsWith("#") && l.trim().endsWith(" " + half)) return false;
        }
        Files.createDirectories(list.toAbsolutePath().getParent());
        Path rules = list.resolveSibling(".gitattributes");
        String now = Files.exists(rules) ? new String(Files.readAllBytes(rules), Bytes.UTF8) : "";
        if (!now.contains(MERGE.trim())) append(rules, now, MERGE);
        append(list, text, (text.isEmpty() ? HEADER : "") + line + "\n");
        return true;
    }

    private static void append(Path file, String now, String more) throws IOException {
        String gap = now.isEmpty() || now.endsWith("\n") ? "" : "\n";
        Files.write(file, (gap + more).getBytes(Bytes.UTF8), StandardOpenOption.CREATE, StandardOpenOption.APPEND);
    }
}
