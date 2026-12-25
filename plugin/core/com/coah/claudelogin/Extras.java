package com.coah.claudelogin;

import io.netty.channel.Channel;
import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import net.minecraft.server.network.ServerConfigurationPacketListenerImpl;

public interface Extras {
    default void hand(String what, String which, OutputStream out) throws IOException {
        if (!what.equals("mods")) {
            throw new IOException("nothing here is called " + what);
        }
        out.write("{\"modded\":false,\"mods\":[]}".getBytes(StandardCharsets.UTF_8));
    }

    default Escort escort(Channel channel) {
        return new Escort() { };
    }

    interface Escort {
        default boolean takes(ServerConfigurationPacketListenerImpl setup, Object packet) throws ReflectiveOperationException {
            return false;
        }

        default Object strain(Object packet) throws ReflectiveOperationException {
            return packet;
        }
    }
}
