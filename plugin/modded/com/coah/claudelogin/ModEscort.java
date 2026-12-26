package com.coah.claudelogin;

import io.netty.channel.Channel;
import java.lang.reflect.Field;
import java.util.concurrent.TimeUnit;
import net.minecraft.network.Connection;
import net.minecraft.network.protocol.Packet;
import net.minecraft.server.MinecraftServer;
import net.minecraft.server.network.ConfigurationTask;
import net.minecraft.server.network.ServerConfigurationPacketListenerImpl;

final class ModEscort implements Extras.Escort {
    private static final Field TASK = Reach.field(ServerConfigurationPacketListenerImpl.class, "currentTask");
    private static final int LOOK_EVERY_MS = 50;
    private static final int LOOKS_BEFORE_SKIPPING = 5;

    private final MinecraftServer server;
    private final Loader loader;
    private final Channel channel;
    private final Sieve sieve;
    private boolean isWatchingTasks;
    private ConfigurationTask lastTask;
    private int looks;

    ModEscort(MinecraftServer server, Loader loader, Channel channel) {
        this.server = server;
        this.loader = loader;
        this.channel = channel;
        this.sieve = new Sieve(loader);
    }

    @Override
    public boolean takes(ServerConfigurationPacketListenerImpl setup, Object packet) throws ReflectiveOperationException {
        if (!isWatchingTasks) {
            isWatchingTasks = true;
            watchTasks(setup);
        }
        return packet instanceof Packet<?> sent && loader.admits(setup, sent);
    }

    @Override
    public Object strain(Object packet) throws ReflectiveOperationException {
        return sieve.strain(packet);
    }

    private void watchTasks(ServerConfigurationPacketListenerImpl setup) {
        channel.eventLoop().schedule(() -> server.execute(() -> {
            Connection connection = LoginHandler.connection(channel);
            if (connection == null || connection.getPacketListener() != setup) {
                isWatchingTasks = false;
                return;
            }
            try {
                skipForeignTask(setup);
                watchTasks(setup);
            } catch (ReflectiveOperationException error) {
                Doorman.LOGGER.error("Could not skip what the mods ask of a client", error);
            }
        }), LOOK_EVERY_MS, TimeUnit.MILLISECONDS);
    }

    private void skipForeignTask(ServerConfigurationPacketListenerImpl setup) throws ReflectiveOperationException {
        ConfigurationTask current = (ConfigurationTask) TASK.get(setup);
        looks = current == lastTask ? looks + 1 : 0;
        lastTask = current;
        if (current != null && isForeign(current) && looks == LOOKS_BEFORE_SKIPPING) {
            loader.finish(setup, current.type());
        }
    }

    private static boolean isForeign(ConfigurationTask task) {
        String id = task.type().id();
        return id.contains(":") && !id.startsWith("minecraft:");
    }
}
