package com.acmerobotics.dashboard.config; import java.lang.annotation.*; /** Stand-in for the real one. */ @Retention(RetentionPolicy.RUNTIME) public @interface Config { String value() default ""; }
