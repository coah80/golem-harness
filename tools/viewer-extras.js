#!/usr/bin/env node
const fs = require('fs')
const path = require('path')
const { execFileSync } = require('child_process')

const viewerDir = path.join(__dirname, '..', 'node_modules', 'prismarine-viewer')
const publicDir = path.join(viewerDir, 'public')
const MANIFEST = 'https://piston-meta.mojang.com/mc/game/version_manifest_v2.json'
const TEXTURES = ['item', 'block', 'entity/equipment/humanoid', 'entity/equipment/humanoid_leggings', 'entity/equipment/happy_ghast_body', 'entity/armorstand', 'entity/ghast', 'entity/chest', 'painting', 'font']

const DRAW_BEAM = 'if("beam"===e.type){const t=new n.Group;for(const[i,r]of[[.2,.9],[.25,.2]]){const o=new n.Mesh(new n.BoxBufferGeometry(2*i,e.height,2*i),new n.MeshBasicMaterial({color:e.color,transparent:!0,opacity:r,depthWrite:r>.5,fog:!1}));o.position.set(e.x,e.y+e.height/2,e.z),t.add(o)}return t}'
const DRAW_MESH = 'if("mesh"===e.type){const t=new n.Group;for(const i of e.parts){const r=new n.BufferGeometry;r.setAttribute("position",new n.Float32BufferAttribute(i.positions,3)),r.setAttribute("normal",new n.Float32BufferAttribute(i.normals,3)),r.setAttribute("uv",new n.Float32BufferAttribute(i.uvs,2)),r.setIndex(i.indices);const o=new n.MeshLambertMaterial({transparent:!0,alphaTest:.1,color:i.color,side:n.DoubleSide,visible:!1});(new n.TextureLoader).load(i.texture,e=>{e.magFilter=n.NearestFilter,e.minFilter=n.NearestFilter,e.flipY=!1,o.map=e,o.visible=!0,o.needsUpdate=!0}),t.add(new n.Mesh(r,o))}return t}'
const BOX_GRID = 'if("boxgrid"===e.type)'
const DRAWN_AS_MESH = ['armor_stand', 'item_frame', 'glow_item_frame', 'painting', 'happy_ghast']
const ENTITY_GUARD = `if(${JSON.stringify(DRAWN_AS_MESH)}.includes(e.name))return;`
const ENTITY_DELETE = 'if(e.delete&&(this.scene.remove(t)'
const ENTITY_SIZE = 'e.size&&t.scale.setScalar(e.size);'
const ENTITY_UPDATE = /(update\(e\)\{)(?:if\([^{}]*?\)return;)?(if\(!this\.entities\[e\.id\]\)\{const t=function\(e,t\)\{if\(e\.name\)try)/

const WOODS = ['planks', 'wood', 'log', 'leaves', 'sapling', 'sign', 'wall_sign', 'hanging_sign', 'wall_hanging_sign', 'pressure_plate', 'trapdoor', 'button', 'stairs', 'slab', 'fence_gate', 'fence', 'door']
const LOOKALIKES = {
  resin_block: 'orange_terracotta',
  resin_bricks: 'orange_terracotta',
  chiseled_resin_bricks: 'orange_terracotta',
  resin_brick_stairs: 'red_sandstone_stairs',
  resin_brick_slab: 'red_sandstone_slab',
  resin_brick_wall: 'red_sandstone_wall',
  pale_moss_block: 'moss_block',
  pale_moss_carpet: 'moss_carpet',
  stripped_pale_oak_log: 'stripped_birch_log',
  stripped_pale_oak_wood: 'stripped_birch_wood',
  ...Object.fromEntries(WOODS.map(part => [`pale_oak_${part}`, `birch_${part}`]))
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

function unpack (jar, root, folders, out) {
  fs.rmSync(out, { recursive: true, force: true })
  fs.mkdirSync(out, { recursive: true })
  execFileSync('unzip', ['-q', '-o', jar, ...folders.map(f => `${root}${f}`), '-d', out])
  for (const top of fs.readdirSync(path.join(out, root))) fs.renameSync(path.join(out, root, top), path.join(out, top))
  fs.rmSync(path.join(out, root.split('/')[0]), { recursive: true })
}

function addBlocks () {
  const file = path.join(publicDir, 'blocksStates', '1.21.11.json')
  const states = JSON.parse(fs.readFileSync(file, 'utf8'))
  const nothing = { variants: { '': { model: { textures: states.white_bed.variants[''].model.textures, elements: [], ao: true } } }, bakedByCamera: true }
  const { blocksArray } = require('minecraft-data')('1.21.11')
  const looksEmpty = state => state.variants && Object.values(state.variants).flat().every(v => v.model && !v.model.elements?.length)
  const hasModel = name => fs.existsSync(path.join(viewerDir, 'now', 'blockstates', `${name}.json`))
  let baked = 0
  for (const { name } of blocksArray) {
    if (LOOKALIKES[name] && states[LOOKALIKES[name]]) states[name] = states[LOOKALIKES[name]]
    else if (/chest$/.test(name) || (hasModel(name) && (!states[name] || states[name].bakedByCamera || looksEmpty(states[name])))) {
      if (/^(cave_|void_)?air$|^(barrier|light|structure_void|moving_piston|water|lava|bubble_column)$/.test(name)) continue
      states[name] = nothing
      baked++
    }
  }
  fs.writeFileSync(file, JSON.stringify(states))
  return baked
}

function patchBundle () {
  const file = path.join(publicDir, 'index.js')
  let bundle = fs.readFileSync(file, 'utf8')
  for (const [mark, draw] of [['if("beam"===e.type)', DRAW_BEAM], ['if("mesh"===e.type)', DRAW_MESH]]) {
    if (bundle.includes(mark)) continue
    if (!bundle.includes(BOX_GRID)) throw new Error('the viewer bundle has no place for new shapes')
    bundle = bundle.replace(BOX_GRID, () => draw + BOX_GRID)
  }
  if (!ENTITY_UPDATE.test(bundle)) throw new Error('the viewer bundle draws entities differently now')
  bundle = bundle.replace(ENTITY_UPDATE, (all, start, rest) => start + ENTITY_GUARD + rest)
  if (!bundle.includes(ENTITY_SIZE)) {
    if (!bundle.includes(ENTITY_DELETE)) throw new Error('the viewer bundle has no place for the size of a creature')
    bundle = bundle.replace(ENTITY_DELETE, () => ENTITY_SIZE + ENTITY_DELETE)
  }
  fs.writeFileSync(file, bundle)
}

const SERVER_PATCHES = {
  'lib/mineflayer.js': [
    ['bot.viewer.draw =', '  bot.viewer.erase = ', `  bot.viewer.draw = (primitive) => {
    primitives[primitive.id] = primitive
    for (const socket of sockets) {
      socket.emit('primitive', primitive)
    }
  }

  bot.viewer.erase = `],
    ['bot.viewer.lens', `      const packet = { pos: bot.entity.position, yaw: bot.entity.yaw, addMesh: true }
      if (firstPerson) {
        packet.pitch = bot.entity.pitch`, `      const eye = (bot.viewer.lens && bot.viewer.lens()) || bot.entity
      const packet = { pos: eye.position, yaw: eye.yaw, addMesh: true }
      if (firstPerson) {
        packet.pitch = eye.pitch`]
  ],
  'viewer/lib/worldView.js': [
    ['size: e.metadata', 'emit(\'entity\', { id: e.id, pos: e.position, pitch: e.pitch, yaw: e.yaw })',
      'emit(\'entity\', { id: e.id, pos: e.position, pitch: e.pitch, yaw: e.yaw, size: e.metadata?.[16] === true ? 0.5 : 1 })']
  ]
}

function patchServer () {
  for (const [file, patches] of Object.entries(SERVER_PATCHES)) patchFile(path.join(publicDir, '..', file), patches)
}

function patchFile (file, patches) {
  let lib = fs.readFileSync(file, 'utf8')
  for (const [mark, before, after] of patches) {
    if (lib.includes(mark)) continue
    if (!lib.includes(before)) throw new Error(`the viewer server has no place for ${mark}`)
    lib = lib.replace(before, () => after)
  }
  fs.writeFileSync(file, lib)
}

async function main () {
  const jar = await clientJar(process.argv[2])
  unpack(jar, 'assets/minecraft/textures/', TEXTURES.map(t => `${t}/*.png`), path.join(publicDir, 'textures', 'now'))
  unpack(jar, 'assets/minecraft/', ['blockstates/*.json', 'models/block/*.json'], path.join(viewerDir, 'now'))
  unpack(jar, 'data/minecraft/', ['painting_variant/*.json'], path.join(viewerDir, 'now', 'data'))
  const baked = addBlocks()
  if (!process.argv[2]) fs.rmSync(jar)
  patchBundle()
  patchServer()
  console.log(`viewer extras in: new textures, armour stands, item frames, paintings, happy ghasts, beacon beams, ${baked} more blocks`)
}

main().catch(e => { console.error(e.message); process.exit(1) })
