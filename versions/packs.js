const { createHash } = require('crypto')
const fs = require('fs')
const path = require('path')

const SHA1 = /^[0-9a-f]{40}$/
const ONLY = 'the server pack'

const sha1 = bytes => createHash('sha1').update(bytes).digest('hex')

module.exports = function followPacks (client, { folder, fetchPack, onChange, log }) {
  const worn = new Map()

  const collect = async ({ uuid, url, hash }) => {
    const expected = SHA1.test(hash) && hash
    const kept = expected && path.join(folder, `${expected}.zip`)
    if (kept && fs.existsSync(kept)) return kept
    const bytes = await fetchPack({ uuid, url })
    const found = sha1(bytes)
    if (expected && found !== expected) throw new Error('it is not the file the server promised')
    const file = path.join(folder, `${found}.zip`)
    fs.mkdirSync(folder, { recursive: true })
    fs.writeFileSync(file, bytes)
    return file
  }

  const wear = (id, pack) => {
    const place = { file: null }
    worn.set(id, place)
    collect(pack)
      .then(file => {
        place.file = file
        if (worn.get(id) === place) onChange()
      })
      .catch(e => log(`could not get the server's resource pack: ${e.message}`))
  }

  client.on('add_resource_pack', pack => wear(pack.uuid, pack))
  client.on('resource_pack_send', pack => {
    worn.clear()
    wear(pack.uuid || ONLY, pack)
  })
  client.on('remove_resource_pack', ({ uuid }) => {
    if (uuid === undefined) worn.clear()
    else worn.delete(uuid)
    onChange()
  })

  return () => [...worn.values()].map(({ file }) => file).filter(Boolean)
}
