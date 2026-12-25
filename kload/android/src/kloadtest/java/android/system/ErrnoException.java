package android.system;

/** Stands in for Android's class. */
public final class ErrnoException extends Exception {
    public ErrnoException(String message) {
        super(message);
    }
}
