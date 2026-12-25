const nbt = require('prismarine-nbt')

const BIOMES = 'minecraft:worldgen/biome'

module.exports = bot => {
  let sent = null
  const takeCodec = codec => {
    const biomes = codec && nbt.simplify(codec)[BIOMES]?.value
    if (biomes) sent = biomes.map(({ id, name, element }) => ({ id, key: name, element }))
  }
  bot._client.on('registry_data', ({ id, entries, codec }) => {
    if (id === BIOMES && entries)
      sent = entries.map(({ key, value }, index) => ({ id: index, key, element: value && nbt.simplify(value) }))
    else takeCodec(codec)
  })
  bot._client.on('login', ({ dimensionCodec }) => takeCodec(dimensionCodec))
  const usual = ({ id, name, temperature, rainfall }) => ({
    id,
    key: name,
    element: { temperature, downfall: rainfall }
  })
  return () => sent || bot.registry.biomesArray.map(usual)
}
