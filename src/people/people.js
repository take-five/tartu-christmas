import * as THREE from 'three'
import { Hill } from '../kassitoome/Hill.js'
import { Passengers } from '../passengers/Passengers.js'
import { rng } from '../random.js'
import { compile, pause, warmUp } from '../render/loading.js'
import { stopFrame } from '../town/furniture.js'
import { PeopleRenderer } from './PeopleRenderer.js'
import { Tableware } from './tableware/Tableware.js'
import { Skates } from './gear/skates.js'
import { TREE, place } from '../square/layout.js'
import { Attention } from './attention.js'
import { Cast } from './cast.js'
import { loadCharacters, unpacked } from './characters.js'
import { Crowd } from './crowd.js'
import { Network } from './network.js'
import { PathFiles } from './PathFiles.js'
import { PathPool } from './paths.js'
import { Road, covers } from './Road.js'
import { Wardrobe } from './Wardrobe.js'

/** More than the pool, the square and the buses have together. */
const CAPACITY = 340

async function readPaths(name) {
  const response = await fetch(`./town/paths/${name}.json.gz`)
  if (!response.ok) throw new Error(`${name}.json.gz is missing (${response.status})`)
  return JSON.parse(new TextDecoder().decode(await unpacked(await response.arrayBuffer())))
}

/** The platforms of the loaded stops, with the heading of the street. */
function platformsIn(files, { town, terrain }) {
  return [...files.platforms].flatMap(([key, platforms]) => platforms.flatMap((platform) => {
    const stop = town.chunks.get(key)?.stops.find(({ id }) => id === platform.id)
    if (!stop) return []
    const { r } = stopFrame(stop, terrain.ground)
    return [{ ...platform, ahead: Math.atan2(r[0], r[1]) }]
  }))
}

async function uploadTextures(renderer, { bones, material }, uploaded) {
  const { clothes, clothesNormals } = material.userData.shared
  for (const texture of [bones, material.map, material.normalMap, clothes, clothesNormals]) {
    if (!texture || uploaded.has(texture)) continue
    uploaded.add(texture)
    renderer.initTexture(texture)
    await pause()
  }
}

/** Loads people in small steps between the frames of the city. `lit` resolves when the lamps give light, because the shaders depend on it.
 * `folk` replaces loadCharacters() in another world, and `crowd` has options for its Crowd. `quality.people` limits the people on the streets around the player, with those at the stops and in the buses.
 * Nobody moves where `isStill(x, z)` is true. */
export async function loadPeople({ renderer, scene, camera, field, city, square, lit, quality, folk = loadCharacters, crowd, isStill = () => false }) {
  const network = new Network()
  const files = new PathFiles({ network, town: city.town, terrain: city.terrain, read: readPaths })
  // The paths arrive while the characters load.
  files.follow(camera.position.x, camera.position.z)
  const { characters, first, arrivals, twins, complete } = await folk(field, { pause, tallest: renderer.capabilities.maxTextureSize })
  const group = new THREE.Group()
  const drawing = new PeopleRenderer(group, { capacity: CAPACITY, detailed: quality.detailedPeople, middle: quality.plainPeople })
  const skates = new Skates(group, field)
  const tableware = new Tableware(group, field)
  const uploaded = new Set()
  const meshes = []
  const receive = async (count = Infinity) => {
    for (let i = 0; i < count; i++) {
      const { value: character, done } = await arrivals.next()
      if (done) return
      await uploadTextures(renderer, character, uploaded)
      meshes.push(...drawing.add(character))
    }
  }
  await receive(first)
  // A missing file leaves some people invisible, but the others stay.
  await receive().catch((error) => console.warn('Some people are missing:', error))
  await lit
  await compile(renderer, group, camera, scene)
  scene.add(group)
  await warmUp([meshes[0], drawing.contacts, skates.gear.mesh, tableware.gear.mesh])

  const { walk } = city.terrain
  const wardrobe = new Wardrobe({
    twins,
    load: async (twin) => {
      await complete(twin)
      await uploadTextures(renderer, twin, uploaded)
      drawing.add(twin)
    },
    remove: (twin) => {
      drawing.remove(twin)
      for (const texture of [twin.material.map, twin.material.normalMap]) {
        texture.dispose()
        uploaded.delete(texture)
      }
      twin.material.dispose()
    },
  })
  const [treeX, treeZ] = place(TREE.u, TREE.v)
  const attention = new Attention([{ x: treeX, y: city.terrain.ground(treeX, treeZ) + 8, z: treeZ, reach: 40 }])
  const cast = new Cast(characters, rng(77), quality.faces)
  const visitors = new Crowd({ vendors: square.vendors, colliders: [...square.colliders, ...city.obstacles], ground: city.terrain.ground, walk, ice: square.iceLevel, share: quality.visitors, rare: quality.rare, isStill, ...crowd }, cast)
  await pause()
  const hill = new Hill({ scene: group, field, terrain: city.terrain, cast })
  await compile(renderer, group, camera, scene)
  await warmUp([hill.sleds.gear.mesh, hill.tracks])
  const pool = new PathPool({ network, walk, cast, limit: quality.people, isReady: files.isReady, rare: quality.rare, isStill })
  await pause()
  const passengers = new Passengers({ cast, pool, walk, stops: () => platformsIn(files, city) })
  let vehicles = []
  let scenes = { people: [], bodies: [] }
  pool.strollers.covered = (x, z) => vehicles.find((v) => covers(v, x, z))

  const people = {
    visitors,
    pool,
    hill,
    passengers,
    drawing,
    characters,
    cast,
    wardrobe,
    /** The people of the street scenes: { people, bodies }, and `spots` below their dogs. They move by themselves, see src/scenes. */
    get guests() {
      const all = [scenes, ...this.residents]
      return { spots: scenes.animals?.flatMap((dog) => dog.spots) ?? [], people: all.flatMap(({ people }) => people), bodies: all.flatMap(({ bodies }) => bodies) }
    },
    set guests(guests) {
      scenes = guests
    },
    /** People of src/encounters: sources of { people, bodies }. They also move by themselves. */
    residents: [],
    /** The people in the horse carriage, who move with it, see src/carriage. */
    riders: [],
    /** The guests and the staff of the room beside the player, who move by themselves, see src/rooms. */
    indoors: [],
    /** True when the streets around the player have their people. */
    get isSettled() {
      return !pool.arriving && pool.filling === 0
    },
    /** Everybody in the open who is not a guest. */
    get others() {
      return [...visitors.people, ...hill.people, ...pool.people, ...passengers.outside]
    },
    /** People in the open, whom a vehicle has to see. */
    get walking() {
      return [...pool.people, ...passengers.outside, ...this.guests.people]
    },
    /** Parts of the crossings that the cars keep free for people. */
    get claims() {
      return pool.strollers.road?.claimsOf([...pool.people, ...this.guests.people]) ?? []
    },
    /** From now on people look at the traffic lights and at the vehicles before they cross. `roads` is the result of loadTraffic(). */
    watch(roads) {
      pool.strollers.road = new Road(roads)
    },
    /** `buses` has the fleet and the ride of the player, when they are loaded, and `traffic` lists the moving cars. */
    update(t, dt, player, buses, traffic = []) {
      const sees = (x, y, z) => drawing.sees(x, y, z)
      files.follow(player.x, player.z)
      const guests = [...this.guests.people, ...this.riders, ...this.indoors]
      visitors.update(t, dt, player, this.guests.bodies, !square.sight.people)
      hill.update(dt, player)
      const running = buses?.fleet.buses.filter(({ pose }) => pose) ?? []
      vehicles = [...running, ...traffic]
      if (pool.strollers.road) pool.strollers.road.vehicles = vehicles
      pool.limit = quality.people - passengers.visible.length - guests.length
      pool.update(dt, player, sees, [...visitors.people, ...hill.people, ...passengers.outside, ...this.guests.bodies])
      cast.people = [...visitors.people, ...hill.people, ...pool.people, ...passengers.people, ...guests]
      passengers.update(dt, t, player, sees, { buses: running, mine: buses?.ride.bus, seat: buses?.ride.seat, jumped: pool.jumped })
      cast.people = [...visitors.people, ...hill.people, ...pool.people, ...passengers.people, ...guests]
      // The check takes as long as the choice of the people, so it comes once, after the last ones.
      if (pool.filling === 1) cast.settle()
      else if (!pool.filling) cast.update(player, sees)
      const shown = [...(square.sight.people ? visitors.people : []), ...hill.people, ...pool.people, ...passengers.visible, ...guests]
      attention.update(shown.filter(({ x, z }) => !isStill(x, z)), player, dt)
      drawing.update(shown, camera, this.guests.spots)
      tableware.update(guests)
      skates.update([...(square.sight.people ? visitors.skaters.people : []), ...guests.filter((p) => p.skates !== undefined)])
      hill.draw(player)
    },
  }
  return people
}
