const pause = ticks => new Promise(resolve => setTimeout(resolve, ticks * 50))

async function splitOff (bot, window, slot, count, [from, to]) {
  const empty = window.firstEmptySlotRange(from, to)
  if (empty === null) throw new Error('destination full')
  await bot.clickWindow(slot, 0, 0)
  for (let i = 0; i < count; i++) {
    await bot.clickWindow(empty, 1, 0)
    await pause(1)
  }
  await bot.clickWindow(slot, 0, 0)
}

async function moveStacks (bot, window, stacks, count, destination) {
  let moved = 0
  for (const { slot, count: size } of stacks) {
    if (moved >= count) break
    if (size > count - moved) {
      await splitOff(bot, window, slot, count - moved, destination)
      return count
    }
    await bot.clickWindow(slot, 0, 1)
    const left = window.slots[slot]?.count || 0
    moved += size - left
    if (left) break
    await pause(2)
  }
  return moved
}

module.exports = moveStacks
