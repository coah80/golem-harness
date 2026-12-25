package com.coah.claudelogin;

import java.io.IOException;
import java.lang.reflect.Field;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Stream;
import net.fabricmc.loader.api.FabricLoader;
import net.fabricmc.loader.api.ModContainer;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.network.chat.Component;
import net.minecraft.network.protocol.Packet;
import net.minecraft.network.protocol.common.custom.CustomPacketPayload;
import net.minecraft.network.protocol.game.ClientboundOpenScreenPacket;
import net.minecraft.resources.Identifier;
import net.minecraft.server.network.ConfigurationTask;
import net.minecraft.server.network.ServerConfigurationPacketListenerImpl;

final class ModLoader implements Loader {
    private static final Set<String> NOT_MODS = Set.of("minecraft", "java", "fabricloader", "mixinextras", "claudelogin");
    private static final String COMMON = "c:";
    private static final String PAYLOADS = "net.fabricmc.fabric.impl.networking.PayloadTypeRegistryImpl";
    private static final String SETUP = "net.fabricmc.fabric.api.networking.v1.FabricServerConfigurationPacketListenerImpl";
    private static final String MENU = "net.fabricmc.fabric.impl.menu.Networking$OpenScreenPayload";

    static Path settingsFolder() {
        return FabricLoader.getInstance().getConfigDir();
    }

    @Override
    public String name() {
        return "fabric";
    }

    @Override
    public List<ModFiles> mods() {
        Collection<ModContainer> mods = FabricLoader.getInstance().getAllMods();
        return mods.stream().filter(mod -> !NOT_MODS.contains(mod.getMetadata().getId())).<ModFiles>map(FabricMod::new).toList();
    }

    @Override
    public List<String> channels() {
        try {
            Class<?> payloads = Class.forName(PAYLOADS);
            Field types = Reach.field(payloads, "packetTypes");
            Object configuration = Reach.field(payloads, "CLIENTBOUND_CONFIGURATION").get(null);
            return ((Map<?, ?>) types.get(configuration)).keySet().stream().map(String::valueOf)
                .filter(channel -> !channel.startsWith(COMMON) && !channel.startsWith("minecraft:")).toList();
        } catch (ReflectiveOperationException | IllegalStateException noFabricApi) {
            return List.of();
        }
    }

    @Override
    public void finish(ServerConfigurationPacketListenerImpl listener, ConfigurationTask.Type task) throws ReflectiveOperationException {
        Reach.method(Class.forName(SETUP), "completeTask", ConfigurationTask.Type.class).invoke(listener, task);
    }

    @Override
    public Packet<?> inPlainWords(CustomPacketPayload payload) throws ReflectiveOperationException {
        if (!payload.getClass().getName().equals(MENU)) {
            return null;
        }
        return new ClientboundOpenScreenPacket(
            (int) ask(payload, "containerId"),
            BuiltInRegistries.MENU.getValue((Identifier) ask(payload, "identifier")),
            (Component) ask(payload, "title")
        );
    }

    private static Object ask(Object holder, String name) throws ReflectiveOperationException {
        return Reach.method(holder.getClass(), name).invoke(holder);
    }

    private record FabricMod(ModContainer mod) implements ModFiles {
        @Override
        public String id() {
            return mod.getMetadata().getId();
        }

        @Override
        public void visit(String folder, Visitor visitor) throws IOException {
            for (Path root : mod.getRootPaths()) {
                Path from = root.resolve(folder);
                if (!Files.isDirectory(from)) {
                    continue;
                }
                List<Path> files;
                try (Stream<Path> found = Files.walk(from)) {
                    files = found.filter(Files::isRegularFile).sorted().toList();
                }
                for (Path file : files) {
                    visitor.file(root.relativize(file).toString().replace('\\', '/'), () -> Files.newInputStream(file));
                }
            }
        }
    }
}
