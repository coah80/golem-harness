package com.coah.claudelogin;

import com.google.common.collect.ImmutableMultimap;
import com.mojang.authlib.GameProfile;
import com.mojang.authlib.properties.Property;
import com.mojang.authlib.properties.PropertyMap;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import net.minecraft.core.UUIDUtil;

public record Guest(String key, GameProfile profile) {
    static final String CLAUDE = "Claude";
    static final int MIN_KEY_LENGTH = 32;

    public static Guest named(String name, String key, String skin, String signature) {
        PropertyMap looks = skin.isEmpty() || signature.isEmpty()
            ? PropertyMap.EMPTY
            : new PropertyMap(ImmutableMultimap.of("textures", new Property("textures", skin, signature)));
        return new Guest(key, new GameProfile(UUIDUtil.createOfflinePlayerUUID(name), name, looks));
    }

    boolean hasUsableKey() {
        return key.length() >= MIN_KEY_LENGTH;
    }

    boolean opensWith(String offered) {
        return MessageDigest.isEqual(key.getBytes(StandardCharsets.UTF_8), offered.getBytes(StandardCharsets.UTF_8));
    }

    boolean isCalled(String name) {
        return profile.name().equalsIgnoreCase(name);
    }
}
