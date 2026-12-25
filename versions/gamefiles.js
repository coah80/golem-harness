const { execFileSync } = require('child_process')
const { createHash, randomUUID } = require('crypto')
const fs = require('fs')
const path = require('path')
const fetchOutside = require('./outside')
const { recipesIn } = require('./recipes')

const MANIFEST = 'https://piston-meta.mojang.com/mc/game/version_manifest_v2.json'
const VIAPROXY = {
  url: 'https://github.com/ViaVersion/ViaProxy/releases/download/v3.5.1/ViaProxy-3.5.1.jar',
  sha1: 'a9234631abec90fc12fc923b9094317603e0cf67'
}
const READER = path.join(__dirname, '..', 'tools', 'GameData.java')
const FIRST_NAMED_BLOCKS = [1, 13, 2]
const FIRST_CLASS_NAMES = [1, 14, 4]
const FIRST_MODELS = [1, 17, 1]
const AT_ONCE = 8

const numbers = name => name.split('.').map(Number)
const before = (a, b) => {
  const index = [0, 1, 2].find(i => (a[i] || 0) !== (b[i] || 0))
  return index !== undefined && (a[index] || 0) < (b[index] || 0)
}
const atLeast = (name, oldest) => (before(numbers(name), oldest) ? oldest.join('.') : name)

function replace (file, data) {
  fs.mkdirSync(path.dirname(file), { recursive: true })
  const part = `${file}.${randomUUID()}`
  fs.writeFileSync(part, data)
  fs.renameSync(part, file)
  return file
}

async function download ({ url, sha1 }, file) {
  if (fs.existsSync(file)) return file
  const data = await fetchOutside(url)
  if (sha1 && createHash('sha1').update(data).digest('hex') !== sha1)
    throw new Error(`${path.basename(file)} did not download cleanly`)
  return replace(file, data)
}

module.exports = class GameFiles {
  constructor (folder, say = () => {}) {
    this.folder = folder
    this.say = say
  }

  async about (version) {
    const file = path.join(this.folder, version, 'version.json')
    if (!fs.existsSync(file)) {
      this.manifest = this.manifest || JSON.parse(await fetchOutside(MANIFEST))
      const listed = this.manifest.versions.find(({ id }) => id === version)
      if (!listed) throw new Error(`Mojang lists no Minecraft ${version}`)
      await download(listed, file)
    }
    return JSON.parse(fs.readFileSync(file, 'utf8'))
  }

  async client (version) {
    const file = path.join(this.folder, version, 'client.jar')
    if (!fs.existsSync(file)) this.say(`downloading the ${version} game files`)
    return download((await this.about(version)).downloads.client, file)
  }

  async insides (version, kinds) {
    const folder = path.join(this.folder, version)
    const files = Object.fromEntries(kinds.map(kind => [kind, path.join(folder, `${kind}.json`)]))
    const missing = kinds.filter(kind => !fs.existsSync(files[kind]))
    if (!missing.length) return files
    this.say(`reading the ${version} ${missing.join(' and ')}`)
    const { downloads, libraries } = await this.about(version)
    const jar = await this.client(version)
    const borrowed = path.join(folder, 'libraries')
    const wanted = libraries
      .map(({ downloads: { artifact } = {} }) => artifact)
      .filter(artifact => artifact && !/natives/.test(artifact.path))
    for (let i = 0; i < wanted.length; i += AT_ONCE) {
      await Promise.all(
        wanted
          .slice(i, i + AT_ONCE)
          .map(artifact => download(artifact, path.join(borrowed, path.basename(artifact.path))))
      )
    }
    if (downloads.client_mappings) await download(downloads.client_mappings, path.join(folder, 'names.txt'))
    const classes = [jar, path.join(borrowed, '*')].join(path.delimiter)
    execFileSync(process.env.JAVA || 'java', ['-Xmx512m', '-cp', classes, READER, folder, ...missing], {
      cwd: folder,
      stdio: ['ignore', 'ignore', 'pipe']
    })
    for (const kind of missing) fs.renameSync(`${files[kind]}.part`, files[kind])
    for (const leftover of ['libraries', 'names.txt', 'logs'])
      fs.rmSync(path.join(folder, leftover), { recursive: true, force: true })
    return files
  }

  async attempt (version, kinds) {
    return this.insides(version, kinds).catch(e => {
      this.say(`could not read the ${version} ${kinds.join(' and ')}: ${e.message.split('\n')[0]}`)
      return {}
    })
  }

  async translator () {
    const file = path.join(this.folder, path.basename(VIAPROXY.url))
    if (!fs.existsSync(file)) this.say('downloading ViaProxy, which translates between versions')
    return download(VIAPROXY, file)
  }

  async recipes (version) {
    if (before(numbers(version), FIRST_NAMED_BLOCKS)) return null
    const file = path.join(this.folder, version, 'recipes.json')
    if (!fs.existsSync(file)) replace(file, JSON.stringify(recipesIn(await this.client(version))))
    return file
  }

  async everything (version) {
    const jar = await this.client(atLeast(version, FIRST_NAMED_BLOCKS))
    const recipes = await this.recipes(version)
    const modelled = atLeast(version, FIRST_MODELS)
    const { creatures: models = null, sounds = null } = await this.attempt(modelled, ['creatures', 'sounds'])
    if (modelled === version) return { jar, models, recipes, sounds }
    const own = before(numbers(version), FIRST_CLASS_NAMES) ? {} : await this.attempt(version, ['sounds'])
    return { jar, models, recipes, sounds: own.sounds || null }
  }
}
