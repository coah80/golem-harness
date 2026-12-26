package com.coah.claudelogin;

import io.netty.channel.ChannelPipeline;
import java.io.IOException;
import java.io.Reader;
import java.io.UncheckedIOException;
import java.io.Writer;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Properties;
import net.minecraft.server.MinecraftServer;

public final class Entrance {
    private static final String FILE = "claudelogin.properties";
    private static Doorman doorman;

    private Entrance() {
    }

    public static void open(MinecraftServer server) {
        Guest claude = claude(ModLoader.settingsFolder().resolve(FILE));
        if (!claude.hasUsableKey()) {
            Doorman.LOGGER.error("The key in config/{} needs at least {} characters", FILE, Guest.MIN_KEY_LENGTH);
            return;
        }
        try {
            doorman = new Doorman(server, List.of(claude), new ModExtras(server, new ModLoader()));
        } catch (IllegalStateException | LinkageError error) {
            Doorman.LOGGER.error("Claude cannot join this server version", error);
        }
    }

    public static void greet(ChannelPipeline pipeline) {
        if (doorman != null) {
            doorman.greet(pipeline);
        }
    }

    private static Guest claude(Path file) {
        Properties written = new Properties();
        try {
            if (Files.exists(file)) {
                try (Reader reader = Files.newBufferedReader(file)) {
                    written.load(reader);
                }
            } else {
                Files.createDirectories(file.getParent());
                try (Writer writer = Files.newBufferedWriter(file)) {
                    writer.write("key=\nskin.value=\nskin.signature=\n");
                }
            }
        } catch (IOException error) {
            throw new UncheckedIOException(error);
        }
        return Guest.named(
            Guest.CLAUDE,
            written.getProperty("key", ""),
            written.getProperty("skin.value", ""),
            written.getProperty("skin.signature", "")
        );
    }
}
