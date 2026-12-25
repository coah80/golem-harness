package com.coah.claudelogin;

import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

final class Packs {
    private static final Duration PATIENCE = Duration.ofSeconds(30);
    private static final int OK = 200;

    private final Map<UUID, String> offered = new ConcurrentHashMap<>();

    void offer(UUID id, String address) {
        offered.put(id, address);
    }

    void send(String id, OutputStream out) throws IOException, InterruptedException {
        String address = offered.get(UUID.fromString(id));
        if (address == null) {
            throw new IOException("this server never offered pack " + id);
        }
        try (HttpClient client = HttpClient.newBuilder().followRedirects(HttpClient.Redirect.NORMAL).connectTimeout(PATIENCE).build()) {
            HttpRequest request = HttpRequest.newBuilder(URI.create(address)).timeout(PATIENCE).build();
            HttpResponse<InputStream> answer = client.send(request, HttpResponse.BodyHandlers.ofInputStream());
            try (InputStream body = answer.body()) {
                if (answer.statusCode() != OK) {
                    throw new IOException("the pack's host answered " + answer.statusCode());
                }
                body.transferTo(out);
            }
        }
    }
}
