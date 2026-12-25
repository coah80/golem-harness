package com.coah.claudelogin;

import java.io.IOException;
import java.lang.reflect.Field;
import java.lang.reflect.Method;
import java.nio.file.Path;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import net.minecraft.network.Connection;
import net.minecraft.network.ConnectionProtocol;
import net.minecraft.network.protocol.Packet;
import net.minecraft.network.protocol.common.ServerboundPongPacket;
import net.minecraft.network.protocol.common.custom.CustomPacketPayload;
import net.minecraft.network.protocol.game.ClientboundOpenScreenPacket;
import net.minecraft.resources.Identifier;
import net.minecraft.server.network.ServerConfigurationPacketListenerImpl;
import net.neoforged.fml.ModList;
import net.neoforged.fml.common.Mod;
import net.neoforged.fml.loading.FMLPaths;
import net.neoforged.neoforge.network.filters.NetworkFilters;
import net.neoforged.neoforge.network.payload.AdvancedOpenScreenPayload;
import net.neoforged.neoforge.network.registration.ChannelAttributes;
import net.neoforged.neoforge.network.registration.NetworkChannel;
import net.neoforged.neoforge.network.registration.NetworkPayloadSetup;
import net.neoforged.neoforge.network.registration.NetworkRegistry;
import net.neoforged.neoforgespi.locating.IModFile;

@Mod("claudelogin")
public final class ModLoader implements Loader {
    private static final int NEOFORGE_PING = 0;
    private static final Field PAYLOADS = Reach.field(NetworkRegistry.class, "PAYLOAD_REGISTRATIONS");
    private static final Method CONFIGURE = Reach.method(ServerConfigurationPacketListenerImpl.class, "runConfiguration");

    private static NetworkPayloadSetup everyChannel;

    static Path settingsFolder() {
        return FMLPaths.CONFIGDIR.get();
    }

    @Override
    public String name() {
        return "neoforge";
    }

    @Override
    public List<ModFiles> mods() {
        return ModList.get().getModFiles().stream().map(info -> info.getFile())
            .filter(file -> !file.getId().equals("minecraft") && !file.getId().equals("claudelogin"))
            .<ModFiles>map(NeoForgeMod::new).toList();
    }

    @Override
    public boolean admits(ServerConfigurationPacketListenerImpl listener, Packet<?> packet) throws ReflectiveOperationException {
        if (!(packet instanceof ServerboundPongPacket pong) || pong.getId() != NEOFORGE_PING) {
            return false;
        }
        Connection connection = listener.getConnection();
        if (everyChannel == null) {
            everyChannel = everyChannel();
        }
        ChannelAttributes.setPayloadSetup(connection, everyChannel);
        ChannelAttributes.setConnectionType(connection, listener.getConnectionType());
        NetworkFilters.injectIfNecessary(connection);
        CONFIGURE.invoke(listener);
        return true;
    }

    @Override
    public Packet<?> inPlainWords(CustomPacketPayload payload) {
        return payload instanceof AdvancedOpenScreenPayload menu
            ? new ClientboundOpenScreenPacket(menu.windowId(), menu.menuType(), menu.name())
            : null;
    }

    public static boolean hasSettled(Connection connection) {
        return everyChannel != null && ChannelAttributes.getPayloadSetup(connection) == everyChannel;
    }

    private static NetworkPayloadSetup everyChannel() throws IllegalAccessException {
        Map<ConnectionProtocol, Map<Identifier, NetworkChannel>> channels = new HashMap<>();
        for (Map.Entry<?, ?> protocol : ((Map<?, ?>) PAYLOADS.get(null)).entrySet()) {
            Map<Identifier, NetworkChannel> open = new HashMap<>();
            for (Object id : ((Map<?, ?>) protocol.getValue()).keySet()) {
                open.put((Identifier) id, new NetworkChannel((Identifier) id, "claude"));
            }
            channels.put((ConnectionProtocol) protocol.getKey(), open);
        }
        return new NetworkPayloadSetup(channels);
    }

    private record NeoForgeMod(IModFile file) implements ModFiles {
        @Override
        public String id() {
            return file.getId();
        }

        @Override
        public void visit(String folder, Visitor visitor) throws IOException {
            Map<String, Contents> found = new TreeMap<>();
            file.getContents().visitContent(folder, (path, resource) -> {
                var kept = resource.retain();
                found.put(path, kept::open);
            });
            for (Map.Entry<String, Contents> entry : found.entrySet()) {
                visitor.file(entry.getKey(), entry.getValue());
            }
        }
    }
}
