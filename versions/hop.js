const { spawn } = require('child_process')
const fs = require('fs')
const net = require('net')
const path = require('path')

const LOCAL = '127.0.0.1'
const TRY_EVERY = 250
const PATIENCE = 60000

const freePort = () =>
  new Promise((resolve, reject) => {
    const probe = net.createServer().on('error', reject)
    probe.listen(0, LOCAL, () => {
      const { port } = probe.address()
      probe.close(() => resolve(port))
    })
  })

const reaches = port =>
  new Promise(resolve => {
    const socket = net
      .connect(port, LOCAL, () => {
        socket.destroy()
        resolve(true)
      })
      .on('error', () => resolve(false))
  })

module.exports = function hopThrough ({ jar, folder, host, port, log }) {
  let translator = null
  process.on('exit', () => translator?.kill())

  const start = async () => {
    const own = await freePort()
    fs.mkdirSync(folder, { recursive: true })
    const wishes = {
      'bind-address': `${LOCAL}:${own}`,
      'backend-address': `${host}:${port}`,
      'rewrite-handshake-packet': false,
      'log-ips': false
    }
    const options = Object.entries(wishes).flatMap(([name, value]) => [`--${name}`, String(value)])
    const output = fs.openSync(path.join(folder, 'viaproxy.log'), 'w')
    translator = spawn(process.env.JAVA || 'java', ['-Xmx512m', '-jar', jar, 'cli', ...options], {
      cwd: folder,
      stdio: ['ignore', output, output]
    })
    translator.on('error', e => log(`ViaProxy did not start: ${e.message}`))
    const until = Date.now() + PATIENCE
    while (!(await reaches(own))) {
      if (translator.exitCode !== null || Date.now() > until)
        throw new Error('ViaProxy did not start, see viaproxy.log')
      await new Promise(resolve => setTimeout(resolve, TRY_EVERY))
    }
    return own
  }

  return client =>
    start()
      .then(own => client.setSocket(net.connect(own, LOCAL)))
      .catch(e => {
        client.emit('error', e)
        client.end(e.message)
      })
}
