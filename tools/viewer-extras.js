#!/usr/bin/env node
const fs = require('fs')
const path = require('path')
const { execFileSync } = require('child_process')

const publicDir = path.join(__dirname, '..', 'node_modules', 'prismarine-viewer', 'public')
const MANIFEST = 'https://piston-meta.mojang.com/mc/game/version_manifest_v2.json'
const TEXTURES = ['item', 'block', 'entity/equipment/humanoid', 'entity/equipment/humanoid_leggings', 'entity/armorstand', 'font']

const DRAW_BEAM = 'if("beam"===e.type){const t=new n.Group;for(const[i,r]of[[.2,.9],[.25,.2]]){const o=new n.Mesh(new n.BoxBufferGeometry(2*i,e.height,2*i),new n.MeshBasicMaterial({color:e.color,transparent:!0,opacity:r,depthWrite:r>.5,fog:!1}));o.position.set(e.x,e.y+e.height/2,e.z),t.add(o)}return t}'
const DRAW_MESH = 'if("mesh"===e.type){const t=new n.Group;for(const i of e.parts){const r=new n.BufferGeometry;r.setAttribute("position",new n.Float32BufferAttribute(i.positions,3)),r.setAttribute("normal",new n.Float32BufferAttribute(i.normals,3)),r.setAttribute("uv",new n.Float32BufferAttribute(i.uvs,2)),r.setIndex(i.indices);const o=new n.MeshLambertMaterial({transparent:!0,alphaTest:.1,color:i.color,side:n.DoubleSide,visible:!1});(new n.TextureLoader).load(i.texture,e=>{e.magFilter=n.NearestFilter,e.minFilter=n.NearestFilter,e.flipY=!1,o.map=e,o.visible=!0,o.needsUpdate=!0}),t.add(new n.Mesh(r,o))}return t}'
const BOX_GRID = 'if("boxgrid"===e.type)'
const ENTITY_UPDATE = 'update(e){if(!this.entities[e.id]){const t=function(e,t){if(e.name)try'
const SHOWN_AS_MESH = 'update(e){if("armor_stand"===e.name||"item_frame"===e.name||"glow_item_frame"===e.name)return;if(!this.entities[e.id]){const t=function(e,t){if(e.name)try'

const WOODS = ['planks', 'wood', 'log', 'leaves', 'sapling', 'sign', 'wall_sign', 'hanging_sign', 'wall_hanging_sign', 'pressure_plate', 'trapdoor', 'button', 'stairs', 'slab', 'fence_gate', 'fence', 'door']
const LOOKALIKES = {
  iron_chain: 'chain',
  bush: 'fern',
  short_dry_grass: 'dead_bush',
  tall_dry_grass: 'dead_bush',
  firefly_bush: 'fern',
  cactus_flower: 'peony',
  copper_torch: 'torch',
  copper_wall_torch: 'wall_torch',
  resin_block: 'orange_terracotta',
  resin_bricks: 'orange_terracotta',
  chiseled_resin_bricks: 'orange_terracotta',
  resin_brick_stairs: 'red_sandstone_stairs',
  resin_brick_slab: 'red_sandstone_slab',
  resin_brick_wall: 'red_sandstone_wall',
  wildflowers: 'pink_petals',
  leaf_litter: 'pink_petals',
  pale_moss_block: 'moss_block',
  pale_moss_carpet: 'moss_carpet',
  open_eyeblossom: 'orange_tulip',
  closed_eyeblossom: 'white_tulip',
  potted_open_eyeblossom: 'potted_orange_tulip',
  potted_closed_eyeblossom: 'potted_white_tulip',
  stripped_pale_oak_log: 'stripped_birch_log',
  stripped_pale_oak_wood: 'stripped_birch_wood',
  potted_pale_oak_sapling: 'potted_birch_sapling',
  ...Object.fromEntries(WOODS.map(part => [`pale_oak_${part}`, `birch_${part}`]))
}
const COPPER = { copper_chain: 'chain', copper_lantern: 'lantern', copper_bars: 'iron_bars', copper_chest: 'chest', lightning_rod: 'lightning_rod' }
for (const [part, stand] of Object.entries(COPPER)) {
  for (const wax of ['', 'waxed_']) {
    for (const age of ['', 'exposed_', 'weathered_', 'oxidized_']) LOOKALIKES[wax + age + part] = stand
  }
}

async function clientJar (given) {
  if (given) return given
  const { versions, latest } = await (await fetch(MANIFEST)).json()
  const release = versions.find(v => v.id === latest.release)
  const { downloads } = await (await fetch(release.url)).json()
  const jar = path.join(publicDir, 'client.jar')
  fs.writeFileSync(jar, Buffer.from(await (await fetch(downloads.client.url)).arrayBuffer()))
  return jar
}

function unpackTextures (jar) {
  const out = path.join(publicDir, 'textures', 'now')
  fs.rmSync(out, { recursive: true, force: true })
  fs.mkdirSync(out, { recursive: true })
  const root = 'assets/minecraft/textures/'
  execFileSync('unzip', ['-q', '-o', jar, ...TEXTURES.map(t => `${root}${t}/*.png`), '-d', out])
  for (const top of fs.readdirSync(path.join(out, root))) fs.renameSync(path.join(out, root, top), path.join(out, top))
  fs.rmSync(path.join(out, 'assets'), { recursive: true })
}

function addLookalikes () {
  const file = path.join(publicDir, 'blocksStates', '1.21.11.json')
  const states = JSON.parse(fs.readFileSync(file, 'utf8'))
  const added = Object.entries(LOOKALIKES).filter(([name, stand]) => !states[name] && states[stand])
  for (const [name, stand] of added) states[name] = states[stand]
  fs.writeFileSync(file, JSON.stringify(states))
  return added.length
}

function patchBundle () {
  const file = path.join(publicDir, 'index.js')
  let bundle = fs.readFileSync(file, 'utf8')
  for (const [mark, draw] of [['if("beam"===e.type)', DRAW_BEAM], ['if("mesh"===e.type)', DRAW_MESH]]) {
    if (bundle.includes(mark)) continue
    if (!bundle.includes(BOX_GRID)) throw new Error('the viewer bundle has no place for new shapes')
    bundle = bundle.replace(BOX_GRID, () => draw + BOX_GRID)
  }
  if (!bundle.includes(SHOWN_AS_MESH)) {
    if (!bundle.includes(ENTITY_UPDATE)) throw new Error('the viewer bundle draws entities differently now')
    bundle = bundle.replace(ENTITY_UPDATE, () => SHOWN_AS_MESH)
  }
  fs.writeFileSync(file, bundle)
}

function patchServer () {
  const file = path.join(publicDir, '..', 'lib', 'mineflayer.js')
  const lib = fs.readFileSync(file, 'utf8')
  if (lib.includes('bot.viewer.draw =')) return
  const erase = '  bot.viewer.erase = '
  if (!lib.includes(erase)) throw new Error('the viewer server keeps its shapes somewhere else now')
  const draw = `  bot.viewer.draw = (primitive) => {
    primitives[primitive.id] = primitive
    for (const socket of sockets) {
      socket.emit('primitive', primitive)
    }
  }

`
  fs.writeFileSync(file, lib.replace(erase, () => draw + erase))
}

async function main () {
  const jar = await clientJar(process.argv[2])
  unpackTextures(jar)
  if (!process.argv[2]) fs.rmSync(jar)
  patchBundle()
  patchServer()
  console.log(`viewer extras in: new textures, armour stands, item frames, signs, beacon beams, ${addLookalikes()} block lookalikes`)
}

main().catch(e => { console.error(e.message); process.exit(1) })
