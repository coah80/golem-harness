package com.coah.claudelogin.mixin;

import com.coah.claudelogin.Entrance;
import io.netty.channel.ChannelPipeline;
import net.minecraft.network.Connection;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

@Mixin(Connection.class)
abstract class ConnectionMixin {
    @Inject(method = "configurePacketHandler", at = @At("TAIL"))
    private void greet(ChannelPipeline pipeline, CallbackInfo info) {
        Entrance.greet(pipeline);
    }
}
