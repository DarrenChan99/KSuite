package com.kalipso.kload.cli;

import static org.junit.Assert.*;

import com.kalipso.kload.*;
import java.io.*;
import java.nio.file.*;
import java.util.*;
import org.junit.*;
import org.junit.rules.TemporaryFolder;

/** A laptop gets ready by itself, and the private half never leaves its home folder. */
public class SetupTest {
    @Rule
    public final TemporaryFolder tmp = new TemporaryFolder();
    private Path list;

    @Before
    public void start() {
        list = tmp.getRoot().toPath().resolve("repo/assets/kload.keys");
    }

    private Path key(String laptop) {
        return tmp.getRoot().toPath().resolve(laptop + "/.kload/signing.key");
    }

    private String text(Path p) throws IOException {
        return new String(Files.readAllBytes(p), "UTF-8");
    }

    private boolean trusted(String laptop) throws Exception {
        byte[] raw = Bundle.sign(1, Bytes.sha256(new byte[1]), "", Collections.singletonMap("code.jar", new byte[9]), KeyFile.read(key(laptop)));
        try {
            Bundle.open(raw, Keys.parse(text(list)));
            return true;
        } catch (Refused e) {
            assertTrue(e.getMessage(), e.getMessage().contains("does not trust this laptop"));
            return false;
        }
    }

    @Test
    public void twoLaptopsGetReadyByThemselves() throws Exception {
        assertTrue(Setup.run(key("a"), list, null));
        assertTrue(trusted("a"));
        String one = text(list);
        assertFalse("a second build changes nothing", Setup.run(key("a"), list, null));
        assertEquals(one, text(list));
        assertTrue(Setup.run(key("b"), list, null));
        assertTrue(trusted("a") && trusted("b"));
        assertFalse(text(list).contains(text(key("a"))));
        assertFalse("nothing about the owner", text(list).contains(System.getProperty("user.name") + " "));
    }

    @Test
    public void anotherRepoGetsTheSameLaptop() throws Exception {
        Setup.run(key("a"), list, null);
        list = tmp.getRoot().toPath().resolve("other/assets/kload.keys");
        assertTrue(Setup.run(key("a"), list, null));
        assertTrue(trusted("a"));
    }

    @Test
    public void aListWithoutALastNewlineStaysReadable() throws Exception {
        Setup.run(key("a"), list, null);
        Files.write(list, text(list).trim().getBytes("UTF-8"));
        Setup.run(key("b"), list, null);
        assertTrue(trusted("a") && trusted("b"));
    }

    @Test
    public void aRemovedLaptopIsOut() throws Exception {
        Setup.run(key("a"), list, null);
        String line = text(key("a").resolveSibling("signing.pub"));
        Setup.run(key("b"), list, null);
        Files.write(list, text(list).replace(line, "").getBytes("UTF-8"));
        assertTrue(trusted("b"));
        assertFalse(trusted("a"));
    }

    @Test
    public void newLinesNeedNoFullInstallButOtherAssetsDo() throws Exception {
        Setup.run(key("a"), list, null);
        List<Path> assets = Collections.singletonList(list.getParent());
        String before = Pack.fingerprint(assets);
        Setup.run(key("b"), list, null);
        assertEquals(before, Pack.fingerprint(assets));
        Files.write(list.resolveSibling("model.bin"), new byte[3]);
        assertNotEquals(before, Pack.fingerprint(assets));
    }

    @Test
    public void gitKeepsBothWhenTwoPeopleAddALaptop() throws Exception {
        Path repo = tmp.getRoot().toPath().resolve("repo");
        Files.createDirectories(repo);
        git(repo, "init", "-q", "-b", "main");
        Setup.run(key("a"), list, null);
        save(repo);
        git(repo, "checkout", "-q", "-b", "other");
        Setup.run(key("b"), list, null);
        save(repo);
        git(repo, "checkout", "-q", "main");
        Setup.run(key("c"), list, null);
        save(repo);
        git(repo, "-c", "user.name=t", "-c", "user.email=t@t", "merge", "-q", "--no-edit", "other");
        assertTrue(trusted("a") && trusted("b") && trusted("c"));
    }

    private static void save(Path repo) throws Exception {
        git(repo, "add", "-A");
        git(repo, "-c", "user.name=t", "-c", "user.email=t@t", "commit", "-q", "-m", "x");
    }

    private static void git(Path repo, String... args) throws Exception {
        List<String> cmd = new ArrayList<>(Arrays.asList("git", "-C", repo.toString(), "-c", "commit.gpgsign=false"));
        cmd.addAll(Arrays.asList(args));
        Process p = new ProcessBuilder(cmd).redirectErrorStream(true).start();
        String out = new String(p.getInputStream().readAllBytes(), "UTF-8");
        assertEquals(out, 0, p.waitFor());
    }
}
