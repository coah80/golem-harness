const { createHash } = require('crypto')
const fs = require('fs')
const net = require('net')
const tls = require('tls')

const SOCKET = '/pipe/minecraft.sock'
const KEYS = '/key'
const PLAIN = 'none'

const say = text => console.log(`[tunnel] ${text}`)
const read = file => fs.readFileSync(`${KEYS}/${file}`)

const keyOf = certificate => {
  const spki = certificate.publicKey.export({ type: 'spki', format: 'der' })
  return `server.${createHash('sha256').update(spki).digest('base64url')}`
}

function join (one, other) {
  const drop = () => {
    one.destroy()
    other.destroy()
  }
  for (const end of [one, other]) end.on('close', drop)
  one.pipe(other).pipe(one)
}

function meet (local, raw, { identity, trusted }) {
  const secret = tls.connect({ ...identity, socket: raw, minVersion: 'TLSv1.3', rejectUnauthorized: false })
  let hasMet = false
  secret.on('error', () => {})
  secret.once('secureConnect', () => {
    hasMet = true
    const shown = keyOf(secret.getPeerX509Certificate())
    if (shown === trusted) return join(local, secret)
    say(`this is not the server you trust: it showed ${shown}, not ${trusted}`)
    secret.destroy()
  })
  secret.once('close', () => {
    if (!hasMet) say('the server hung up during the key exchange. Does it run ClaudeLogin 3 or newer?')
    local.destroy()
  })
}

const [, host, port] = process.argv[2].match(/^(.*):(\d+)$/)
const trusted = read('server-key.txt').toString().trim()
const identity = trusted !== PLAIN && { key: read('agent.key'), cert: read('agent.crt') }

process.umask(0o177)
net
  .createServer(local => {
    const raw = net.connect(Number(port), host)
    local.on('error', () => raw.destroy())
    raw.on('error', e => {
      say(`cannot reach the server: ${e.message}`)
      local.destroy()
    })
    if (identity) meet(local, raw, { identity, trusted })
    else join(local, raw)
  })
  .listen(SOCKET)
