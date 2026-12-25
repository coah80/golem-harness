package com.coah.claudelogin;

import com.mojang.datafixers.util.Pair;
import java.lang.reflect.Constructor;
import java.lang.reflect.Field;
import java.lang.reflect.Modifier;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import net.minecraft.core.NonNullList;
import net.minecraft.core.component.DataComponentPatch;
import net.minecraft.core.component.DataComponentType;
import net.minecraft.core.component.DataComponents;
import net.minecraft.core.particles.ParticleOptions;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.network.protocol.Packet;
import net.minecraft.network.protocol.common.ClientboundCustomPayloadPacket;
import net.minecraft.network.protocol.game.ClientGamePacketListener;
import net.minecraft.network.protocol.game.ClientboundBundlePacket;
import net.minecraft.network.protocol.game.ClientboundContainerSetContentPacket;
import net.minecraft.network.protocol.game.ClientboundContainerSetSlotPacket;
import net.minecraft.network.protocol.game.ClientboundLevelParticlesPacket;
import net.minecraft.network.protocol.game.ClientboundRecipeBookAddPacket;
import net.minecraft.network.protocol.game.ClientboundSetCursorItemPacket;
import net.minecraft.network.protocol.game.ClientboundSetEntityDataPacket;
import net.minecraft.network.protocol.game.ClientboundSetEquipmentPacket;
import net.minecraft.network.protocol.game.ClientboundSetPlayerInventoryPacket;
import net.minecraft.network.protocol.game.ClientboundUpdateAdvancementsPacket;
import net.minecraft.network.protocol.game.ClientboundUpdateAttributesPacket;
import net.minecraft.network.protocol.game.ClientboundUpdateRecipesPacket;
import net.minecraft.network.syncher.EntityDataSerializer;
import net.minecraft.network.syncher.EntityDataSerializers;
import net.minecraft.network.syncher.SynchedEntityData;
import net.minecraft.resources.Identifier;
import net.minecraft.world.entity.EquipmentSlot;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.ItemStackTemplate;
import net.minecraft.world.item.component.BundleContents;
import net.minecraft.world.item.component.ItemContainerContents;

final class Sieve {
    private static final Set<EntityDataSerializer<?>> KNOWN_DATA = knownData();
    private static final Constructor<ClientboundUpdateAttributesPacket> ATTRIBUTES =
        Reach.maker(ClientboundUpdateAttributesPacket.class, int.class, List.class);

    private static final Field PARTICLE = Reach.field(ClientboundLevelParticlesPacket.class, "particle");
    private static final int MOST_SLOTS = 256;

    private final Loader loader;

    Sieve(Loader loader) {
        this.loader = loader;
    }

    Object strain(Object packet) throws ReflectiveOperationException {
        return switch (packet) {
            case ClientboundBundlePacket bundle -> strainAll(bundle);
            case ClientboundCustomPayloadPacket payload ->
                isVanilla(payload.payload().type().id()) ? packet : loader.inPlainWords(payload.payload());
            case ClientboundRecipeBookAddPacket _, ClientboundUpdateRecipesPacket _, ClientboundUpdateAdvancementsPacket _ -> null;
            case ClientboundLevelParticlesPacket particles ->
                isVanilla(BuiltInRegistries.PARTICLE_TYPE.getKey(((ParticleOptions) PARTICLE.get(particles)).getType())) ? packet : null;
            case ClientboundContainerSetContentPacket window -> new ClientboundContainerSetContentPacket(
                window.containerId(), window.stateId(), window.items().stream().map(Sieve::plain).toList(), plain(window.carriedItem())
            );
            case ClientboundContainerSetSlotPacket slot -> new ClientboundContainerSetSlotPacket(
                slot.getContainerId(), slot.getStateId(), slot.getSlot(), plain(slot.getItem())
            );
            case ClientboundSetCursorItemPacket cursor -> new ClientboundSetCursorItemPacket(plain(cursor.contents()));
            case ClientboundSetPlayerInventoryPacket slot -> new ClientboundSetPlayerInventoryPacket(slot.slot(), plain(slot.contents()));
            case ClientboundSetEquipmentPacket worn -> new ClientboundSetEquipmentPacket(worn.getEntity(), plainly(worn.getSlots()));
            case ClientboundSetEntityDataPacket data -> new ClientboundSetEntityDataPacket(data.id(), known(data.packedItems()));
            case ClientboundUpdateAttributesPacket traits -> ATTRIBUTES.newInstance(traits.getEntityId(), traits.getValues().stream()
                .filter(trait -> isVanilla(BuiltInRegistries.ATTRIBUTE.getKey(trait.attribute().value()))).toList());
            default -> packet;
        };
    }

    static boolean isVanilla(Identifier id) {
        return id != null && id.getNamespace().equals("minecraft");
    }

    private static boolean isForeign(DataComponentType<?> type) {
        return !isVanilla(BuiltInRegistries.DATA_COMPONENT_TYPE.getKey(type));
    }

    @SuppressWarnings("unchecked")
    private Object strainAll(ClientboundBundlePacket bundle) throws ReflectiveOperationException {
        List<Packet<? super ClientGamePacketListener>> kept = new ArrayList<>();
        for (Packet<? super ClientGamePacketListener> packet : bundle.subPackets()) {
            Object strained = strain(packet);
            if (strained != null) {
                kept.add((Packet<? super ClientGamePacketListener>) strained);
            }
        }
        return new ClientboundBundlePacket(kept);
    }

    private static ItemStack plain(ItemStack stack) {
        if (stack.isEmpty()) {
            return stack;
        }
        DataComponentPatch patch = stack.getComponentsPatch().forget(Sieve::isForeign);
        ItemStack plain = new ItemStack(stack.typeHolder(), stack.getCount(), patch);
        ItemContainerContents stored = plain.get(DataComponents.CONTAINER);
        if (stored != null) {
            NonNullList<ItemStack> slots = NonNullList.withSize(MOST_SLOTS, ItemStack.EMPTY);
            stored.copyInto(slots);
            plain.set(DataComponents.CONTAINER, ItemContainerContents.fromItems(slots.stream().map(Sieve::plain).toList()));
        }
        BundleContents carried = plain.get(DataComponents.BUNDLE_CONTENTS);
        if (carried != null) {
            plain.set(DataComponents.BUNDLE_CONTENTS, new BundleContents(carried.items().stream()
                .map(item -> ItemStackTemplate.fromNonEmptyStack(plain(item.create()))).toList()));
        }
        return plain;
    }

    private static List<Pair<EquipmentSlot, ItemStack>> plainly(List<Pair<EquipmentSlot, ItemStack>> slots) {
        return slots.stream().map(slot -> Pair.of(slot.getFirst(), plain(slot.getSecond()))).toList();
    }

    private static List<SynchedEntityData.DataValue<?>> known(List<SynchedEntityData.DataValue<?>> values) {
        List<SynchedEntityData.DataValue<?>> kept = new ArrayList<>();
        for (SynchedEntityData.DataValue<?> value : values) {
            if (value.serializer() == EntityDataSerializers.ITEM_STACK) {
                kept.add(new SynchedEntityData.DataValue<>(value.id(), EntityDataSerializers.ITEM_STACK, plain((ItemStack) value.value())));
            } else if (KNOWN_DATA.contains(value.serializer())) {
                kept.add(value);
            }
        }
        return kept;
    }

    private static Set<EntityDataSerializer<?>> knownData() {
        Set<EntityDataSerializer<?>> known = new HashSet<>();
        try {
            for (Field field : EntityDataSerializers.class.getDeclaredFields()) {
                if (Modifier.isPublic(field.getModifiers()) && field.get(null) instanceof EntityDataSerializer<?> serializer) {
                    known.add(serializer);
                }
            }
        } catch (IllegalAccessException error) {
            throw new IllegalStateException(error);
        }
        return known;
    }
}
