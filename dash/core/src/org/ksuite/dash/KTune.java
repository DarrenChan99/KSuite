package org.ksuite.dash;

import java.lang.annotation.*;

/** Put this on a class. Its public static non-final fields can then be changed live from K Dash. FTC Dashboard's @Config and Panels' @Configurable work the same way, so you don't need both. */
@Retention(RetentionPolicy.RUNTIME)
@Target(ElementType.TYPE)
public @interface KTune {
    /** Name shown in the Tune panel. Defaults to the class name. */
    String value() default "";
}
