package com.coah.claudelogin;

import java.lang.reflect.Constructor;
import java.lang.reflect.Field;
import java.lang.reflect.Method;
import java.util.Arrays;

public final class Reach {
    private Reach() {
    }

    public static Field field(Class<?> owner, String name) {
        try {
            Field field = owner.getDeclaredField(name);
            field.setAccessible(true);
            return field;
        } catch (NoSuchFieldException error) {
            throw changed(owner, error);
        }
    }

    public static Method method(Class<?> owner, String name, Class<?>... takes) {
        try {
            Method method = owner.getDeclaredMethod(name, takes);
            method.setAccessible(true);
            return method;
        } catch (NoSuchMethodException error) {
            throw changed(owner, error);
        }
    }

    static Method either(Class<?> owner, String now, String before, Class<?>... takes) {
        boolean isNow = Arrays.stream(owner.getDeclaredMethods()).anyMatch(method -> method.getName().equals(now));
        return method(owner, isNow ? now : before, takes);
    }

    static void ready(Class<?>... parts) {
        for (Class<?> part : parts) {
            try {
                Class.forName(part.getName(), true, part.getClassLoader());
            } catch (ClassNotFoundException error) {
                throw new IllegalStateException(error);
            }
        }
    }

    static <T> Constructor<T> maker(Class<T> owner, Class<?>... takes) {
        try {
            Constructor<T> maker = owner.getDeclaredConstructor(takes);
            maker.setAccessible(true);
            return maker;
        } catch (NoSuchMethodException error) {
            throw changed(owner, error);
        }
    }

    private static IllegalStateException changed(Class<?> owner, Exception error) {
        return new IllegalStateException("This server version changed " + owner.getSimpleName(), error);
    }
}
