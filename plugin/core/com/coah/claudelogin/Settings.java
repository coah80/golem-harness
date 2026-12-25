package com.coah.claudelogin;

import com.google.common.collect.ImmutableMultimap;
import com.mojang.authlib.GameProfile;
import com.mojang.authlib.properties.Property;
import com.mojang.authlib.properties.PropertyMap;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import net.minecraft.core.UUIDUtil;

public record Settings(String key, String skin, String signature) {
    static final String NAME = "Claude";
    static final int MIN_KEY_LENGTH = 32;

    boolean isUsable() {
        return key.length() >= MIN_KEY_LENGTH;
    }

    boolean opens(String offered) {
        return MessageDigest.isEqual(key.getBytes(StandardCharsets.UTF_8), offered.getBytes(StandardCharsets.UTF_8));
    }

    GameProfile claude() {
        PropertyMap looks = skin.isEmpty() || signature.isEmpty()
            ? PropertyMap.EMPTY
            : new PropertyMap(ImmutableMultimap.of("textures", new Property("textures", skin, signature)));
        return new GameProfile(UUIDUtil.createOfflinePlayerUUID(NAME), NAME, looks);
    }
}
