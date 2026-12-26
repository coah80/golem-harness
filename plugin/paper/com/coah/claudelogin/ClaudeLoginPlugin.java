package com.coah.claudelogin;

import io.papermc.paper.network.ChannelInitializeListenerHolder;
import java.io.IOException;
import java.security.GeneralSecurityException;
import net.kyori.adventure.key.Key;
import org.bukkit.craftbukkit.CraftServer;
import org.bukkit.plugin.java.JavaPlugin;

public final class ClaudeLoginPlugin extends JavaPlugin {
    private static final Key CHANNEL_LISTENER = Key.key("claudelogin", "login");

    private Doorman doorman;

    @Override
    public void onEnable() {
        try {
            doorman = new Doorman(((CraftServer) getServer()).getServer(), getDataPath(), new Extras() { });
        } catch (IOException | GeneralSecurityException error) {
            throw new IllegalStateException("Agents cannot join", error);
        }
        ChannelInitializeListenerHolder.addListener(CHANNEL_LISTENER, channel -> doorman.greet(channel.pipeline()));
    }

    @Override
    public void onDisable() {
        ChannelInitializeListenerHolder.removeListener(CHANNEL_LISTENER);
        if (doorman != null) {
            doorman.close();
        }
    }
}
