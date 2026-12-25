const fs = require('fs')
const path = require('path')
const { ping } = require('minecraft-protocol')
const { byName, choose } = require('../versions')
const door = require('../versions/door')
const GameFiles = require('../versions/gamefiles')
const { GAME, loginKey, save } = require('../versions/session')

const NUMBERS = /\d+\.\d+(\.\d+)?/
const MODS = path.join(GAME, 'mods')
const CATALOGUE = path.join(GAME, 'catalogue.json.gz')
const NO_MODS = { extras: [], catalogue: null }

const say = text => console.log(`[scout] ${text}`)

async function greet (host, port) {
  const { version } = await ping({ host, port, closeTimeout: 15000 })
  const [name] = String(version?.name).match(NUMBERS) || []
  if (!version?.protocol) throw new Error('the server did not say which version it runs')
  return { name: name || '', protocol: version.protocol }
}

async function collectMods (ask, mods) {
  fs.mkdirSync(MODS, { recursive: true })
  const files = mods.map(({ hash }) => `${hash}.zip`)
  for (const old of fs.readdirSync(MODS)) if (!files.includes(old)) fs.rmSync(path.join(MODS, old))
  for (const { id, hash } of mods) {
    const file = path.join(MODS, `${hash}.zip`)
    if (fs.existsSync(file)) continue
    say(`getting the pictures of ${id} from the server`)
    fs.writeFileSync(`${file}.part`, await ask(`mod ${hash}`))
    fs.renameSync(`${file}.part`, file)
  }
  return files.map(file => path.join(MODS, file))
}

async function meetMods (at, hop) {
  const key = loginKey()
  if (!key) return NO_MODS
  const { ask } = door({ ...at, key })
  try {
    const { modded, mods } = JSON.parse(await ask('mods'))
    if (!modded) return NO_MODS
    if (hop) throw new Error('mods only work on versions this bot speaks itself')
    const extras = await collectMods(ask, mods)
    fs.writeFileSync(CATALOGUE, await ask('catalogue'))
    say(`the server has mods, ${mods.length} of them with pictures`)
    return { extras, catalogue: CATALOGUE }
  } catch (e) {
    if (!(e instanceof door.NoDoor)) throw e
    say(`${e.message}, so mods cannot be learned`)
    return NO_MODS
  }
}

async function scout (target, wanted = 'auto') {
  const [, host, given] = target.match(/^(.*?)(?::(\d+))?$/)
  const port = Number(given) || 25565
  const server = wanted === 'auto' ? await greet(host, port) : byName(wanted)
  const { speak, hop } = choose(server)
  say(
    `the server runs ${server.name || `protocol ${server.protocol}`}, speaking ${speak}${hop ? ' through ViaProxy' : ''}`
  )
  const files = new GameFiles(GAME, say)
  const { extras, catalogue } = await meetMods({ host, port, protocol: server.protocol }, hop)
  const { jar, models, recipes, sounds } = await files.everything(speak)
  save({
    ...server,
    speak,
    translator: hop ? await files.translator() : null,
    catalogue,
    recipes,
    sounds,
    looks: { jar, models, extras }
  })
  say('ready')
}

scout(...process.argv.slice(2)).catch(e => {
  console.error(`[scout] ${e.message}`)
  process.exit(1)
})
