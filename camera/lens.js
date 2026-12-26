const { spawn } = require('child_process')

const SIZES = 8
const CROWD = 4 * 1024 * 1024

module.exports = class Lens {
  constructor (binary, { onTrouble, onExit }) {
    this.onTrouble = onTrouble
    this.pending = new Map()
    this.frames = 0
    this.chunks = []
    this.held = 0
    this.wanted = SIZES
    this.child = spawn(binary, [], { stdio: ['pipe', 'pipe', 'pipe'] })
    this.child.stdout.on('data', chunk => this.hear(chunk))
    this.child.stderr.on('data', text => onTrouble(String(text).trim()))
    this.child.stdin.on('error', () => {})
    this.child.on('error', e => this.leave(e.message, onExit))
    this.child.on('exit', (code, signal) => this.leave(`the renderer stopped (${signal || code})`, onExit))
  }

  leave (reason, onExit) {
    if (this.gone) return
    this.gone = true
    for (const { reject } of this.pending.values()) reject(new Error(reason))
    this.pending.clear()
    onExit(this.closing ? null : reason)
  }

  hear (chunk) {
    this.chunks.push(chunk)
    this.held += chunk.length
    while (this.held >= this.wanted) {
      const bytes = Buffer.concat(this.chunks)
      const [head, body] = [bytes.readUInt32LE(0), bytes.readUInt32LE(4)]
      this.wanted = SIZES + head + body
      this.chunks = [bytes]
      if (bytes.length < this.wanted) return
      const about = JSON.parse(bytes.subarray(SIZES, SIZES + head))
      const rest = bytes.subarray(this.wanted)
      this.receive(about, bytes.subarray(SIZES + head, this.wanted))
      this.chunks = [rest]
      this.held = rest.length
      this.wanted = SIZES
    }
  }

  receive (about, bytes) {
    if (about.trouble) return this.onTrouble(about.trouble)
    const order = this.pending.get(about.frame)
    this.pending.delete(about.frame)
    if (about.missing) order?.reject(new Error('the camera could not open the game files'))
    else order?.resolve({ ...about, bytes })
  }

  tell (head, body = Buffer.alloc(0)) {
    if (this.gone) return
    const text = Buffer.from(JSON.stringify(head))
    const sizes = Buffer.alloc(SIZES)
    sizes.writeUInt32LE(text.length, 0)
    sizes.writeUInt32LE(body.length, 4)
    this.child.stdin.write(Buffer.concat([sizes, text, body]))
  }

  get crowded () {
    return this.child.stdin.writableLength > CROWD
  }

  frame (about) {
    const id = ++this.frames
    return new Promise((resolve, reject) => {
      if (this.gone) return reject(new Error('the renderer is not running'))
      this.pending.set(id, { resolve, reject })
      this.tell({ do: 'frame', id, ...about })
    })
  }

  close () {
    this.closing = true
    this.child.stdin.end()
  }
}
