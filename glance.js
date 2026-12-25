const DANGER = 16
const COMPANY = 48
const WAIT = 1000

module.exports = (bot, { isReady, isHostile, senses, compass, chatLog }) => {
  const read = new Map()
  let near = []
  let looked = 0

  function around () {
    if (Date.now() - looked < WAIT) return near
    const here = bot.entity.position
    const close = Object.values(bot.entities)
      .filter(e => e !== bot.entity && e.position && (e.username || isHostile(e)))
      .map(e => ({ e, far: e.position.distanceTo(here) }))
      .filter(({ e, far }) => far <= (e.username ? COMPANY : DANGER))
      .sort((a, b) => a.far - b.far)
    const sensed = close.length ? senses(COMPANY) : () => false
    near = close.filter(({ e }) => sensed(e)).slice(0, 6).map(({ e, far }) =>
      `${e.username || e.name} ${Math.round(far)} ${compass(e.position.x - here.x, e.position.z - here.z)}`)
    looked = Date.now()
    return near
  }

  function unread (reader) {
    const last = read.get(reader) ?? chatLog.at(-1)?.id ?? 0
    const lines = chatLog.filter(line => line.id > last)
    read.set(reader, lines.at(-1)?.id ?? last)
    return lines.map(line => line.kind === 'system' ? line.msg : `<${line.from}> ${line.msg}`)
  }

  return reader => {
    if (!isReady()) return {}
    const company = around()
    const heard = reader ? unread(reader) : []
    return {
      now: {
        hp: Math.round(bot.health),
        food: bot.food,
        time: bot.time.timeOfDay,
        ...(company.length && { near: company }),
        ...(heard.length && { heard })
      }
    }
  }
}
