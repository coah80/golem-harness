package com.coah.claudelogin;

import com.mojang.authlib.GameProfile;
import io.netty.channel.Channel;
import io.netty.channel.ChannelDuplexHandler;
import io.netty.channel.ChannelHandlerContext;
import io.netty.channel.ChannelPromise;
import io.netty.handler.ssl.SslHandler;
import java.lang.reflect.Field;
import java.lang.reflect.Method;
import java.security.GeneralSecurityException;
import java.util.Arrays;
import java.util.Optional;
import javax.net.ssl.SSLPeerUnverifiedException;
import net.minecraft.network.Connection;
import net.minecraft.network.PacketListener;
import net.minecraft.network.chat.Component;
import net.minecraft.network.chat.SignedMessageChain;
import net.minecraft.network.protocol.common.ClientboundResourcePackPushPacket;
import net.minecraft.network.protocol.handshake.ClientIntentionPacket;
import net.minecraft.network.protocol.login.ServerboundHelloPacket;
import net.minecraft.server.network.ServerConfigurationPacketListenerImpl;
import net.minecraft.server.network.ServerGamePacketListenerImpl;
import net.minecraft.server.network.ServerLoginPacketListenerImpl;

final class LoginHandler extends ChannelDuplexHandler {
    private static final Class<ServerLoginPacketListenerImpl> LOGIN = ServerLoginPacketListenerImpl.class;
    private static final Optional<Method> PRE_LOGIN = paperEvents();
    private static final Method FINISH_LOGIN = Reach.either(
        LOGIN, "startOfflineClientVerification", "startClientVerification", GameProfile.class
    );
    private static final Field USERNAME = Reach.field(LOGIN, "requestedUsername");
    private static final Optional<Field> PAPER_ID = paperId();
    private static final Field CHAT_DECODER = Reach.field(ServerGamePacketListenerImpl.class, "signedMessageDecoder");

    private final Doorman doorman;
    private String key;
    private Agent agent;
    private boolean hasGreeted;
    private boolean isPlaying;
    private Extras.Escort escort;

    LoginHandler(Doorman doorman) {
        this.doorman = doorman;
    }

    @Override
    public void channelRead(ChannelHandlerContext context, Object packet) throws Exception {
        if (packet instanceof ClientIntentionPacket intention) {
            boolean isLetIn = isLetIn(context.channel());
            if (isLetIn && !doorman.admits(context.channel(), agent)) {
                context.close();
                return;
            }
            if (isLetIn && intention.hostName().startsWith(SideDoor.KNOCK)) {
                new SideDoor(doorman, context.channel()).serve(intention.hostName().substring(SideDoor.KNOCK.length()));
                return;
            }
            super.channelRead(context, packet);
            return;
        }
        if (packet instanceof ServerboundHelloPacket hello) {
            greet(context, hello);
            return;
        }
        PacketListener listener = connection(context.channel()).getPacketListener();
        if (listener instanceof ServerConfigurationPacketListenerImpl setup && escort.takes(setup, packet)) {
            return;
        }
        if (!isPlaying && listener instanceof ServerGamePacketListenerImpl game) {
            isPlaying = true;
            CHAT_DECODER.set(game, SignedMessageChain.Decoder.unsigned(agent.id(), () -> false));
        }
        super.channelRead(context, packet);
    }

    @Override
    public void write(ChannelHandlerContext context, Object packet, ChannelPromise promise) throws Exception {
        if (packet instanceof ClientboundResourcePackPushPacket pack) {
            doorman.packs.offer(pack.id(), pack.url());
        }
        Object kept = escort == null ? packet : escort.strain(packet);
        if (kept == null) {
            promise.trySuccess();
            return;
        }
        super.write(context, kept, promise);
    }

    static Connection connection(Channel channel) {
        return (Connection) channel.pipeline().get("packet_handler");
    }

    private boolean isLetIn(Channel channel) throws GeneralSecurityException, SSLPeerUnverifiedException {
        SslHandler tls = channel.pipeline().get(SslHandler.class);
        if (tls == null) {
            return false;
        }
        key = "agent." + Identity.fingerprint(tls.engine().getSession().getPeerCertificates()[0]);
        doorman.lookAgain();
        agent = doorman.agents.holding(key).orElse(null);
        if (agent == null) {
            return false;
        }
        escort = doorman.extras.escort(channel);
        return true;
    }

    private void greet(ChannelHandlerContext context, ServerboundHelloPacket hello) throws Exception {
        if (hasGreeted) {
            refuse(context, "You already said hello");
        } else if (agent != null && agent.isCalled(hello.name())) {
            hasGreeted = true;
            logIn(context, doorman.agents.profile(agent));
        } else if (agent != null) {
            refuse(context, "Your key belongs to " + agent.name() + " on this server, so join under that name");
        } else if (key != null) {
            refuse(context, "This server does not know your key. Ask its owner to add it to agents.txt: " + key);
        } else if (doorman.agents.named(hello.name()).isPresent()) {
            refuse(context, "That name is reserved");
        } else {
            context.pipeline().remove(this);
            super.channelRead(context, hello);
        }
    }

    private static void refuse(ChannelHandlerContext context, String reason) {
        login(context).disconnect(Component.literal(reason));
    }

    private static ServerLoginPacketListenerImpl login(ChannelHandlerContext context) {
        return (ServerLoginPacketListenerImpl) connection(context.channel()).getPacketListener();
    }

    private void logIn(ChannelHandlerContext context, GameProfile profile) throws IllegalAccessException {
        Connection connection = connection(context.channel());
        ServerLoginPacketListenerImpl login = login(context);
        USERNAME.set(login, profile.name());
        if (PAPER_ID.isPresent()) {
            PAPER_ID.get().set(login, profile.id());
        }
        Thread.ofVirtual().name(profile.name() + " login").start(() -> {
            try {
                if (!doorman.server.submit(() -> doorman.welcome(agent)).join()) {
                    login.disconnect(Doorman.OFF_THE_LIST);
                    return;
                }
                Object accepted = PRE_LOGIN.isPresent() ? PRE_LOGIN.get().invoke(login, profile) : profile;
                if (connection.isConnected()) {
                    FINISH_LOGIN.invoke(login, accepted);
                }
            } catch (ReflectiveOperationException error) {
                Doorman.LOGGER.error("Could not log {} in", profile.name(), error);
                login.disconnect(Component.literal("Login failed"));
            }
        });
    }

    private static Optional<Field> paperId() {
        return Arrays.stream(LOGIN.getDeclaredFields())
            .filter(field -> field.getName().equals("requestedUuid"))
            .peek(field -> field.setAccessible(true))
            .findFirst();
    }

    private static Optional<Method> paperEvents() {
        return Arrays.stream(LOGIN.getDeclaredMethods())
            .filter(method -> method.getName().equals("callPlayerPreLoginEvents"))
            .peek(method -> method.setAccessible(true))
            .findFirst();
    }
}
