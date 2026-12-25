const http = require('http')

const PATIENCE = 120000

const throughWindow = (socketPath, address) =>
  new Promise((resolve, reject) => {
    http
      .get({ socketPath, path: `/${address}`, timeout: PATIENCE }, answer => {
        const parts = []
        answer
          .on('data', part => parts.push(part))
          .on('end', () => resolve({ status: answer.statusCode, bytes: Buffer.concat(parts) }))
          .on('error', reject)
      })
      .on('error', reject)
      .on('timeout', function () {
        this.destroy(new Error('no answer'))
      })
  })

async function straight (url) {
  const answer = await fetch(url, { signal: AbortSignal.timeout(PATIENCE) })
  return { status: answer.status, bytes: Buffer.from(await answer.arrayBuffer()) }
}

module.exports = async function fetchOutside (url) {
  const { WINDOW } = process.env
  const { status, bytes } = await (WINDOW ? throughWindow(WINDOW, url.replace(/^https?:\/\//, '')) : straight(url))
  if (status !== 200) throw new Error(`${new URL(url).host} answered ${status}`)
  return bytes
}
