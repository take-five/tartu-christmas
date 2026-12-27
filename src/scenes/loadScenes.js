import * as THREE from 'three'
import { loadDog } from '../dog/loadDog.js'
import { rng } from '../random.js'
import { compile, pause, warmUp } from '../render/loading.js'
import { Scenes } from './Scenes.js'
import { SnowMark } from './SnowMark.js'
import { Wardrobe } from './Wardrobe.js'
import { Service } from './church/Service.js'
import { SCENES } from './groups/groups.js'
import { createMembers } from './members.js'
import { Snowmen } from './snowman/Snowmen.js'
import { SnowmenDrawing, prepareSnowman } from './snowman/SnowmenDrawing.js'
import { snowmanGeometry } from './snowman/shape.js'
import { clothMaterial } from './wear/cloth.js'
import { Outfit } from './wear/Outfit.js'
import { addFeltHat } from './wear/headwear.js'

/** The sky of the page stays at ten minutes to five. */
const NOW = 16 + 50 / 60

/** Loads the street scenes after the people and the streets. Each visit has its own scenes. `groups` replaces those of groups/groups.js in another world. */
export async function loadScenes({ renderer, scene, camera, field, city, people, traffic, walker, interactions, photos, quiet, quality, groups: known = SCENES, animals, isStill }) {
  const characters = new Map(people.characters.map((c) => [c.id, c]))
  // A missing file leaves some characters without a body, and their groups stay at home.
  const dogs = await loadDog({ renderer, scene, camera, field, quality, animals }).catch((error) => console.warn('The dog is missing:', error))
  const groups = known.filter(({ members }) => members.every(({ id, animal }) => (animal ? dogs : characters.get(id)?.levels)))
  const material = clothMaterial(field)
  await prepare({ renderer, scene, camera, material, characters })
  const { strollers } = people.pool
  const mark = new SnowMark()
  /** The places of the snowballs that have broken since the last question. Without sound nobody reads them, so only the last ones stay. */
  let broken = []
  const snow = { mark: (side) => mark.show(side), sound: ({ x, y, z }) => { broken = [...broken, { x, y, z }].slice(-4) } }
  const snowmen = new Snowmen()
  const snowmenDrawing = new SnowmenDrawing({ scene, field, snowmen, walk: city.terrain.walk, geometry: await snowmanGeometry({ isPlain: quality.plain, pause }) })
  await prepareSnowman(snowmenDrawing, { renderer, scene, camera })
  const paths = { network: strollers.network, walk: city.terrain.walk, crossingsOn: (edge) => strollers.road?.along(edge) ?? [] }
  const scenes = new Scenes({ groups, paths, characters, wardrobe: new Wardrobe(scene, material), random: rng(Date.now()), hour: () => NOW, world: { walker, photos, snow, quiet, snowmen }, most: quality.scenes, isStill })
  const service = new Service(scenes)
  interactions.add(() => scenes.offers)
  return {
    scenes,
    snowmen,
    start: (id, at) => scenes.start(id, at),
    clear: () => scenes.clear(),
    /** Standing people and their things, as obstacles for the player. */
    get colliders() {
      return [...scenes.colliders, ...snowmen.colliders]
    },
    /** What the sound plays for the scenes. */
    get concerts() {
      return scenes.concerts
    },
    /** `time` is the seconds since the start of the visit. The bell of the church rings by it. */
    update(dt, player, time) {
      const { road, covered } = strollers
      scenes.update(dt, player, { sees: (x, y, z) => people.drawing.sees(x, y, z), others: [...people.others, ...people.residents.flatMap(({ bodies }) => bodies)], road, covered, isNew: people.pool.jumped, isBusy: !people.isSettled || Boolean(traffic?.arriving) })
      service.update(time)
      people.guests = scenes
      snowmen.update(player)
      snowmenDrawing.update(player)
    },
    /** Snowballs for the sounds. Each one is given once. */
    heard() {
      const now = broken
      broken = []
      return now
    },
    draw(dt) {
      dogs?.draw(scenes.animals, camera)
      scenes.draw(dt)
    },
  }
}

/** Draws one hat of zero size, because the first use of a material takes some tens of milliseconds. */
async function prepare({ renderer, scene, camera, material, characters }) {
  const [person] = createMembers({ members: [{ id: 'm4', size: 1, look: {}, back: 0, side: 0 }] }, characters, rng(1))
  const outfit = new Outfit([person])
  addFeltHat(outfit, outfit.wearers[0])
  const mesh = Object.assign(outfit.mesh(material), { visible: false })
  await compile(renderer, mesh, camera, scene)
  scene.add(mesh)
  outfit.matrixOf(0).copy(new THREE.Matrix4().makeScale(0, 0, 0))
  await warmUp([mesh])
  mesh.removeFromParent()
  mesh.geometry.dispose()
  mesh.skeleton.dispose()
}
