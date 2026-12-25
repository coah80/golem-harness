const openJar = require('./jar')

const RECIPE = /^data\/minecraft\/recipes?\/.*\.json$/
const TAG_FOLDERS = ['item', 'items'].map(folder => `data/minecraft/tags/${folder}/`)
const MOST_VARIANTS = 2000

const bare = id => id.replace('minecraft:', '')

function recipesIn (file) {
  const jar = openJar(file)
  const read = name => JSON.parse(jar.read(name))
  const present = new Set(jar.names)
  const tagged = tag => read(TAG_FOLDERS.map(folder => `${folder}${tag}.json`).find(name => present.has(name))).values

  const names = choice => {
    if (Array.isArray(choice)) return choice.flatMap(names)
    const id = typeof choice === 'string' ? choice : choice.tag ? `#${choice.tag}` : choice.item || choice.id
    return id.startsWith('#') ? tagged(bare(id.slice(1))).flatMap(names) : [bare(id)]
  }
  const KINDS = {
    crafting_shaped: ({ key, pattern }) => {
      const width = Math.max(...pattern.map(row => row.length))
      const slots = pattern.flatMap(row =>
        [...row.padEnd(width)].map(symbol => (symbol in key ? names(key[symbol]) : []))
      )
      return { width, slots }
    },
    crafting_shapeless: ({ ingredients }) => ({ slots: ingredients.map(names) }),
    crafting_transmute: ({ input, material }) => ({ slots: [names(input), names(material)] })
  }
  return jar.names
    .filter(name => RECIPE.test(name))
    .sort()
    .flatMap(name => {
      const { type, result, ...about } = read(name)
      const makes = result?.id || result?.item
      const laidOut = KINDS[bare(type)]
      return makes && laidOut ? [{ makes: bare(makes), count: result.count || 1, ...laidOut(about) }] : []
    })
}

function choicesOf (slots) {
  const lists = [
    ...new Map(slots.filter(choices => choices.length).map(choices => [choices.join(), choices])).values()
  ]
  return lists.reduce(
    (picks, choices) =>
      picks.flatMap(pick => choices.map(choice => new Map(pick).set(choices.join(), choice))).slice(0, MOST_VARIANTS),
    [new Map()]
  )
}

function learnRecipes (data, recipes) {
  const idOf = item => (typeof item === 'number' ? item : data.itemsByName[item]?.id)
  const known = {}
  for (const { makes, count, width, slots } of recipes) {
    const id = idOf(makes)
    if (id === undefined) continue
    const wanted = slots.map(choices => choices.map(idOf).filter(choice => choice !== undefined))
    const result = { id, count }
    known[id] = known[id] || []
    for (const pick of choicesOf(wanted)) {
      const filled = wanted.map(choices => pick.get(choices.join()) ?? null)
      if (!width) known[id].push({ ingredients: filled, result })
      else
        known[id].push({
          inShape: Array.from({ length: slots.length / width }, (_, row) =>
            filled.slice(row * width, (row + 1) * width)
          ),
          result
        })
    }
  }
  data.recipes = known
}

module.exports = { learnRecipes, recipesIn }
