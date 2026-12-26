const net = require('net')

const CONNECT = 15000
const ANSWER = 120000
const LISTEN_FIRST = 1500
const STATUS_REQUEST = Buffer.from([1, 0])
const HEADER = 4
const KNOCK = 'claudelogin:'

class NoDoor extends Error {}

function varInt (value) {
  const bytes = []
  do {
    bytes.push((value & 0x7f) | (value > 0x7f ? 0x80 : 0))
    value >>>= 7
  } while (value)
  return Buffer.from(bytes)
}

function handshake ({ protocol, port, said }) {
  const host = Buffer.from(said)
  const tail = Buffer.from([port >> 8, port & 255, 1])
  const body = Buffer.concat([varInt(0), varInt(protocol), varInt(host.length), host, tail])
  return Buffer.concat([varInt(body.length), body])
}

const isDoor = bytes => bytes[0] === 0 || (bytes[0] === 255 && bytes[1] === 255 && bytes[2] === 255)

function unwrap (bytes) {
  const parts = []
  for (let at = 0; at + HEADER <= bytes.length;) {
    const length = bytes.readInt32BE(at)
    if (length === 0) return Buffer.concat(parts)
    const end = at + HEADER + Math.abs(length)
    if (length < 0) throw new Error(bytes.subarray(at + HEADER, end).toString())
    parts.push(bytes.subarray(at + HEADER, end))
    at = end
  }
  throw new Error('the server hung up halfway')
}

module.exports = function door ({ host, port, protocol }) {
  const ask = request =>
    new Promise((resolve, reject) => {
      const parts = []
      const socket = net.connect({ host, port, timeout: CONNECT })
      const nudge = setTimeout(() => socket.write(STATUS_REQUEST), LISTEN_FIRST)
      const finish = (settle, value) => {
        clearTimeout(nudge)
        socket.destroy()
        settle(value)
      }
      socket.on('connect', () => {
        socket.setTimeout(ANSWER)
        socket.write(handshake({ protocol, port, said: KNOCK + request }))
      })
      socket.on('data', part => {
        if (!parts.length) {
          clearTimeout(nudge)
          if (!isDoor(part)) return finish(reject, new NoDoor('this server has no ClaudeLogin that hands out blocks'))
        }
        parts.push(part)
      })
      socket.on('timeout', () => finish(reject, new Error('the server stopped answering')))
      socket.on('error', e => finish(reject, e))
      socket.on('close', () => {
        try {
          if (!parts.length) throw new NoDoor('the server hung up')
          finish(resolve, unwrap(Buffer.concat(parts)))
        } catch (e) {
          finish(reject, e)
        }
      })
    })
  return { ask }
}
module.exports.NoDoor = NoDoor
