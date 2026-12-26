package com.coah.claudelogin;

import io.netty.channel.Channel;
import io.netty.channel.ChannelPipeline;
import io.netty.handler.ssl.SslContext;
import java.io.IOException;
import java.nio.file.Path;
import java.security.GeneralSecurityException;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.TimeUnit;
import net.minecraft.network.Connection;
import net.minecraft.network.chat.Component;
import net.minecraft.server.MinecraftServer;
import net.minecraft.server.network.ServerCommonPacketListenerImpl;
import net.minecraft.server.players.PlayerList;
import net.minecraft.server.players.UserWhiteList;
import net.minecraft.server.players.UserWhiteListEntry;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

public final class Doorman implements AutoCloseable {
    static final Logger LOGGER = LoggerFactory.getLogger("ClaudeLogin");
    private static final int LOOK_EVERY_SECONDS = 5;
    private static final int CONNECTIONS_PER_AGENT = 6;
    static final Component OFF_THE_LIST = Component.literal("You are no longer on this server's list of agents");

    final MinecraftServer server;
    final Extras extras;
    final AgentList agents;
    final Packs packs = new Packs();
    private final SslContext tls;
    private final Map<Channel, Agent> inside = new ConcurrentHashMap<>();
    private final Map<Object, Integer> crowd = new ConcurrentHashMap<>();
    private final ScheduledExecutorService clock = Executors.newSingleThreadScheduledExecutor(
        Thread.ofPlatform().daemon().name("ClaudeLogin list").factory()
    );

    public Doorman(MinecraftServer server, Path folder, Extras extras) throws IOException, GeneralSecurityException {
        Reach.ready(LoginHandler.class, Vestibule.class);
        this.server = server;
        this.extras = extras;
        Identity identity = Identity.in(folder);
        this.tls = Vestibule.tls(identity);
        this.agents = new AgentList(server, folder);
        LOGGER.info("This server's key for agents is {}", identity.id);
        clock.scheduleWithFixedDelay(this::lookAgain, LOOK_EVERY_SECONDS, LOOK_EVERY_SECONDS, TimeUnit.SECONDS);
        clock.scheduleWithFixedDelay(agents::introduce, 1, 1, TimeUnit.DAYS);
    }

    public void greet(ChannelPipeline pipeline) {
        String doorstep = pipeline.names().contains("haproxy-decoder") ? "haproxy-decoder" : "timeout";
        pipeline.addAfter(doorstep, "claude_vestibule", new Vestibule(tls, crowd));
        pipeline.addBefore("packet_handler", "claude_login", new LoginHandler(this));
    }

    @Override
    public void close() {
        clock.shutdownNow();
    }

    boolean admits(Channel channel, Agent agent) {
        inside.put(channel, agent);
        channel.closeFuture().addListener(closed -> inside.remove(channel));
        return Collections.frequency(inside.values(), agent) <= CONNECTIONS_PER_AGENT;
    }

    boolean welcome(Agent agent) {
        if (!agents.includes(agent)) {
            return false;
        }
        UserWhiteList allowed = server.getPlayerList().getWhiteList();
        if (!allowed.isWhiteListed(agent.nameAndId())) {
            allowed.add(new UserWhiteListEntry(agent.nameAndId()));
        }
        return true;
    }

    void lookAgain() {
        try {
            List<Agent> gone = agents.refresh();
            if (!gone.isEmpty()) {
                server.execute(() -> gone.forEach(this::seeOut));
            }
        } catch (RuntimeException error) {
            LOGGER.error("Could not go through agents.txt again", error);
        }
    }

    private void seeOut(Agent agent) {
        if (!agents.keeps(agent.id())) {
            forget(agent);
        }
        inside.forEach((channel, visitor) -> {
            Connection connection = LoginHandler.connection(channel);
            if (visitor.equals(agent) && connection != null) {
                sendAway(connection);
            }
        });
    }

    private void forget(Agent agent) {
        PlayerList players = server.getPlayerList();
        players.getWhiteList().remove(agent.nameAndId());
        if (players.isOp(agent.nameAndId())) {
            players.deop(agent.nameAndId());
            LOGGER.info("{} is off the list, so it is no longer an operator", agent.name());
        }
    }

    private static void sendAway(Connection connection) {
        if (connection.getPacketListener() instanceof ServerCommonPacketListenerImpl joined) {
            joined.disconnect(OFF_THE_LIST);
        } else {
            connection.disconnect(OFF_THE_LIST);
        }
    }
}
