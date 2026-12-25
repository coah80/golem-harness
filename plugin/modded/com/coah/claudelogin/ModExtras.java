package com.coah.claudelogin;

import io.netty.channel.Channel;
import java.io.IOException;
import java.io.OutputStream;
import net.minecraft.server.MinecraftServer;

final class ModExtras implements Extras {
    private final MinecraftServer server;
    private final Loader loader;
    private final Shelf shelf;

    ModExtras(MinecraftServer server, Loader loader) {
        Reach.ready(ModEscort.class, Sieve.class);
        this.server = server;
        this.loader = loader;
        this.shelf = new Shelf(loader);
    }

    @Override
    public void hand(String what, String which, OutputStream out) throws IOException {
        switch (what) {
            case "catalogue" -> new Catalogue(server, loader).write(out);
            case "mods" -> shelf.list(out);
            case "mod" -> shelf.send(which, out);
            default -> Extras.super.hand(what, which, out);
        }
    }

    @Override
    public Escort escort(Channel channel) {
        return new ModEscort(server, loader, channel);
    }
}
