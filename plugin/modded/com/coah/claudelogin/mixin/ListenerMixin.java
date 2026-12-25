package com.coah.claudelogin.mixin;

import com.coah.claudelogin.Entrance;
import net.minecraft.server.MinecraftServer;
import net.minecraft.server.network.ServerConnectionListener;
import org.spongepowered.asm.mixin.Final;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Shadow;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

@Mixin(ServerConnectionListener.class)
abstract class ListenerMixin {
    @Shadow
    @Final
    private MinecraftServer server;

    @Inject(method = "startTcpServerListener", at = @At("HEAD"))
    private void openEntrance(CallbackInfo info) {
        Entrance.open(server);
    }
}
