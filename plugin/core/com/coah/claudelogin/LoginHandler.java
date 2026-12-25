package com.coah.claudelogin;

import com.mojang.authlib.GameProfile;
import io.netty.channel.Channel;
import io.netty.channel.ChannelDuplexHandler;
import io.netty.channel.ChannelHandlerContext;
import io.netty.channel.ChannelPromise;
import java.lang.reflect.Field;
import java.lang.reflect.Method;
import java.util.Arrays;
import java.util.Optional;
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
    private boolean keyMatched;
    private boolean isPlaying;
    private Extras.Escort escort;

    LoginHandler(Doorman doorman) {
        this.doorman = doorman;
    }

    @Override
    public void channelRead(ChannelHandlerContext context, Object packet) throws Exception {
        if (packet instanceof ClientIntentionPacket intention) {
            String[] said = intention.hostName().split(" ", 2);
            keyMatched = doorman.settings.opens(said[0]);
            if (keyMatched && said.length > 1) {
                new SideDoor(doorman, context.channel()).serve(said[1]);
                return;
            }
            if (keyMatched) {
                escort = doorman.extras.escort(context.channel());
            }
            super.channelRead(context, keyMatched ? withoutKey(intention) : packet);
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
            CHAT_DECODER.set(game, SignedMessageChain.Decoder.unsigned(doorman.claude.id(), () -> false));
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

    private static ClientIntentionPacket withoutKey(ClientIntentionPacket intention) {
        return new ClientIntentionPacket(
            intention.protocolVersion(), "localhost", intention.port(), intention.intention()
        );
    }

    private void greet(ChannelHandlerContext context, ServerboundHelloPacket hello) throws Exception {
        boolean isClaude = hello.name().equalsIgnoreCase(doorman.claude.name());
        if (isClaude && keyMatched) {
            logIn(context);
            return;
        }
        if (isClaude) {
            ((ServerLoginPacketListenerImpl) connection(context.channel()).getPacketListener()).disconnect(Component.literal("That name is reserved"));
            return;
        }
        context.pipeline().remove(this);
        super.channelRead(context, hello);
    }

    private void logIn(ChannelHandlerContext context) throws IllegalAccessException {
        Connection connection = connection(context.channel());
        ServerLoginPacketListenerImpl login = (ServerLoginPacketListenerImpl) connection.getPacketListener();
        USERNAME.set(login, doorman.claude.name());
        if (PAPER_ID.isPresent()) {
            PAPER_ID.get().set(login, doorman.claude.id());
        }
        Thread.ofVirtual().name("Claude login").start(() -> {
            try {
                doorman.server.submit(doorman::welcome).join();
                Object accepted = PRE_LOGIN.isPresent() ? PRE_LOGIN.get().invoke(login, doorman.claude) : doorman.claude;
                if (connection.isConnected()) {
                    FINISH_LOGIN.invoke(login, accepted);
                }
            } catch (ReflectiveOperationException error) {
                Doorman.LOGGER.error("Could not log Claude in", error);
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
