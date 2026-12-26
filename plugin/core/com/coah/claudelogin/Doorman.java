package com.coah.claudelogin;

import com.mojang.authlib.GameProfile;
import io.netty.channel.ChannelPipeline;
import java.util.List;
import java.util.Optional;
import java.util.function.Predicate;
import net.minecraft.server.MinecraftServer;
import net.minecraft.server.players.NameAndId;
import net.minecraft.server.players.UserWhiteList;
import net.minecraft.server.players.UserWhiteListEntry;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

public final class Doorman {
    static final Logger LOGGER = LoggerFactory.getLogger("ClaudeLogin");

    final MinecraftServer server;
    private final List<Guest> guests;
    final Extras extras;
    final Packs packs = new Packs();

    public Doorman(MinecraftServer server, List<Guest> guests, Extras extras) {
        Reach.ready(LoginHandler.class);
        this.server = server;
        this.guests = List.copyOf(guests);
        this.extras = extras;
    }

    Optional<Guest> guest(Predicate<Guest> wanted) {
        return guests.stream().filter(wanted).findFirst();
    }

    void welcome(GameProfile profile) {
        NameAndId known = new NameAndId(profile);
        UserWhiteList allowed = server.getPlayerList().getWhiteList();
        if (!allowed.isWhiteListed(known)) {
            allowed.add(new UserWhiteListEntry(known));
        }
    }

    public void greet(ChannelPipeline pipeline) {
        pipeline.addBefore("packet_handler", "claude_login", new LoginHandler(this));
    }
}
