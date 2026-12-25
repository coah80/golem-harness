const minecraftData = require('minecraft-data')
const { states } = require('minecraft-protocol')
const { learnRecipes } = require('./recipes')

const BASE_KEYS = 'pose'
const LIVING_KEYS = 'mob_flags'
const KINDS = { ambient: 'ambient', creature: 'animal', misc: 'other', monster: 'hostile' }

const titled = name =>
  name
    .split(':')
    .pop()
    .split('_')
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ')
const refill = (kept, entries, key) => {
  for (const old of Object.keys(kept)) delete kept[old]
  for (const entry of entries) kept[entry[key]] = entry
}
const relist = (array, entries) => array.splice(0, array.length, ...entries)

function propertyOf ([name, values]) {
  if (values.join() === 'true,false') return { name, type: 'bool', num_values: 2 }
  return {
    name,
    type: values.every(value => /^\d+$/.test(value)) ? 'int' : 'enum',
    num_values: values.length,
    values
  }
}

function learnBlocks (data, { blocks, shapes }) {
  const { blocksByName: known, blockCollisionShapes: solid } = data
  const listed = blocks.map((about, id) => {
    const boxes = about.shapes.map(shape => shapes[shape])
    const usual = about.usual - about.first
    const isSolid = shapes[about.shapes[usual]].length > 0
    return {
      displayName: titled(about.name),
      hardness: about.hardness,
      resistance: about.resistance,
      stackSize: 64,
      diggable: about.hardness >= 0,
      material: about.tools.join(';') || 'default',
      transparent: about.clear,
      emitLight: about.lights?.[usual],
      filterLight: about.shades?.[usual],
      drops: [about.item],
      boundingBox: isSolid ? 'block' : 'empty',
      ...known[about.name],
      id,
      name: about.name,
      defaultState: about.usual,
      minStateId: about.first,
      maxStateId: about.first + boxes.length - 1,
      states: Object.entries(about.props).map(propertyOf),
      lights: about.lights,
      shades: about.shades,
      harvestTools: about.needs && Object.fromEntries(about.needs.map(tool => [tool, true]))
    }
  })
  solid.shapes = shapes
  solid.blocks = Object.fromEntries(blocks.map(({ name, shapes: own }) => [name, own]))
  relist(data.blocksArray, listed)
  refill(data.blocks, listed, 'id')
  refill(data.blocksByName, listed, 'name')
  for (const block of listed) {
    for (let state = block.minStateId; state <= block.maxStateId; state++) data.blocksByStateId[state] = block
  }
}

function learnItems (data, { items }) {
  const listed = items.map(({ name, label, stack, lasts }, id) => ({
    displayName: label,
    stackSize: stack,
    ...(lasts ? { maxDurability: lasts } : {}),
    components: {},
    ...data.itemsByName[name],
    id,
    name
  }))
  const foods = items
    .map((about, id) => ({ ...about, id }))
    .filter(({ food }) => food)
    .map(({ id, name, label, stack, food, fills }) => ({
      id,
      name,
      stackSize: stack,
      displayName: label,
      foodPoints: food,
      saturation: fills,
      effectiveQuality: food + fills,
      saturationRatio: fills / food
    }))
  for (const [kind, entries] of [
    ['items', listed],
    ['foods', foods]
  ]) {
    relist(data[`${kind}Array`], entries)
    refill(data[kind], entries, 'id')
    refill(data[`${kind}ByName`], entries, 'name')
  }
}

function learnSpeeds (data, { blocks, speeds }) {
  const kinds = new Set([
    ...Object.keys(data.materials),
    ...blocks.map(({ tools }) => tools.join(';')).filter(Boolean)
  ])
  for (const kind of kinds) {
    const known = (data.materials[kind] = { ...data.materials[kind] })
    for (const tool of kind.split(';')) {
      for (const [item, speed] of Object.entries(speeds[tool] || {})) known[item] = Math.max(known[item] || 0, speed)
    }
  }
}

function learnCreatures (data, { entities }) {
  const { metadataKeys: keys = [] } = data.entitiesByName.zombie
  const upTo = key => keys.slice(0, keys.indexOf(key) + 1)
  const listed = entities.map(({ name, label, width, height, kind }, id) => ({
    displayName: label,
    width,
    height,
    type: KINDS[kind] || 'mob',
    category: 'UNKNOWN',
    metadataKeys: upTo(kind === 'misc' ? BASE_KEYS : LIVING_KEYS),
    ...data.entitiesByName[name],
    id,
    internalId: id,
    name
  }))
  relist(data.entitiesArray, listed)
  refill(data.entities, listed, 'id')
  refill(data.entitiesByName, listed, 'name')
}

function learnEffects (data, { effects }) {
  const fresh = effects
    .map((name, id) => ({ id, name, displayName: titled(name), type: 'good' }))
    .slice(data.effectsArray.length)
  data.effectsArray.push(...fresh)
  for (const effect of fresh) {
    data.effects[effect.id] = effect
    data.effectsByName[effect.name] = effect
  }
}

function learnMods (version, catalogue) {
  const data = minecraftData(version)
  for (const learn of [learnBlocks, learnItems, learnSpeeds, learnCreatures, learnEffects]) learn(data, catalogue)
  learnRecipes(data, catalogue.recipes)
  data.menus = catalogue.menus.map(name => (name.includes(':') ? name : `minecraft:${name}`))
  Object.assign(data.language, catalogue.words)
}

function claimChannels (client, channels) {
  if (!channels.length) return
  client.on('state', state => {
    if (state === states.CONFIGURATION)
      client.write('custom_payload', { channel: 'minecraft:register', data: Buffer.from(channels.join('\0')) })
  })
}

module.exports = { claimChannels, learnMods }
