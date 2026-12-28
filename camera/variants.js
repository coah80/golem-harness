const DYES = require('../versions/dyes')

const LLAMAS = ['creamy', 'white', 'brown', 'gray']
const WORDS = {
  axolotl: ['lucy', 'wild', 'gold', 'cyan', 'blue'],
  cat: [
    'tabby',
    'black',
    'red',
    'siamese',
    'british_shorthair',
    'calico',
    'persian',
    'ragdoll',
    'white',
    'jellie',
    'all_black'
  ],
  cushion: DYES,
  fox: ['', 'snow'],
  frog: ['temperate', 'warm', 'cold'],
  horse: ['white', 'creamy', 'chestnut', 'brown', 'black', 'gray', 'darkbrown'],
  llama: LLAMAS,
  mooshroom: ['red', 'brown'],
  parrot: ['red_blue', 'blue', 'green', 'yellow_blue', 'grey'],
  rabbit: ['brown', 'white', 'black', 'white_splotched', 'gold', 'salt'],
  shulker: [...DYES, ''],
  trader_llama: LLAMAS
}
const KEYS = { cushion: 'color', fox: 'type', horse: 'type_variant', mooshroom: 'type', rabbit: 'type', shulker: 'color' }
const UNSAID = { cushion: 'white' }
const HOMES = ['desert', 'jungle', 'plains', 'savanna', 'snow', 'swamp', 'taiga']
const JOBS = [
  null,
  'armorer',
  'butcher',
  'cartographer',
  'cleric',
  'farmer',
  'fisherman',
  'fletcher',
  'leatherworker',
  'librarian',
  'mason',
  'nitwit',
  'shepherd',
  'toolsmith',
  'weaponsmith'
]
const DATA_DRIVEN = /_variant$/

const listed = new WeakMap()

function keysOf (bot) {
  if (!listed.has(bot)) {
    const lists = new Map()
    bot._client.on('registry_data', ({ id, entries }) => {
      if (DATA_DRIVEN.test(id) && entries)
        lists.set(
          id,
          entries.map(({ key }) => key)
        )
    })
    listed.set(bot, lists)
  }
  return listed.get(bot)
}

const choice = value => (typeof value === 'object' && value ? (value.variantId ?? value.id ?? value.value) : value)

function variantOf (bot, name, read) {
  const data = read('villager_data')
  if (data)
    return {
      home: HOMES[data.villagerType ?? data.type] || 'plains',
      job: JOBS[data.villagerProfession ?? data.profession] || null
    }
  const value = choice(read(KEYS[name] || 'variant'))
  if (typeof value !== 'number') return UNSAID[name] && { word: UNSAID[name] }
  const key = keysOf(bot).get(`minecraft:${name}_variant`)?.[value]
  return key ? { key } : { word: WORDS[name]?.[value & 255] || undefined }
}

module.exports = { JOBS, keysOf, variantOf }
