package com.coah.claudelogin;

import com.google.gson.stream.JsonWriter;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.io.OutputStreamWriter;
import java.nio.charset.StandardCharsets;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import java.util.function.Function;
import java.util.function.ToIntFunction;
import java.util.regex.Pattern;
import java.util.zip.GZIPOutputStream;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Registry;
import net.minecraft.core.component.DataComponents;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.locale.Language;
import net.minecraft.resources.Identifier;
import net.minecraft.server.MinecraftServer;
import net.minecraft.tags.BlockTags;
import net.minecraft.tags.TagKey;
import net.minecraft.util.context.ContextMap;
import net.minecraft.world.entity.EntityType;
import net.minecraft.world.food.FoodProperties;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.crafting.CraftingRecipe;
import net.minecraft.world.item.crafting.RecipeHolder;
import net.minecraft.world.item.crafting.display.RecipeDisplay;
import net.minecraft.world.item.crafting.display.ShapedCraftingRecipeDisplay;
import net.minecraft.world.item.crafting.display.ShapelessCraftingRecipeDisplay;
import net.minecraft.world.item.crafting.display.SlotDisplay;
import net.minecraft.world.item.crafting.display.SlotDisplayContext;
import net.minecraft.world.level.EmptyBlockGetter;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.block.state.properties.Property;
import net.minecraft.world.phys.AABB;

final class Catalogue {
    private static final Map<String, TagKey<Block>> TOOL_TAGS = toolTags();
    private static final Pattern ENGLISH = Pattern.compile("assets/[^/]+/lang/en_us\\.json");
    private static final List<AABB> WHOLE = List.of(new AABB(0, 0, 0, 1, 1, 1));

    private final MinecraftServer server;
    private final Loader loader;
    private final Map<List<AABB>, Integer> shapes = new LinkedHashMap<>();
    private final List<Item> tools = BuiltInRegistries.ITEM.stream().filter(item -> new ItemStack(item).has(DataComponents.TOOL)).toList();

    Catalogue(MinecraftServer server, Loader loader) {
        this.server = server;
        this.loader = loader;
    }

    void write(OutputStream out) throws IOException {
        GZIPOutputStream packed = new GZIPOutputStream(out);
        JsonWriter json = new JsonWriter(new OutputStreamWriter(packed, StandardCharsets.UTF_8));
        json.beginObject().name("loader").value(loader.name());
        json.name("channels").beginArray();
        for (String channel : loader.channels()) {
            json.value(channel);
        }
        json.endArray();
        writeBlocks(json.name("blocks").beginArray());
        writeShapes(json.endArray().name("shapes").beginArray());
        writeItems(json.endArray().name("items").beginArray());
        writeSpeeds(json.endArray().name("speeds").beginObject());
        writeCreatures(json.endObject().name("entities").beginArray());
        writeNames(json.endArray().name("menus").beginArray(), BuiltInRegistries.MENU);
        writeNames(json.endArray().name("effects").beginArray(), BuiltInRegistries.MOB_EFFECT);
        writeNames(json.endArray().name("sounds").beginArray(), BuiltInRegistries.SOUND_EVENT);
        writeRecipes(json.endArray().name("recipes").beginArray());
        writeWords(json.endArray().name("words").beginObject());
        json.endObject().endObject().flush();
        packed.finish();
    }

    private void writeWords(JsonWriter json) throws IOException {
        Map<String, String> words = new TreeMap<>();
        for (ModFiles mod : loader.mods()) {
            mod.visit("assets", (path, contents) -> {
                if (!ENGLISH.matcher(path).matches()) {
                    return;
                }
                try (InputStream file = contents.open()) {
                    Language.loadFromJson(file, words::put);
                }
            });
        }
        for (Map.Entry<String, String> word : words.entrySet()) {
            json.name(word.getKey()).value(word.getValue());
        }
    }

    private void writeBlocks(JsonWriter json) throws IOException {
        for (Block block : BuiltInRegistries.BLOCK) {
            BlockState usual = block.defaultBlockState();
            List<BlockState> states = block.getStateDefinition().getPossibleStates();
            json.beginObject();
            json.name("name").value(key(BuiltInRegistries.BLOCK, block));
            json.name("first").value(Block.getId(states.getFirst())).name("usual").value(Block.getId(usual));
            json.name("props").beginObject();
            for (Property<?> property : block.getStateDefinition().getProperties()) {
                writeProperty(json, property);
            }
            json.endObject();
            json.name("item").value(BuiltInRegistries.ITEM.getId(block.asItem()));
            json.name("hardness").value(usual.getDestroySpeed(EmptyBlockGetter.INSTANCE, BlockPos.ZERO));
            json.name("resistance").value(block.getExplosionResistance());
            writeLevels(json.name("lights"), states, BlockState::getLightEmission);
            writeLevels(json.name("shades"), states, BlockState::getLightDampening);
            json.name("clear").value(!usual.canOcclude());
            json.name("tools").beginArray();
            for (Map.Entry<String, TagKey<Block>> tag : TOOL_TAGS.entrySet()) {
                if (usual.is(tag.getValue())) {
                    json.value(tag.getKey());
                }
            }
            json.endArray();
            if (usual.requiresCorrectToolForDrops()) {
                json.name("needs").beginArray();
                for (Item tool : tools) {
                    if (new ItemStack(tool).isCorrectToolForDrops(usual)) {
                        json.value(BuiltInRegistries.ITEM.getId(tool));
                    }
                }
                json.endArray();
            }
            json.name("shapes").beginArray();
            for (BlockState state : states) {
                json.value(shapes.computeIfAbsent(boxes(state), boxes -> shapes.size()));
            }
            json.endArray().endObject();
        }
    }

    private static <T extends Comparable<T>> void writeProperty(JsonWriter json, Property<T> property) throws IOException {
        json.name(property.getName()).beginArray();
        for (T value : property.getPossibleValues()) {
            json.value(property.getName(value));
        }
        json.endArray();
    }

    private static void writeLevels(JsonWriter json, List<BlockState> states, ToIntFunction<BlockState> level) throws IOException {
        json.beginArray();
        for (BlockState state : states) {
            json.value(level.applyAsInt(state));
        }
        json.endArray();
    }

    private static List<AABB> boxes(BlockState state) {
        try {
            return state.getCollisionShape(EmptyBlockGetter.INSTANCE, BlockPos.ZERO).toAabbs();
        } catch (RuntimeException needsAWorld) {
            return WHOLE;
        }
    }

    private void writeShapes(JsonWriter json) throws IOException {
        for (List<AABB> boxes : shapes.keySet()) {
            json.beginArray();
            for (AABB box : boxes) {
                json.beginArray();
                json.value(box.minX).value(box.minY).value(box.minZ).value(box.maxX).value(box.maxY).value(box.maxZ);
                json.endArray();
            }
            json.endArray();
        }
    }

    private void writeItems(JsonWriter json) throws IOException {
        for (Item item : BuiltInRegistries.ITEM) {
            ItemStack stack = new ItemStack(item);
            json.beginObject().name("name").value(key(BuiltInRegistries.ITEM, item));
            json.name("label").value(stack.getHoverName().getString());
            json.name("stack").value(stack.getMaxStackSize());
            if (stack.getMaxDamage() > 0) {
                json.name("lasts").value(stack.getMaxDamage());
            }
            FoodProperties food = stack.get(DataComponents.FOOD);
            if (food != null) {
                json.name("food").value(food.nutrition()).name("fills").value(food.saturation());
            }
            json.endObject();
        }
    }

    private void writeSpeeds(JsonWriter json) throws IOException {
        for (Map.Entry<String, TagKey<Block>> tag : TOOL_TAGS.entrySet()) {
            BlockState sample = BuiltInRegistries.BLOCK.stream()
                .map(Block::defaultBlockState).filter(state -> state.is(tag.getValue())).findFirst().orElse(null);
            if (sample == null) {
                continue;
            }
            json.name(tag.getKey()).beginObject();
            for (Item tool : tools) {
                float speed = new ItemStack(tool).getDestroySpeed(sample);
                if (speed > 1) {
                    json.name(String.valueOf(BuiltInRegistries.ITEM.getId(tool))).value(speed);
                }
            }
            json.endObject();
        }
    }

    private static void writeCreatures(JsonWriter json) throws IOException {
        for (EntityType<?> type : BuiltInRegistries.ENTITY_TYPE) {
            json.beginObject().name("name").value(key(BuiltInRegistries.ENTITY_TYPE, type));
            json.name("label").value(type.getDescription().getString());
            json.name("width").value(type.getWidth()).name("height").value(type.getHeight());
            json.name("kind").value(type.getCategory().getName()).endObject();
        }
    }

    private static <T> void writeNames(JsonWriter json, Registry<T> registry) throws IOException {
        for (T entry : registry) {
            json.value(key(registry, entry));
        }
    }

    private void writeRecipes(JsonWriter json) throws IOException {
        ContextMap context = SlotDisplayContext.fromLevel(server.overworld());
        for (RecipeHolder<?> holder : server.getRecipeManager().getRecipes()) {
            if (!(holder.value() instanceof CraftingRecipe recipe) || recipe.isSpecial()) {
                continue;
            }
            for (RecipeDisplay display : recipe.display()) {
                ItemStack made = display.result().resolveForFirstStack(context);
                Function<SlotDisplay, List<ItemStack>> choices = slot -> slot.resolveForStacks(context);
                if (made.isEmpty()) {
                    continue;
                }
                if (display instanceof ShapedCraftingRecipeDisplay shaped) {
                    writeRecipe(json, made, shaped.width(), shaped.ingredients().stream().map(choices).toList());
                } else if (display instanceof ShapelessCraftingRecipeDisplay shapeless) {
                    writeRecipe(json, made, 0, shapeless.ingredients().stream().map(choices).toList());
                }
            }
        }
    }

    private static void writeRecipe(JsonWriter json, ItemStack made, int width, List<List<ItemStack>> slots) throws IOException {
        json.beginObject().name("makes").value(BuiltInRegistries.ITEM.getId(made.getItem())).name("count").value(made.getCount());
        json.name("width").value(width).name("slots").beginArray();
        for (List<ItemStack> choices : slots) {
            json.beginArray();
            for (ItemStack choice : choices) {
                json.value(BuiltInRegistries.ITEM.getId(choice.getItem()));
            }
            json.endArray();
        }
        json.endArray().endObject();
    }

    private static <T> String key(Registry<T> registry, T entry) {
        Identifier id = registry.getKey(entry);
        return Sieve.isVanilla(id) ? id.getPath() : id.toString();
    }

    private static Map<String, TagKey<Block>> toolTags() {
        Map<String, TagKey<Block>> tags = new LinkedHashMap<>();
        tags.put("mineable/pickaxe", BlockTags.MINEABLE_WITH_PICKAXE);
        tags.put("mineable/axe", BlockTags.MINEABLE_WITH_AXE);
        tags.put("mineable/shovel", BlockTags.MINEABLE_WITH_SHOVEL);
        tags.put("mineable/hoe", BlockTags.MINEABLE_WITH_HOE);
        return tags;
    }
}
