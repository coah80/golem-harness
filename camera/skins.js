const fs = require('fs')
const path = require('path')
const fetchOutside = require('../versions/outside')

const HOME = 'https://textures.minecraft.net/texture/'
const NAMES = 'https://api.mojang.com/users/profiles/minecraft/'
const PROFILES = 'https://sessionserver.mojang.com/session/minecraft/profile/'
const NAME = /^\w{1,16}$/
const ID = /^[0-9a-f]{32}$/
const ADDRESS = /^https?:\/\/textures\.minecraft\.net\/texture\/([0-9a-f]{20,64})$/
const TRY_AGAIN = 60000
const LARGEST = 262144

function texturesIn (value) {
  try {
    const { SKIN, CAPE } = JSON.parse(Buffer.from(value, 'base64').toString()).textures || {}
    return { skin: SKIN?.url, slim: SKIN?.metadata?.model === 'slim', cape: CAPE?.url }
  } catch (e) {
    return {}
  }
}

function facesIn (profile) {
  const properties = profile?.properties || profile?.Properties || []
  const listed = Array.isArray(properties)
    ? properties.find(({ name }) => name === 'textures')
    : properties.textures?.[0]
  if (listed) return texturesIn(listed.value ?? listed.Value)
  const { name, Name = name, uuid } = profile || {}
  const owner = [Name || '', String(uuid || '').replace(/-/g, '')].find(key => NAME.test(key) || ID.test(key))
  return owner ? { owner } : {}
}

function patiently (find, complain) {
  const known = new Map()
  return key => {
    const { found, until = 0 } = known.get(key) || {}
    if (found || Date.now() < until) return found || null
    known.set(key, { until: Date.now() + TRY_AGAIN })
    find(key)
      .then(found => known.set(key, { found }))
      .catch(e => {
        if (!until) complain(key, e)
      })
    return null
  }
}

async function faceOf (owner) {
  const id = ID.test(owner) ? owner : JSON.parse(await fetchOutside(NAMES + owner)).id
  return facesIn(JSON.parse(await fetchOutside(PROFILES + id)))
}

function openWardrobe ({ folder, log }) {
  const collect = async hash => {
    const file = path.join(folder, `${hash}.png`)
    if (fs.existsSync(file)) return fs.readFileSync(file)
    const png = await fetchOutside(HOME + hash)
    if (!png.length || png.length > LARGEST) throw new Error(`${png.length} bytes is no skin`)
    fs.mkdirSync(folder, { recursive: true })
    fs.writeFileSync(file, png)
    return png
  }
  const pictureOf = patiently(collect, (hash, e) => log(`no skin ${hash.slice(0, 8)}: ${e.message}`))

  return {
    faceOf: patiently(faceOf, (owner, e) => log(`no face for ${owner}: ${e.message}`)),
    wear (url) {
      const [, hash] = String(url).match(ADDRESS) || []
      const png = hash && pictureOf(hash)
      return png ? { hash, png } : null
    }
  }
}

module.exports = { facesIn, openWardrobe }
