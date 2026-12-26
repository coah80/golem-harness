const { spawnSync } = require('child_process')
const fs = require('fs')
const path = require('path')
const zlib = require('zlib')
const minecraftData = require('minecraft-data')
const { teach, teachSounds } = require('.')
const renameCreatures = require('./creatures')
const { learnMods } = require('./mods')
const { learnRecipes } = require('./recipes')

const GAME = path.join(__dirname, '..', 'game')
const FILE = path.resolve('session.json')
const SCOUT = path.join(__dirname, '..', 'tools', 'scout.js')

const hasSideDoor = () => Boolean(process.env.SIDE_DOOR)

function save (session) {
  fs.writeFileSync(`${FILE}.part`, JSON.stringify(session, null, 2))
  fs.renameSync(`${FILE}.part`, FILE)
}

function open ({ host, port, version }) {
  const { status } = spawnSync(process.execPath, [SCOUT, `${host}:${port}`, version], {
    stdio: ['ignore', 'inherit', 'inherit']
  })
  if (status !== 0) process.exit(1)
  const session = JSON.parse(fs.readFileSync(FILE, 'utf8'))
  teach(session)
  renameCreatures(session.speak)
  const read = file => file && JSON.parse(fs.readFileSync(file, 'utf8'))
  const catalogue = session.catalogue && JSON.parse(zlib.gunzipSync(fs.readFileSync(session.catalogue)))
  const sounds = catalogue ? catalogue.sounds : read(session.sounds)
  if (catalogue) learnMods(session.speak, catalogue)
  else if (session.recipes) learnRecipes(minecraftData(session.speak), read(session.recipes))
  if (sounds) teachSounds(session.speak, sounds)
  return { ...session, channels: catalogue?.channels || [] }
}

module.exports = { GAME, hasSideDoor, open, save }
