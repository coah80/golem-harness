package com.coah.claudelogin;

import com.google.gson.stream.JsonWriter;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.io.OutputStreamWriter;
import java.nio.charset.StandardCharsets;
import java.security.DigestOutputStream;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HexFormat;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.regex.Pattern;
import java.util.zip.ZipEntry;
import java.util.zip.ZipOutputStream;

final class Shelf {
    private static final Pattern WANTED = Pattern.compile(
        "assets/[^/]+/(blockstates|models|items|equipment|font|atlases|textures)/.+\\.(json|png|mcmeta)"
            + "|data/[^/]+/[a-z_]+_variant/.+\\.json"
    );

    private final Loader loader;
    private Map<String, ModFiles> stocked;

    Shelf(Loader loader) {
        this.loader = loader;
    }

    void list(OutputStream out) throws IOException {
        JsonWriter json = new JsonWriter(new OutputStreamWriter(out, StandardCharsets.UTF_8));
        json.beginObject().name("modded").value(true).name("mods").beginArray();
        for (Map.Entry<String, ModFiles> kept : stock().entrySet()) {
            json.beginObject().name("id").value(kept.getValue().id()).name("hash").value(kept.getKey()).endObject();
        }
        json.endArray().endObject().flush();
    }

    void send(String hash, OutputStream out) throws IOException {
        ModFiles mod = stock().get(hash);
        if (mod == null) {
            throw new IOException("no mod here has the files " + hash);
        }
        ZipOutputStream zip = new ZipOutputStream(out);
        eachWanted(mod, (path, contents) -> {
            zip.putNextEntry(new ZipEntry(path));
            copy(contents, zip);
            zip.closeEntry();
        });
        zip.finish();
    }

    private synchronized Map<String, ModFiles> stock() throws IOException {
        if (stocked == null) {
            Map<String, ModFiles> found = new LinkedHashMap<>();
            for (ModFiles mod : loader.mods()) {
                String hash = hash(mod);
                if (hash != null) {
                    found.put(hash, mod);
                }
            }
            stocked = found;
        }
        return stocked;
    }

    private static String hash(ModFiles mod) throws IOException {
        MessageDigest digest = sha1();
        int[] count = {0};
        eachWanted(mod, (path, contents) -> {
            count[0]++;
            digest.update(path.getBytes(StandardCharsets.UTF_8));
            copy(contents, new DigestOutputStream(OutputStream.nullOutputStream(), digest));
        });
        return count[0] == 0 ? null : HexFormat.of().formatHex(digest.digest());
    }

    private static void eachWanted(ModFiles mod, ModFiles.Visitor visitor) throws IOException {
        ModFiles.Visitor picky = (path, contents) -> {
            if (WANTED.matcher(path).matches()) {
                visitor.file(path, contents);
            }
        };
        mod.visit("assets", picky);
        mod.visit("data", picky);
    }

    private static void copy(ModFiles.Contents contents, OutputStream out) throws IOException {
        try (InputStream in = contents.open()) {
            in.transferTo(out);
        }
    }

    private static MessageDigest sha1() {
        try {
            return MessageDigest.getInstance("SHA-1");
        } catch (NoSuchAlgorithmException error) {
            throw new IllegalStateException(error);
        }
    }
}
