package com.coah.claudelogin;

import io.netty.channel.ChannelPipeline;
import java.io.IOException;
import java.security.GeneralSecurityException;
import net.minecraft.server.MinecraftServer;

public final class Entrance {
    private static Doorman doorman;

    private Entrance() {
    }

    public static void open(MinecraftServer server) {
        try {
            doorman = new Doorman(server, ModLoader.settingsFolder().resolve("claudelogin"), new ModExtras(server, new ModLoader()));
        } catch (IOException | GeneralSecurityException | IllegalStateException | LinkageError error) {
            Doorman.LOGGER.error("Agents cannot join", error);
        }
    }

    public static void greet(ChannelPipeline pipeline) {
        if (doorman != null) {
            doorman.greet(pipeline);
        }
    }
}
