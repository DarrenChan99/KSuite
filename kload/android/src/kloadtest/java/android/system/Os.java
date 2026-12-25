package android.system;

import java.io.FileDescriptor;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;

/** Stands in for Android's system calls. Sync does nothing here: the crash tests cover that. */
public final class Os {
    public static FileDescriptor open(String path, int flags, int mode) throws ErrnoException {
        if (!Files.exists(Paths.get(path))) throw new ErrnoException("no " + path);
        return new FileDescriptor();
    }

    public static void fsync(FileDescriptor fd) throws ErrnoException {
    }

    public static void close(FileDescriptor fd) throws ErrnoException {
    }

    public static void rename(String from, String to) throws ErrnoException {
        try {
            Path a = Paths.get(from), b = Paths.get(to);
            Files.move(a, b, StandardCopyOption.ATOMIC_MOVE, StandardCopyOption.REPLACE_EXISTING);
        } catch (IOException e) {
            throw new ErrnoException(e.toString());
        }
    }
}
