package com.coah.claudelogin;

import com.mojang.authlib.GameProfile;
import io.netty.channel.ChannelPipeline;
import net.minecraft.server.MinecraftServer;
import net.minecraft.server.players.NameAndId;
import net.minecraft.server.players.UserWhiteList;
import net.minecraft.server.players.UserWhiteListEntry;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

public final class Doorman {
    static final Logger LOGGER = LoggerFactory.getLogger("ClaudeLogin");

    final MinecraftServer server;
    final Settings settings;
    final Extras extras;
    final GameProfile claude;
    final Packs packs = new Packs();

    public Doorman(MinecraftServer server, Settings settings, Extras extras) {
        Reach.ready(LoginHandler.class);
        this.server = server;
        this.settings = settings;
        this.extras = extras;
        this.claude = settings.claude();
    }

    void welcome() {
        NameAndId known = new NameAndId(claude);
        UserWhiteList guests = server.getPlayerList().getWhiteList();
        if (!guests.isWhiteListed(known)) {
            guests.add(new UserWhiteListEntry(known));
        }
    }

    public void greet(ChannelPipeline pipeline) {
        pipeline.addBefore("packet_handler", "claude_login", new LoginHandler(this));
    }
}
