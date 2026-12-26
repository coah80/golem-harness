package com.coah.claudelogin;

import com.google.common.collect.ImmutableMultimap;
import com.google.gson.JsonElement;
import com.google.gson.JsonObject;
import com.google.gson.JsonParser;
import com.mojang.authlib.GameProfile;
import com.mojang.authlib.properties.Property;
import com.mojang.authlib.properties.PropertyMap;
import java.io.IOException;
import java.io.Reader;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.Properties;
import java.util.UUID;
import java.util.function.Predicate;
import java.util.regex.Pattern;
import net.minecraft.server.MinecraftServer;

final class AgentList {
    private static final Pattern NAME = Pattern.compile("[A-Za-z0-9_]{3,16}");
    private static final Pattern KEY = Pattern.compile("agent\\.[A-Za-z0-9_-]{43}");
    private static final List<String> PLAYER_FILES = List.of("ops.json", "whitelist.json", "usercache.json");
    private static final int SETTLED_AFTER_MS = 2000;
    private static final String BLANK = """
        # Agents that may join this server without a Minecraft account, one per line:
        # <name> <agent key>
        # Changes count within a few seconds. Take a line out and that agent is kicked.
        """;

    private final MinecraftServer server;
    private final Path file;
    private final Path skins;
    private volatile List<Agent> agents = List.of();
    private List<Agent> lastGood = List.of();
    private String lastRead;
    private long unreadableSince;

    AgentList(MinecraftServer server, Path folder) throws IOException {
        this.server = server;
        this.file = folder.resolve("agents.txt");
        this.skins = Files.createDirectories(folder.resolve("skins"));
        if (Files.notExists(file)) {
            Files.writeString(file, BLANK);
        }
        refresh();
    }

    Optional<Agent> named(String name) {
        return find(agent -> agent.isCalled(name));
    }

    Optional<Agent> holding(String key) {
        return find(agent -> agent.key().equals(key));
    }

    synchronized List<Agent> refresh() {
        try {
            return isBeingWritten() ? List.of() : take(Files.readString(file));
        } catch (IOException error) {
            return shut(error);
        }
    }

    boolean includes(Agent agent) {
        return agents.contains(agent);
    }

    boolean keeps(UUID id) {
        return find(agent -> agent.id().equals(id)).isPresent();
    }

    void introduce() {
        agents.forEach(agent -> server.services().nameToIdCache().add(agent.nameAndId()));
    }

    GameProfile profile(Agent agent) {
        return new GameProfile(agent.id(), agent.name(), looks(skins.resolve(agent.name() + ".properties")));
    }

    private List<Agent> take(String text) {
        unreadableSince = 0;
        if (text.equals(lastRead)) {
            return List.of();
        }
        lastRead = text;
        agents = parse(text);
        introduce();
        Doorman.LOGGER.info("Agents that may join: {}", agents.isEmpty() ? "none" : String.join(", ", names()));
        return replaceLastGood(agents);
    }

    private List<Agent> shut(IOException error) {
        agents = List.of();
        lastRead = null;
        long now = System.currentTimeMillis();
        if (unreadableSince == 0) {
            unreadableSince = now;
            Doorman.LOGGER.warn("Cannot read {}, so no agent can join: {}", file, error.toString());
        }
        return now - unreadableSince < SETTLED_AFTER_MS ? List.of() : replaceLastGood(List.of());
    }

    private List<Agent> replaceLastGood(List<Agent> next) {
        List<Agent> gone = new ArrayList<>(lastGood);
        gone.removeAll(next);
        lastGood = next;
        return gone;
    }

    private boolean isBeingWritten() throws IOException {
        long age = System.currentTimeMillis() - Files.getLastModifiedTime(file).toMillis();
        return age >= 0 && age < SETTLED_AFTER_MS;
    }

    private Optional<Agent> find(Predicate<Agent> wanted) {
        return agents.stream().filter(wanted).findFirst();
    }

    private List<String> names() {
        return agents.stream().map(Agent::name).toList();
    }

    private List<Agent> parse(String text) {
        List<Agent> listed = new ArrayList<>();
        int number = 0;
        for (String line : text.lines().map(String::strip).toList()) {
            number++;
            if (line.isEmpty() || line.startsWith("#")) {
                continue;
            }
            String[] words = line.split("\\s+");
            Agent agent = words.length == 2 ? new Agent(words[0], words[1]) : null;
            String problem = agent == null ? "it needs a name and an agent key" : problem(agent, listed);
            if (problem == null) {
                listed.add(agent);
            } else {
                Doorman.LOGGER.warn("Skipped line {} of agents.txt: {}", number, problem);
            }
        }
        return List.copyOf(listed);
    }

    private String problem(Agent agent, List<Agent> listed) {
        if (!NAME.matcher(agent.name()).matches()) {
            return "names are 3 to 16 letters, digits or _";
        }
        if (!KEY.matcher(agent.key()).matches()) {
            return "an agent key starts with agent. and has 43 more characters";
        }
        if (listed.stream().anyMatch(other -> other.isCalled(agent.name()) || other.key().equals(agent.key()))) {
            return "its name or key is already on another line";
        }
        if (lastGood.contains(agent)) {
            return null;
        }
        try {
            return belongsToPlayer(agent) ? agent.name() + " is a player of this server" : null;
        } catch (IOException | RuntimeException error) {
            lastRead = null;
            return "could not check whether " + agent.name() + " is a player, trying again soon: " + error;
        }
    }

    private boolean belongsToPlayer(Agent agent) throws IOException {
        for (String known : PLAYER_FILES) {
            Path path = server.getFile(known);
            if (Files.notExists(path)) {
                continue;
            }
            try (Reader reader = Files.newBufferedReader(path)) {
                for (JsonElement entry : JsonParser.parseReader(reader).getAsJsonArray()) {
                    JsonObject player = entry.getAsJsonObject();
                    boolean sameName = agent.isCalled(player.get("name").getAsString());
                    if (sameName && !player.get("uuid").getAsString().equals(agent.id().toString())) {
                        return true;
                    }
                }
            }
        }
        return false;
    }

    private static PropertyMap looks(Path skin) {
        if (Files.notExists(skin)) {
            return PropertyMap.EMPTY;
        }
        Properties written = new Properties();
        try (Reader reader = Files.newBufferedReader(skin)) {
            written.load(reader);
        } catch (IOException | IllegalArgumentException error) {
            Doorman.LOGGER.warn("Could not read {}: {}", skin, error.toString());
        }
        String value = written.getProperty("value", "");
        String signature = written.getProperty("signature", "");
        return value.isEmpty() || signature.isEmpty()
            ? PropertyMap.EMPTY
            : new PropertyMap(ImmutableMultimap.of("textures", new Property("textures", value, signature)));
    }
}
