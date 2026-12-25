// Draws houses in the light of a grey day without snow. Only compare.mjs opens this page.
import * as THREE from 'three'
import { City } from '../../src/city/City.js'
import { LightField } from '../../src/light/LightField.js'
import { createMaterials } from '../../src/materials.js'
import { toGeometry } from '../../src/geo/MeshBuilder.js'
import { buildTile } from '../../src/tiles/buildTile.js'
import { keyOf, TILE, tileOf } from '../../src/tiles/grid.js'
import { chunkOf } from '../../src/town/Chunk.js'
import { joinTown } from '../../src/town/wholeCity.js'
import { aim } from './camera.js'

const read = async (path, as) => (await fetch(path))[as]()
const [map, fronts, streets, heights, index] = await Promise.all([read('./city.json', 'json'), read('./fronts.json', 'json'), read('./streets.json', 'json'), read('./heights.bin', 'arrayBuffer'), read('./town/index.json', 'json')])
const city = joinTown(new City({ ...map, fronts, streets }, heights), index)

const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true })
renderer.shadowMap.enabled = true
document.body.append(renderer.domElement)
const scene = new THREE.Scene()
scene.background = new THREE.Color('#cfd6dc')
scene.add(new THREE.HemisphereLight('#eef3f8', '#a39c92', 2.1))
const sun = new THREE.DirectionalLight('#fff6e8', 1.6)
sun.castShadow = true
sun.shadow.mapSize.set(4096, 4096)
sun.shadow.normalBias = 0.1
Object.assign(sun.shadow.camera, { left: -70, right: 70, top: 70, bottom: -70, near: 1, far: 300 })
scene.add(sun, sun.target)

// The light field has no lamps here. The roof material of the page draws snow, so roofs get a plain one.
const field = new LightField(renderer, city.terrain)
const materials = await createMaterials(field, 8, city.labels)
const plain = (options) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide, ...options })
Object.assign(materials, {
  roof: plain(),
  ground: plain({ vertexColors: false, color: '#8f8c87' }),
  window: plain({ vertexColors: false, color: '#39434c', roughness: 0.3 }),
})
const NOT_DRAWN = ['snow', 'bulbs', 'water', 'pane']

/** Houses outside the centre are in the chunks of the town. They must be loaded before the tiles are built, or the picture is empty. */
async function loadTown(tx, tz) {
  const corners = [-1, 2].flatMap((i) => [-1, 2].map((k) => chunkOf((tx + i) * TILE, (tz + k) * TILE)))
  for (const [cx, cz] of corners) {
    if (city.town.exists.has(keyOf(cx, cz)) && !city.town.chunks.has(keyOf(cx, cz))) city.town.add(cx, cz, await read(`./town/${cx}_${cz}.json`, 'json'))
  }
}

const built = new Set()
function build(tx, tz) {
  if (built.has(`${tx},${tz}`)) return
  built.add(`${tx},${tz}`)
  for (const [name, { arrays }] of Object.entries(buildTile(tx, tz, true, city).parts)) {
    if (NOT_DRAWN.includes(name)) continue
    const mesh = new THREE.Mesh(toGeometry(arrays), materials[name])
    mesh.castShadow = mesh.receiveShadow = true
    scene.add(mesh)
  }
}

/** Draws the part `crop` of the picture of a camera at the size `width` by `height`. `at` is the place of the house. */
window.draw = async ({ camera: data, crop, near, width, height, at: [x, y, z] }) => {
  const [tx, tz] = tileOf(x, z)
  await loadTown(tx, tz)
  for (const i of [-1, 0, 1]) for (const k of [-1, 0, 1]) build(tx + i, tz + k)
  const camera = new THREE.PerspectiveCamera()
  aim(camera, data, crop, near)
  // The sun stands behind the shoulder of the viewer, so that the wall in the photo is lit.
  const back = new THREE.Vector3(...data.position).sub(new THREE.Vector3(x, y, z)).setY(0).normalize()
  sun.position.set(x + back.x * 60 - back.z * 60, y + 90, z + back.z * 60 + back.x * 60)
  sun.target.position.set(x, y, z)
  field.follow(x, z)
  renderer.setSize(width, height)
  renderer.render(scene, camera)
}
document.body.className = 'ready'
