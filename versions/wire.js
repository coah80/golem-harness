const STEP_OUT = 0x02
const NO_POWER = -1
const PLAINLY = 0
const AT_SPOT = 2

const string = text => Buffer.concat([Buffer.from([Buffer.byteLength(text)]), Buffer.from(text)])
const ints = (...values) =>
  Buffer.concat(
    values.map(value => {
      const bytes = Buffer.alloc(4)
      bytes.writeInt32BE(value)
      return bytes
    })
  )

module.exports = function openWire (bot) {
  const since = version => bot.registry.version['>='](version)
  const send = (name, params) => bot._client.write(name, params)
  const onChannel = (channel, data) => send('custom_payload', { channel, data })

  return {
    hasBoats: () => since('1.9'),
    tradeList: () => (since('1.14') ? 'trade_list' : since('1.13') ? 'minecraft:trader_list' : 'MC|TrList'),

    click (windowId, slot, mode, mouseButton = 0) {
      const Item = require('prismarine-item')(bot.registry)
      const askForTheTruth = {
        stateId: -1,
        changedSlots: [],
        cursorItem: Item.toNotch(null),
        action: -1,
        item: Item.toNotch(new Item(1, 1))
      }
      send('window_click', { windowId, slot, mouseButton, mode, ...askForTheTruth })
    },

    touch (entity, spot) {
      const { x, y, z } = spot.minus(entity.position)
      const about = {
        target: entity.id,
        hand: 0,
        sneaking: bot.getControlState('sneak'),
        x,
        y,
        z,
        location: { x, y, z }
      }
      send('use_entity', { ...about, mouse: AT_SPOT })
      if (!bot.supportFeature('attackUsesOwnPacket')) send('use_entity', { ...about, mouse: PLAINLY })
    },

    pickTrade (slot) {
      if (since('1.13')) send('select_trade', { slot })
      else onChannel('MC|TrSel', ints(slot))
    },

    nameItem (name) {
      if (since('1.13')) send('name_item', { name })
      else onChannel('MC|ItemName', string(name))
    },

    setBeacon (primary, secondary) {
      const nothing = since('1.19') ? undefined : NO_POWER
      const [first, second] = [primary ?? nothing, secondary ?? nothing]
      if (since('1.13')) send('set_beacon_effect', { primary_effect: first, secondary_effect: second })
      else onChannel('MC|Beacon', ints(first, second))
    },

    steer ({ forward = false, leave = false }) {
      if (since('1.21.2')) {
        const still = { backward: false, left: false, right: false, jump: false, sprint: false }
        send('player_input', { inputs: { ...still, forward, shift: leave } })
      } else send('steer_vehicle', { sideways: 0, forward: Number(forward), jump: leave ? STEP_OUT : 0 })
    }
  }
}
