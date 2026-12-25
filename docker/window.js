const fs = require('fs')
const http = require('http')
const { Readable } = require('stream')
const { pipeline } = require('stream/promises')

const SOCKET = '/pipe/window.sock'
const PATIENCE = 120000
const OPEN_TO = [
  /^api\.mojang\.com\/users\/profiles\/minecraft\/\w{1,16}$/,
  /^sessionserver\.mojang\.com\/session\/minecraft\/profile\/[0-9a-f]{32}$/,
  /^textures\.minecraft\.net\/texture\/[0-9a-f]{20,64}$/,
  /^piston-meta\.mojang\.com\/mc\/game\/version_manifest_v2\.json$/,
  /^piston-meta\.mojang\.com\/v1\/packages\/[0-9a-f]{40}\/[\w.-]+\.json$/,
  /^piston-data\.mojang\.com\/v1\/objects\/[0-9a-f]{40}\/client\.(jar|txt)$/,
  /^libraries\.minecraft\.net\/[\w./-]+\.jar$/,
  /^github\.com\/ViaVersion\/ViaProxy\/releases\/download\/v[\d.]+\/ViaProxy-[\d.]+\.jar$/
]

async function hand (address, res) {
  const answer = await fetch(`https://${address}`, { signal: AbortSignal.timeout(PATIENCE) })
  res.writeHead(answer.status)
  await pipeline(Readable.fromWeb(answer.body), res)
}

fs.rmSync(SOCKET, { force: true })
process.umask(0o177)
http
  .createServer((req, res) => {
    const address = req.url.slice(1)
    if (req.method !== 'GET' || !OPEN_TO.some(shape => shape.test(address))) {
      res.writeHead(403).end()
      return
    }
    hand(address, res).catch(() => (res.headersSent ? res.destroy() : res.writeHead(502).end()))
  })
  .listen(SOCKET)
