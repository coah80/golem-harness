package com.coah.claudelogin;

import java.util.UUID;
import net.minecraft.core.UUIDUtil;
import net.minecraft.server.players.NameAndId;

record Agent(String name, String key) {
    UUID id() {
        return UUIDUtil.createOfflinePlayerUUID(name);
    }

    NameAndId nameAndId() {
        return new NameAndId(id(), name);
    }

    boolean isCalled(String other) {
        return name.equalsIgnoreCase(other);
    }
}
