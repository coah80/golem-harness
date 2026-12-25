const fs = require('fs')
const path = require('path')

const FILE = path.join(__dirname, 'recipes.json')
const MOST_VARIANTS = 2000

function choices (lists) {
  return lists.reduce((picked, list) => picked.flatMap(before => list.map(next => [...before, next])), [[]])
}

function variants (options) {
  const symbols = Object.keys(options)
  const lists = symbols.map(symbol => options[symbol])
  if (lists.reduce((total, list) => total * list.length, 1) > MOST_VARIANTS) return []
  return choices(lists).map(picked => Object.fromEntries(symbols.map((symbol, n) => [symbol, picked[n]])))
}

function learnRecipes ({ itemsByName, recipes }) {
  if (!fs.existsSync(FILE)) return 0
  const id = name => itemsByName[name]?.id
  const ids = list => list.map(id).filter(known => known !== undefined)
  const learned = {}
  for (const { makes, count, key, pattern, ingredients } of JSON.parse(fs.readFileSync(FILE, 'utf8'))) {
    const result = { id: id(makes), count }
    if (result.id === undefined) continue
    const symbols = ingredients && ingredients.map(list => list.join())
    const options = key || Object.fromEntries(ingredients.map((list, n) => [symbols[n], list]))
    const known = Object.fromEntries(Object.entries(options).map(([symbol, list]) => [symbol, ids(list)]))
    const ways = variants(known).map(pick => ingredients
      ? { ingredients: symbols.map(symbol => pick[symbol]), result }
      : { inShape: pattern.map(row => [...row].map(symbol => pick[symbol] ?? null)), result })
    learned[result.id] = [...(learned[result.id] || []), ...ways]
  }
  for (const [made, ways] of Object.entries(learned)) if (ways.length) recipes[made] = ways
  return Object.keys(learned).length
}

module.exports = { learnRecipes }
