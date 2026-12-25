const AFTER_MOB = [
  ['1.17', 16],
  ['1.15', 15],
  ['1.14', 14],
  ['1.10', 12],
  ['1.9', 11]
]
const AFTER_BASE = [
  ['1.17', 8],
  ['1.14', 7],
  ['1.10', 6],
  ['1.9', 5]
]
const later = (spots, by) => spots.map(([since, spot]) => [since, spot + by])
const SPOTS = {
  baby: [...AFTER_MOB, ['1.8', 12]],
  client_flags: [...later(AFTER_MOB, -1), ['1.8', 10]],
  health: [
    ['1.17', 9],
    ['1.14', 8],
    ['1.10', 7],
    ['1.8', 6]
  ],
  rotation: [...later(AFTER_BASE, 1), ['1.8', 9]],
  size: [...AFTER_MOB, ['1.8', 16]],
  swell_dir: [...AFTER_MOB, ['1.8', 16]],
  wool: [...later(AFTER_MOB, 1), ['1.8', 16]]
}
const BORN_OLD = /zombie/

function traitsOf (bot, entity) {
  const names = bot.registry.entitiesByName[entity.name]?.metadataKeys
  const spotOf = name =>
    names ? names.indexOf(name) : SPOTS[name]?.find(([since]) => bot.registry.version['>='](since))?.[1]
  return name => entity.metadata?.[spotOf(name) ?? -1]
}

function isBaby (bot, entity) {
  const young = traitsOf(bot, entity)('baby')
  return typeof young === 'number' ? (BORN_OLD.test(entity.name) ? young === 1 : young < 0) : young === true
}

module.exports = { isBaby, traitsOf }
