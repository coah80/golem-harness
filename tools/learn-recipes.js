const fs = require('fs')
const os = require('os')
const path = require('path')
const { execFileSync } = require('child_process')

const [jar, out = path.join(__dirname, '..', 'recipes.json')] = process.argv.slice(2)
if (!jar) {
  console.error('usage: node tools/learn-recipes.js <paper server jar> [recipes.json]')
  process.exit(1)
}

const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'recipes-'))
execFileSync('unzip', ['-q', jar, 'data/minecraft/recipe/*', 'data/minecraft/tags/item/*', '-d', folder])
const data = path.join(folder, 'data/minecraft')
const read = file => JSON.parse(fs.readFileSync(path.join(data, file), 'utf8'))
const plain = id => id.replace('minecraft:', '')

function names (ingredient) {
  if (Array.isArray(ingredient)) return ingredient.flatMap(names)
  const id = ingredient.id || ingredient
  if (!id.startsWith('#')) return [plain(id)]
  return read(`tags/item/${plain(id.slice(1))}.json`).values.flatMap(names)
}

const kinds = {
  crafting_shaped: ({ key, pattern }) => {
    const width = Math.max(...pattern.map(row => row.length))
    return {
      key: Object.fromEntries(Object.entries(key).map(([symbol, ingredient]) => [symbol, names(ingredient)])),
      pattern: pattern.map(row => row.padEnd(width))
    }
  },
  crafting_shapeless: ({ ingredients }) => ({ ingredients: ingredients.map(names) }),
  crafting_transmute: ({ input, material }) => ({ ingredients: [names(input), names(material)] })
}

const files = fs.readdirSync(path.join(data, 'recipe'), { recursive: true }).filter(file => file.endsWith('.json'))
const recipes = files.sort().flatMap(file => {
  const recipe = read(`recipe/${file}`)
  const kind = kinds[plain(recipe.type)]
  return kind && recipe.result.id ? [{ makes: plain(recipe.result.id), count: recipe.result.count || 1, ...kind(recipe) }] : []
})
fs.rmSync(folder, { recursive: true })
fs.writeFileSync(out, recipes.map(recipe => JSON.stringify(recipe)).join(',\n').replace(/^/, '[\n') + '\n]\n')
console.log(`${recipes.length} crafting recipes in ${out}`)
