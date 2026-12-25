package com.coah.claudelogin.negotiation;

import com.coah.claudelogin.ModLoader;
import java.util.Map;
import java.util.Set;
import net.minecraft.network.ConnectionProtocol;
import net.minecraft.network.protocol.configuration.ServerConfigurationPacketListener;
import net.neoforged.neoforge.network.payload.ModdedNetworkQueryComponent;
import net.neoforged.neoforge.network.registration.NetworkRegistry;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

@Mixin(value = NetworkRegistry.class, remap = false)
abstract class NegotiationMixin {
    @Inject(method = "initializeNeoForgeConnection", at = @At("HEAD"), cancellable = true)
    private static void keepWhatWasSettled(
        ServerConfigurationPacketListener listener, Map<ConnectionProtocol, Set<ModdedNetworkQueryComponent>> channels, CallbackInfo info
    ) {
        if (ModLoader.hasSettled(listener.getConnection())) {
            info.cancel();
        }
    }
}
