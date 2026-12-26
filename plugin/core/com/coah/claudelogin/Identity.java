package com.coah.claudelogin;

import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.nio.file.attribute.PosixFilePermissions;
import java.security.GeneralSecurityException;
import java.security.KeyStore;
import java.security.MessageDigest;
import java.security.cert.Certificate;
import java.util.Base64;
import java.util.List;
import javax.net.ssl.KeyManagerFactory;

public final class Identity {
    private static final String PRIVATE = "identity.p12";
    private static final String PUBLIC = "server-key.txt";
    private static final String ALIAS = "server";
    private static final String FILE_PASSWORD = "claudelogin";
    private static final String OWNER_ONLY = "rw-------";

    final KeyManagerFactory keys;
    final String id;

    private Identity(KeyStore store) throws GeneralSecurityException {
        keys = KeyManagerFactory.getInstance(KeyManagerFactory.getDefaultAlgorithm());
        keys.init(store, FILE_PASSWORD.toCharArray());
        id = "server." + fingerprint(store.getCertificate(ALIAS));
    }

    public static void main(String[] folder) throws IOException, GeneralSecurityException {
        System.out.println(in(Path.of(folder[0])).id);
    }

    static Identity in(Path folder) throws IOException, GeneralSecurityException {
        Path file = folder.resolve(PRIVATE);
        if (Files.notExists(file)) {
            make(folder, file);
        }
        KeyStore store = KeyStore.getInstance("PKCS12");
        try (InputStream saved = Files.newInputStream(file)) {
            store.load(saved, FILE_PASSWORD.toCharArray());
        }
        Identity identity = new Identity(store);
        Files.writeString(folder.resolve(PUBLIC), identity.id + "\n");
        return identity;
    }

    static String fingerprint(Certificate certificate) throws GeneralSecurityException {
        byte[] digest = MessageDigest.getInstance("SHA-256").digest(certificate.getPublicKey().getEncoded());
        return Base64.getUrlEncoder().withoutPadding().encodeToString(digest);
    }

    private static void make(Path folder, Path file) throws IOException {
        Files.createDirectories(folder);
        Path workshop = Files.createTempDirectory(folder, ".making-");
        Path made = workshop.resolve(PRIVATE);
        try {
            Process keytool = new ProcessBuilder(List.of(
                Path.of(System.getProperty("java.home"), "bin", "keytool").toString(),
                "-genkeypair", "-alias", ALIAS, "-keyalg", "EC", "-groupname", "secp256r1", "-dname", "CN=ClaudeLogin",
                "-validity", "36500", "-storetype", "PKCS12", "-keystore", made.toString(), "-storepass", FILE_PASSWORD
            )).redirectErrorStream(true).start();
            String said = new String(keytool.getInputStream().readAllBytes(), StandardCharsets.UTF_8);
            if (keytool.waitFor() != 0) {
                throw new IOException("keytool could not make a key: " + said.strip());
            }
            if (Files.getFileStore(made).supportsFileAttributeView("posix")) {
                Files.setPosixFilePermissions(made, PosixFilePermissions.fromString(OWNER_ONLY));
            }
            Files.move(made, file, StandardCopyOption.ATOMIC_MOVE);
        } catch (InterruptedException stopped) {
            Thread.currentThread().interrupt();
            throw new IOException("stopped while making a key", stopped);
        } finally {
            Files.deleteIfExists(made);
            Files.deleteIfExists(workshop);
        }
    }
}
