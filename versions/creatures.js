const minecraftData = require('minecraft-data')

const NAMES_NOW = {
  ender_crystal: 'end_crystal',
  entity_horse: 'horse',
  evocation_illager: 'evoker',
  eye_of_ender_signal: 'eye_of_ender',
  falling_sand: 'falling_block',
  fireworks_rocket_entity: 'firework_rocket',
  fishing_float: 'fishing_bobber',
  fishing_hook: 'fishing_bobber',
  illusion_illager: 'illusioner',
  lava_slime: 'magma_cube',
  minecart_rideable: 'minecart',
  mushroom_cow: 'mooshroom',
  ozelot: 'ocelot',
  pig_zombie: 'zombie_pigman',
  primed_tnt: 'tnt',
  snow_man: 'snow_golem',
  snowman: 'snow_golem',
  thrown_egg: 'egg',
  thrown_enderpearl: 'ender_pearl',
  thrown_exp_bottle: 'experience_bottle',
  thrown_potion: 'potion',
  villager_golem: 'iron_golem',
  vindication_illager: 'vindicator',
  wither_boss: 'wither',
  xp_bottle: 'experience_bottle',
  xp_orb: 'experience_orb'
}

const snake = name =>
  name
    .replace(/ /g, '')
    .replace(/(?<=[a-z])[A-Z]/g, '_$&')
    .toLowerCase()

module.exports = function renameCreatures (version) {
  const data = minecraftData(version)
  if (data.version['>=']('1.13')) return
  for (const creature of data.entitiesArray) {
    const name = snake(creature.name)
    creature.name = NAMES_NOW[name] || name
  }
  data.entitiesByName = Object.fromEntries(data.entitiesArray.map(creature => [creature.name, creature]))
}
