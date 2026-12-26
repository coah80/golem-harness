package com.coah.claudelogin;

import io.netty.buffer.ByteBuf;
import io.netty.buffer.Unpooled;
import io.netty.channel.Channel;
import io.netty.channel.ChannelFuture;
import io.netty.channel.ChannelFutureListener;
import io.netty.channel.ChannelHandler;
import io.netty.channel.ChannelHandlerContext;
import java.io.BufferedOutputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.nio.channels.ClosedChannelException;
import java.nio.charset.StandardCharsets;

final class SideDoor {
    static final String KNOCK = "claudelogin:";
    private static final int CHUNK = 1 << 16;
    private static final int PATIENCE_MS = 30_000;

    private final Doorman doorman;
    private final Channel channel;

    SideDoor(Doorman doorman, Channel channel) {
        this.doorman = doorman;
        this.channel = channel;
    }

    void serve(String request) {
        channel.config().setAutoRead(false);
        ChannelHandler clock = channel.pipeline().get("timeout");
        if (clock != null) {
            channel.pipeline().remove(clock);
        }
        Thread.ofVirtual().name("Agent side door").start(() -> {
            try (OutputStream out = new BufferedOutputStream(new Chunks(), CHUNK)) {
                hand(request, out);
            } catch (IOException | InterruptedException | RuntimeException error) {
                if (!channel.isActive()) {
                    return;
                }
                Doorman.LOGGER.warn("Could not hand an agent '{}'", request, error);
                byte[] reason = String.valueOf(error.getMessage()).getBytes(StandardCharsets.UTF_8);
                write(Unpooled.buffer().writeInt(-reason.length).writeBytes(reason));
            }
            write(Unpooled.buffer().writeInt(0)).addListener(ChannelFutureListener.CLOSE);
        });
    }

    private void hand(String request, OutputStream out) throws IOException, InterruptedException {
        String[] words = request.split(" ", 2);
        String which = words.length > 1 ? words[1] : "";
        if (words[0].equals("pack")) {
            doorman.packs.send(which, out);
        } else {
            doorman.extras.hand(words[0], which, out);
        }
    }

    private ChannelFuture write(ByteBuf bytes) {
        ChannelHandlerContext exit = channel.pipeline().context("splitter");
        if (exit == null) {
            bytes.release();
            return channel.newFailedFuture(new ClosedChannelException());
        }
        return exit.writeAndFlush(bytes);
    }

    private final class Chunks extends OutputStream {
        @Override
        public void write(int single) throws IOException {
            write(new byte[] {(byte) single}, 0, 1);
        }

        @Override
        public void write(byte[] bytes, int from, int length) throws IOException {
            if (length == 0) {
                return;
            }
            ByteBuf chunk = Unpooled.buffer(length + Integer.BYTES).writeInt(length).writeBytes(bytes, from, length);
            ChannelFuture sent = SideDoor.this.write(chunk);
            if (!sent.awaitUninterruptibly(PATIENCE_MS) || !sent.isSuccess()) {
                throw new IOException("The agent left before everything was sent");
            }
        }
    }
}
