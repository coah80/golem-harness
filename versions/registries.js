const nbt = require('prismarine-nbt')

const LISTS = {
  'minecraft:worldgen/biome': ['biomes', 'biomesByName'],
  'minecraft:enchantment': ['enchantments', 'enchantmentsByName']
}

const bare = key => key.replace('minecraft:', '')

module.exports = function followRegistries (bot) {
  const sent = new Map()

  const rename = () => {
    for (const [list, keys] of sent) {
      const [byId, byName] = LISTS[list]
      const [ids, names] = [bot.registry?.[byId], bot.registry?.[byName]]
      if (!ids || !names) continue
      const listed = keys.map(({ id, key }) => ({ displayName: bare(key), ...names[bare(key)], id, name: bare(key) }))
      for (const entry of listed) {
        ids[entry.id] = entry
        names[entry.name] = entry
      }
    }
  }
  const takeCodec = codec => {
    const lists = codec ? nbt.simplify(codec) : {}
    for (const list of Object.keys(LISTS)) {
      const entries = lists[list]?.value
      if (entries)
        sent.set(
          list,
          entries.map(({ id, name }) => ({ id, key: name }))
        )
    }
  }

  bot._client.on('registry_data', ({ id, entries, codec }) => {
    if (LISTS[id] && entries)
      sent.set(
        id,
        entries.map(({ key }, index) => ({ id: index, key }))
      )
    else takeCodec(codec)
    setImmediate(rename)
  })
  bot._client.on('login', ({ dimensionCodec }) => {
    takeCodec(dimensionCodec)
    setImmediate(rename)
  })
  bot.once('spawn', rename)
}
