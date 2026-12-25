import java.io.BufferedReader;
import java.lang.reflect.Field;
import java.lang.reflect.Method;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.StringJoiner;

public class GameData {
    static final String GEOMETRY = "net.minecraft.client.model.geom.";
    static final Map<String, String> types = new HashMap<>();
    static final Map<String, String> members = new HashMap<>();

    static void learnNames(Path mappings) throws Exception {
        String type = null;
        try (BufferedReader lines = Files.newBufferedReader(mappings)) {
            for (String line = lines.readLine(); line != null; line = lines.readLine()) {
                if (line.startsWith("#")) continue;
                String[] sides = line.strip().split(" -> ");
                if (!line.startsWith(" ")) {
                    type = sides[0];
                    types.put(type, sides[1].replace(":", ""));
                    continue;
                }
                String known = sides[0].substring(sides[0].lastIndexOf(' ') + 1);
                boolean method = known.contains("(");
                if (method && !known.endsWith("()")) continue;
                members.put(types.get(type) + "." + known, sides[1]);
            }
        }
    }

    static Class<?> type(String name) throws Exception {
        return Class.forName(types.getOrDefault(name, name));
    }

    static Object call(Class<?> type, Object on, String name) throws Exception {
        for (Class<?> at = type; at != null; at = at.getSuperclass()) {
            String real = members.getOrDefault(at.getName() + "." + name + "()", name);
            for (Method method : at.getDeclaredMethods()) {
                if (!method.getName().equals(real) || method.getParameterCount() > 0) continue;
                method.setAccessible(true);
                return method.invoke(on);
            }
        }
        throw new NoSuchMethodException(type.getName() + "." + name);
    }

    static Field field(Class<?> type, String name) {
        for (Class<?> at = type; at != null; at = at.getSuperclass()) {
            String real = members.getOrDefault(at.getName() + "." + name, name);
            for (Field field : at.getDeclaredFields()) {
                if (!field.getName().equals(real)) continue;
                field.setAccessible(true);
                return field;
            }
        }
        return null;
    }

    static Object get(Object on, String name) throws Exception {
        return field(on.getClass(), name).get(on);
    }

    static String number(Object value) {
        float exact = Math.round(((Number) value).floatValue() * 100000f) / 100000f;
        return exact == (long) exact ? String.valueOf((long) exact) : String.valueOf(exact);
    }

    static String numbers(Object on, String... names) throws Exception {
        StringJoiner list = new StringJoiner(",", "[", "]");
        for (String name : names) list.add(number(field(on.getClass(), name) == null ? 1f : get(on, name)));
        return list.toString();
    }

    static String vertex(Object vertex) throws Exception {
        Field position = field(vertex.getClass(), "pos");
        String at = numbers(position == null ? vertex : position.get(vertex), "x", "y", "z");
        return at.substring(0, at.length() - 1) + "," + numbers(vertex, "u", "v").substring(1);
    }

    static String quads(Object part) throws Exception {
        StringJoiner quads = new StringJoiner(",", "[", "]");
        for (Object cube : (List<?>) get(part, "cubes")) {
            for (Object polygon : (Object[]) get(cube, "polygons")) {
                if (polygon == null) continue;
                StringJoiner corners = new StringJoiner(",", "[", "]");
                for (Object vertex : (Object[]) get(polygon, "vertices")) corners.add(vertex(vertex));
                quads.add("{\"corners\":" + corners + ",\"normal\":" + numbers(get(polygon, "normal"), "x", "y", "z") + "}");
            }
        }
        return quads.toString();
    }

    static String part(Object part) throws Exception {
        StringJoiner children = new StringJoiner(",", "{", "}");
        for (Map.Entry<?, ?> child : ((Map<?, ?>) get(part, "children")).entrySet()) {
            children.add("\"" + child.getKey() + "\":" + part(child.getValue()));
        }
        return "{\"at\":" + numbers(part, "x", "y", "z")
            + ",\"turn\":" + numbers(part, "xRot", "yRot", "zRot")
            + ",\"scale\":" + numbers(part, "xScale", "yScale", "zScale")
            + ",\"quads\":" + quads(part) + ",\"children\":" + children + "}";
    }

    static void wake() throws Exception {
        try {
            call(type("net.minecraft.SharedConstants"), null, "tryDetectVersion");
        } catch (NoSuchMethodException older) {
            System.err.println("this version needs no detecting");
        }
        call(type("net.minecraft.server.Bootstrap"), null, "bootStrap");
    }

    static String creatures() throws Exception {
        StringJoiner models = new StringJoiner(",\n", "{\n", "\n}\n");
        Map<?, ?> layers = (Map<?, ?>) call(type(GEOMETRY + "LayerDefinitions"), null, "createRoots");
        for (Map.Entry<?, ?> layer : layers.entrySet()) {
            Object root = call(layer.getValue().getClass(), layer.getValue(), "bakeRoot");
            models.add("\"" + layer.getKey() + "\":" + part(root));
        }
        return models.toString();
    }

    static Class<?> registries() throws Exception {
        try {
            return type("net.minecraft.core.registries.BuiltInRegistries");
        } catch (ClassNotFoundException older) {
            return type("net.minecraft.core.Registry");
        }
    }

    static String sounds() throws Exception {
        StringJoiner names = new StringJoiner(",\n", "[\n", "\n]\n");
        for (Object sound : (Iterable<?>) field(registries(), "SOUND_EVENT").get(null)) {
            names.add("\"" + String.valueOf(get(sound, "location")).replace("minecraft:", "") + "\"");
        }
        return names.toString();
    }

    public static void main(String[] args) throws Exception {
        Path folder = Path.of(args[0]);
        Path names = folder.resolve("names.txt");
        if (Files.exists(names)) learnNames(names);
        wake();
        for (int i = 1; i < args.length; i++) {
            String found = args[i].equals("sounds") ? sounds() : creatures();
            Files.writeString(folder.resolve(args[i] + ".json.part"), found);
        }
        System.exit(0);
    }
}
