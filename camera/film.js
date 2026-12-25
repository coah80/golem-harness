const { spawn } = require('child_process')
const { once } = require('events')
const fs = require('fs')
const path = require('path')

const ARMOR_SLOTS = ['head', 'torso', 'legs', 'feet']
const HOTBAR = 36
const OFFHAND = 45
const CAPTIONS = 5
const CAPTION_TIME = 9000
const STREAM_RATE = 20
const EDGE = 'golem-frame'
const ENCODING = '-c:v libvpx-vp9 -deadline realtime -cpu-used 8 -row-mt 1 -crf 30 -b:v 0'
const PAGE = `<!doctype html><meta charset="utf-8"><title>pov</title>
<style>html,body{margin:0;height:100%;background:#000}img{width:100%;height:100%;object-fit:contain}</style>
<img src="/pov/stream" alt="">`

const between = (value, least, most, usual) => Math.min(most, Math.max(least, parseInt(value ?? usual) || usual))
const amount = (value, usual) => (Number.isFinite(parseFloat(value)) ? parseFloat(value) : usual)
const outsideIn = ({ back, orbit, tilt, drop }) =>
  back === undefined
    ? undefined
    : { back: amount(back, 6), orbit: amount(orbit, 0), tilt: amount(tilt, 15), drop: amount(drop, 0) }
const pause = ms => new Promise(resolve => setTimeout(resolve, ms))

function armorPoints (bot) {
  const { attributes = {} } = bot.entity
  const armor = Object.entries(attributes).find(([key]) => /(^|[.:])armor$/.test(key))?.[1]
  return armor
    ? Math.round(
        (armor.modifiers || []).reduce((sum, { amount, operation }) => (operation ? sum : sum + amount), armor.value)
      )
    : 0
}

const slotFacts = item =>
  item && {
    id: item.name,
    count: item.count,
    left: item.maxDurability && item.durabilityUsed ? 1 - item.durabilityUsed / item.maxDurability : 1
  }

module.exports = function film ({ app, bot, camera, title, heard, happened, ok, err, emitEvent, folder }) {
  const captions = () => {
    const since = Date.now() - CAPTION_TIME
    const lines = [
      ...happened()
        .filter(({ t }) => t > since)
        .map(({ t, kind, msg }) => ({ t, line: `${kind}: ${msg}` })),
      ...heard()
        .filter(({ t }) => t > since)
        .map(({ t, from, msg }) => ({ t, line: `<${from}> ${msg}` }))
    ]
    return lines
      .sort((a, b) => a.t - b.t)
      .slice(-CAPTIONS)
      .map(({ line }) => line)
  }
  const facts = () => ({
    title: title(),
    captions: captions(),
    crosshair: true,
    health: bot.health ?? 0,
    food: bot.food ?? 0,
    armor: armorPoints(bot),
    air: bot.oxygenLevel ?? 20,
    level: bot.experience?.level ?? 0,
    progress: bot.experience?.progress ?? 0,
    selected: bot.quickBarSlot ?? 0,
    slots: bot.inventory.slots.slice(HOTBAR, HOTBAR + 9).map(slotFacts),
    offhand: slotFacts(bot.inventory.slots[OFFHAND])
  })

  async function reel ({ width, height, outside, rate = STREAM_RATE, rolling, take }) {
    while (rolling()) {
      const next = Date.now() + 1000 / rate
      const { bytes } = await camera.frame({ width, height, outside, format: 'jpeg', facts: facts() })
      await take(bytes)
      await pause(Math.max(0, next - Date.now()))
    }
  }

  app.get('/snapshot', async (req, res) => {
    try {
      const file = path.join(process.cwd(), 'snapshot.png')
      const size = { width: between(req.query.w, 160, 1920, 800), height: between(req.query.h, 120, 1080, 600) }
      if (req.query.fresh === '1') camera.refresh()
      const shown = req.query.hud === '1' ? { facts: facts() } : {}
      const { bytes, settled } = await camera.frame({ ...size, ...shown, outside: outsideIn(req.query), still: true })
      fs.writeFileSync(file, bytes)
      ok(res, { saved: file, ...size, settled, note: 'read the PNG to view it' })
      emitEvent('snapshot', 'wrote ' + file)
    } catch (e) {
      err(res, new Error('snapshot failed: ' + e.message))
    }
  })

  app.get('/pov', (req, res) => res.type('html').send(PAGE))

  app.get('/pov/stream', async (req, res) => {
    let watching = true
    res.on('close', () => {
      watching = false
    })
    res.writeHead(200, { 'content-type': `multipart/x-mixed-replace; boundary=${EDGE}`, 'cache-control': 'no-store' })
    const size = { width: between(req.query.w, 160, 1920, 1280), height: between(req.query.h, 120, 1080, 720) }
    const take = async bytes => {
      const room = res.write(
        Buffer.concat([
          Buffer.from(`--${EDGE}\r\ncontent-type: image/jpeg\r\ncontent-length: ${bytes.length}\r\n\r\n`),
          bytes,
          Buffer.from('\r\n')
        ])
      )
      if (!room && watching) await Promise.race([once(res, 'drain'), once(res, 'close')])
    }
    await reel({
      ...size,
      outside: outsideIn(req.query),
      rate: between(req.query.fps, 1, 60, STREAM_RATE),
      rolling: () => watching,
      take
    }).catch(() => {})
    res.end()
  })

  let tape = null
  const cut = async () => {
    const { file, started, writer, done } = tape
    tape.rolling = false
    await done
    writer.stdin.end()
    if (writer.exitCode === null) await once(writer, 'exit')
    tape = null
    const seconds = Math.round((Date.now() - started) / 1000)
    const sizeMB = fs.existsSync(file) ? Math.round(fs.statSync(file).size / 104857.6) / 10 : 0
    return { saved: file, seconds, sizeMB }
  }
  const roll = (size, outside, label) => {
    const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)
    const file = path.join(folder, stamp + (label ? '-' + label : '') + '.webm')
    fs.mkdirSync(folder, { recursive: true })
    const read = ['-use_wallclock_as_timestamps', '1', '-f', 'mjpeg', '-i', '-']
    const write = ['-r', String(STREAM_RATE), ...ENCODING.split(' ')]
    const writer = spawn(process.env.FFMPEG || 'ffmpeg', ['-loglevel', 'error', '-y', ...read, ...write, file], {
      stdio: ['pipe', 'ignore', 'pipe']
    })
    const own = { file, started: Date.now(), writer, rolling: true }
    const stop = reason => {
      if (own.rolling) emitEvent('record', 'stopped: ' + reason)
      own.rolling = false
    }
    writer.on('error', e => stop(e.message))
    writer.stderr.on('data', text => console.log('[record] ' + String(text).trim()))
    writer.stdin.on('error', () => {})
    const take = async bytes => {
      if (!writer.stdin.write(bytes)) await Promise.race([once(writer.stdin, 'drain'), once(writer, 'exit')])
    }
    own.done = reel({ ...size, outside, rolling: () => own.rolling, take }).catch(e => stop(e.message))
    tape = own
    return file
  }

  app.get('/record', async (req, res) => {
    try {
      if (req.query.on === '1') {
        if (tape?.rolling) throw new Error('already recording ' + tape.file + ', /record?on=0 first')
        const size = { width: between(req.query.w, 640, 1920, 1280), height: between(req.query.h, 360, 1080, 720) }
        const file = roll(
          size,
          outsideIn(req.query),
          (req.query.label || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 40)
        )
        emitEvent('record', `rolling: ${file} (${size.width}x${size.height})`)
        ok(res, { recording: file, ...size })
      } else if (req.query.on === '0') {
        if (!tape) throw new Error('not recording')
        const { saved, seconds, sizeMB } = await cut()
        emitEvent('record', `cut: ${saved} (${seconds}s, ${sizeMB}MB)`)
        ok(res, { saved, seconds, sizeMB })
      } else {
        ok(
          res,
          tape
            ? { recording: tape.file, seconds: Math.round((Date.now() - tape.started) / 1000) }
            : { recording: false, hint: '/record?on=1&label=raid' }
        )
      }
    } catch (e) {
      err(res, e)
    }
  })
}
