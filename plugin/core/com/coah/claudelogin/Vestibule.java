package com.coah.claudelogin;

import io.netty.buffer.ByteBuf;
import io.netty.channel.Channel;
import io.netty.channel.ChannelHandlerContext;
import io.netty.channel.ChannelPromise;
import io.netty.handler.codec.ByteToMessageDecoder;
import io.netty.handler.ssl.ClientAuth;
import io.netty.handler.ssl.SslContext;
import io.netty.handler.ssl.SslContextBuilder;
import io.netty.handler.ssl.SslHandler;
import io.netty.handler.ssl.SslProvider;
import java.net.InetSocketAddress;
import java.net.Socket;
import java.net.SocketAddress;
import java.security.cert.CertificateException;
import java.security.cert.X509Certificate;
import java.security.interfaces.ECPublicKey;
import java.util.List;
import java.util.Map;
import javax.net.ssl.SSLEngine;
import javax.net.ssl.SSLException;
import javax.net.ssl.X509ExtendedTrustManager;

final class Vestibule extends ByteToMessageDecoder {
    private static final int TLS_HANDSHAKE = 0x16;
    private static final int TLS_VERSION = 0x03;

    private static final int CONNECTIONS_PER_ADDRESS = 64;
    private static final int KEY_BITS = 256;

    private final SslContext tls;
    private final Map<Object, Integer> crowd;

    Vestibule(SslContext tls, Map<Object, Integer> crowd) {
        this.tls = tls;
        this.crowd = crowd;
    }

    static SslContext tls(Identity identity) throws SSLException {
        return SslContextBuilder.forServer(identity.keys)
            .sslProvider(SslProvider.JDK)
            .protocols("TLSv1.3")
            .clientAuth(ClientAuth.REQUIRE)
            .trustManager(new AnyAgent())
            .build();
    }

    @Override
    protected void decode(ChannelHandlerContext context, ByteBuf in, List<Object> out) {
        int start = in.readerIndex();
        boolean canBeTls = in.getUnsignedByte(start) == TLS_HANDSHAKE;
        if (canBeTls && in.readableBytes() == 1) {
            return;
        }
        if (canBeTls && in.getUnsignedByte(start + 1) == TLS_VERSION) {
            if (hasRoom(context.channel())) {
                context.pipeline().replace(this, "claude_tls", new PromptTls(tls.newEngine(context.alloc())));
            } else {
                context.close();
            }
        } else {
            context.pipeline().remove(this);
        }
    }

    private boolean hasRoom(Channel channel) {
        SocketAddress address = LoginHandler.connection(channel).getRemoteAddress();
        Object from = address instanceof InetSocketAddress internet ? internet.getAddress() : address;
        channel.closeFuture().addListener(closed -> crowd.computeIfPresent(from, (who, count) -> count > 1 ? count - 1 : null));
        return crowd.merge(from, 1, Integer::sum) <= CONNECTIONS_PER_ADDRESS;
    }

    private static void check(X509Certificate[] chain) throws CertificateException {
        if (chain.length != 1
            || !(chain[0].getPublicKey() instanceof ECPublicKey key)
            || key.getParams().getOrder().bitLength() != KEY_BITS) {
            throw new CertificateException("agents use one P-256 certificate");
        }
    }

    private static final class PromptTls extends SslHandler {
        PromptTls(SSLEngine engine) {
            super(engine);
        }

        @Override
        public void close(ChannelHandlerContext context, ChannelPromise promise) {
            closeOutbound();
            context.close(promise);
        }
    }

    private static final class AnyAgent extends X509ExtendedTrustManager {
        @Override
        public void checkClientTrusted(X509Certificate[] chain, String type) throws CertificateException {
            check(chain);
        }

        @Override
        public void checkClientTrusted(X509Certificate[] chain, String type, Socket socket) throws CertificateException {
            check(chain);
        }

        @Override
        public void checkClientTrusted(X509Certificate[] chain, String type, SSLEngine engine) throws CertificateException {
            check(chain);
        }

        @Override
        public void checkServerTrusted(X509Certificate[] chain, String type) throws CertificateException {
            check(chain);
        }

        @Override
        public void checkServerTrusted(X509Certificate[] chain, String type, Socket socket) throws CertificateException {
            check(chain);
        }

        @Override
        public void checkServerTrusted(X509Certificate[] chain, String type, SSLEngine engine) throws CertificateException {
            check(chain);
        }

        @Override
        public X509Certificate[] getAcceptedIssuers() {
            return new X509Certificate[0];
        }
    }
}
