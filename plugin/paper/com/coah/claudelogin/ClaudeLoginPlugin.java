package com.coah.claudelogin;

import io.papermc.paper.network.ChannelInitializeListenerHolder;
import net.kyori.adventure.key.Key;
import org.bukkit.craftbukkit.CraftServer;
import org.bukkit.plugin.java.JavaPlugin;

public final class ClaudeLoginPlugin extends JavaPlugin {
    private static final Key CHANNEL_LISTENER = Key.key("claudelogin", "login");

    @Override
    public void onEnable() {
        saveDefaultConfig();
        Settings settings = new Settings(
            getConfig().getString("key", ""),
            getConfig().getString("skin.value", ""),
            getConfig().getString("skin.signature", "")
        );
        if (!settings.isUsable()) {
            getLogger().severe("The key in config.yml needs at least " + Settings.MIN_KEY_LENGTH + " characters");
            getServer().getPluginManager().disablePlugin(this);
            return;
        }
        Doorman doorman = new Doorman(((CraftServer) getServer()).getServer(), settings, new Extras() { });
        ChannelInitializeListenerHolder.addListener(CHANNEL_LISTENER, channel -> doorman.greet(channel.pipeline()));
    }

    @Override
    public void onDisable() {
        ChannelInitializeListenerHolder.removeListener(CHANNEL_LISTENER);
    }
}
