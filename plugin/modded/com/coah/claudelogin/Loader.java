package com.coah.claudelogin;

import java.lang.reflect.Method;
import java.util.List;
import net.minecraft.network.protocol.Packet;
import net.minecraft.network.protocol.common.custom.CustomPacketPayload;
import net.minecraft.server.network.ConfigurationTask;
import net.minecraft.server.network.ServerConfigurationPacketListenerImpl;

public interface Loader {
    Method FINISH_TASK = Reach.method(ServerConfigurationPacketListenerImpl.class, "finishCurrentTask", ConfigurationTask.Type.class);

    String name();

    List<ModFiles> mods();

    default List<String> channels() {
        return List.of();
    }

    default boolean admits(ServerConfigurationPacketListenerImpl listener, Packet<?> packet) throws ReflectiveOperationException {
        return false;
    }

    default void finish(ServerConfigurationPacketListenerImpl listener, ConfigurationTask.Type task) throws ReflectiveOperationException {
        FINISH_TASK.invoke(listener, task);
    }

    default Packet<?> inPlainWords(CustomPacketPayload payload) throws ReflectiveOperationException {
        return null;
    }
}
