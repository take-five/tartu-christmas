import * as THREE from 'three'
import { Passengers } from '../passengers/Passengers.js'
import { rng } from '../random.js'
import { stopFrame } from '../town/furniture.js'
import { PeopleRenderer } from './PeopleRenderer.js'
import { Cast } from './cast.js'
import { loadCharacters, unpacked } from './characters.js'
import { Crowd } from './crowd.js'
import { Network } from './network.js'
import { PathFiles } from './PathFiles.js'
import { PathPool } from './paths.js'
import { Road, covers } from './Road.js'

const nextFrame = () => new Promise(requestAnimationFrame)
/** More than the pool, the square and the buses have together. */
const CAPACITY = 340
/** People on the streets around the player, with those at the stops and in the buses. */
const MOST = 150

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

/** The shaders for the screen and for a render target differ, and the city is drawn into a target. */
function compile(renderer, group, camera, scene) {
  const target = new THREE.WebGLRenderTarget(1, 1)
  renderer.setRenderTarget(target)
  const compiled = renderer.compileAsync(group, camera, scene)
  renderer.setRenderTarget(null)
  target.dispose()
  return compiled
}

/**
 * The driver finishes a shader at its first draw, which takes some tens of milliseconds.
 * Each kind of material is drawn once in its own frame, with matrices of zero size.
 */
async function warmUp(meshes) {
  for (const mesh of meshes) {
    Object.assign(mesh, { count: 1, visible: true })
    await nextFrame()
    mesh.visible = false
    await nextFrame()
  }
}

async function uploadTextures(renderer, { bones, material }, uploaded) {
  const { clothes, clothesNormals } = material.userData.shared
  for (const texture of [bones, material.map, material.normalMap, clothes, clothesNormals]) {
    if (uploaded.has(texture)) continue
    uploaded.add(texture)
    renderer.initTexture(texture)
    await nextFrame()
  }
}

/**
 * Loads people in small steps between the frames of the city. The result comes when the first
 * characters are there. `complete` tells when the rest has followed.
 */
export async function loadPeople({ renderer, scene, camera, field, city, square }) {
  const network = new Network()
  const files = new PathFiles({ network, town: city.town, terrain: city.terrain, read: readPaths })
  // The paths arrive while the characters load.
  files.follow(camera.position.x, camera.position.z)
  const { characters, first, arrivals } = await loadCharacters(field, { pause: nextFrame })
  const group = new THREE.Group()
  const drawing = new PeopleRenderer(group, { capacity: CAPACITY })
  const uploaded = new Set()
  const receive = async (count = Infinity) => {
    for (let i = 0; i < count; i++) {
      const { value: character, done } = await arrivals.next()
      if (done) return
      await uploadTextures(renderer, character, uploaded)
      const meshes = drawing.add(character)
      if (i === 0 && !scene.children.includes(group)) {
        await compile(renderer, group, camera, scene)
        scene.add(group)
        await warmUp([meshes[0], drawing.contacts])
      }
    }
  }
  await receive(first)

  const { walk } = city.terrain
  const cast = new Cast(characters, rng(77))
  const visitors = new Crowd({ vendors: square.vendors, colliders: square.colliders, ground: city.terrain.ground, walk, ice: square.iceLevel }, cast)
  await nextFrame()
  const pool = new PathPool({ network, walk, cast, limit: MOST, isReady: files.isReady })
  await nextFrame()
  const passengers = new Passengers({ cast, pool, walk, stops: () => platformsIn(files, city) })
  let vehicles = []
  pool.strollers.covered = (x, z) => vehicles.find((v) => covers(v, x, z))

  const people = {
    visitors,
    pool,
    passengers,
    drawing,
    characters,
    cast,
    /** People in the open, whom a vehicle has to see. */
    get walking() {
      return [...pool.people, ...passengers.outside]
    },
    /** Parts of the crossings that the cars keep free for people. */
    get claims() {
      return pool.strollers.road?.claimsOf(pool.people) ?? []
    },
    /** From now on people look at the traffic lights and at the vehicles before they cross. `roads` is the result of loadTraffic(). */
    watch(roads) {
      pool.strollers.road = new Road(roads)
    },
    /** `buses` has the fleet and the ride of the player, when they are loaded, and `traffic` lists the moving cars. */
    update(t, dt, player, buses, traffic = []) {
      const sees = (x, y, z) => drawing.sees(x, y, z)
      files.follow(player.x, player.z)
      visitors.update(t, dt, player)
      const running = buses?.fleet.buses.filter(({ pose }) => pose) ?? []
      vehicles = [...running, ...traffic]
      if (pool.strollers.road) pool.strollers.road.vehicles = vehicles
      pool.limit = MOST - passengers.visible.length
      pool.update(dt, player, sees, [...visitors.people, ...passengers.outside])
      cast.people = [...visitors.people, ...pool.people, ...passengers.people]
      passengers.update(dt, t, player, sees, { buses: running, mine: buses?.ride.bus, seat: buses?.ride.seat, jumped: pool.jumped })
      cast.people = [...visitors.people, ...pool.people, ...passengers.people]
      if (pool.filling) cast.settle()
      else cast.update(player, sees)
      drawing.update([...(square.sight.people ? visitors.people : []), ...pool.people, ...passengers.visible], camera)
    },
  }
  // A missing file leaves some people invisible, but the others stay.
  people.complete = receive().catch((error) => console.warn('Some people are missing:', error))
  return people
}
