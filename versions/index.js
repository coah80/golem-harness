const lists = require('minecraft-data/data')
const minecraftData = require('minecraft-data')
const support = require('mineflayer/lib/version')

const OLDEST = 47
const RELEASE = /^\d+(\.\d+)+$/
const HOTFIX = /^(\d{2,}\.\d+)\.(\d+)$/

const known = minecraftData.versionsByMinecraftVersion.pc
const byProtocol = minecraftData.postNettyVersionsByProtocolVersion.pc

function spoken () {
  const newest = known[support.latestSupportedVersion].version
  return Object.keys(lists.pc)
    .map(name => known[name])
    .filter(
      version =>
        version && RELEASE.test(version.minecraftVersion) && version.version >= OLDEST && version.version <= newest
    )
    .sort((a, b) => a.version - b.version || a.dataVersion - b.dataVersion)
}

function teachHotfix (name, protocol) {
  const [, drop] = name.match(HOTFIX) || []
  const parent = drop && known[drop]
  if (!parent || !lists.pc[drop]) return false
  const version = {
    ...parent,
    minecraftVersion: name,
    version: protocol,
    dataVersion: parent.dataVersion + Number(name.match(HOTFIX)[2])
  }
  known[name] = version
  byProtocol[protocol] = [version, ...(byProtocol[protocol] || [])]
  lists.pc[name] = Object.create(lists.pc[drop], { version: { value: version } })
  if (protocol > known[support.latestSupportedVersion].version) support.latestSupportedVersion = name
  return true
}

function sameProtocol (protocol, name) {
  const shared = spoken().filter(version => version.version === protocol)
  return shared.find(version => version.minecraftVersion === name) || shared.at(-1)
}

function choose ({ name, protocol }) {
  const native = sameProtocol(protocol, name)
  if (native) return { speak: native.minecraftVersion, hop: false }
  if (teachHotfix(name, protocol)) return { speak: name, hop: false }
  const nearest = spoken().find(version => version.version > protocol) || spoken().at(-1)
  return { speak: nearest.minecraftVersion, hop: true }
}

function teach ({ name, protocol, speak }) {
  if (name === speak && !known[name]) teachHotfix(name, protocol)
}

function byName (name) {
  if (!known[name]) throw new Error(`no Minecraft ${name} is known, leave MC_VERSION=auto`)
  return { name, protocol: known[name].version }
}

function teachSounds (version, names) {
  const sounds = names.map((name, id) => ({ id, name }))
  Object.assign(minecraftData(version), {
    sounds,
    soundsArray: sounds,
    soundsByName: Object.fromEntries(sounds.map(sound => [sound.name, sound]))
  })
}

module.exports = { byName, choose, spoken, teach, teachSounds }
