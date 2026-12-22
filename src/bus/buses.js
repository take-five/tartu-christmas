import * as THREE from 'three'
import { BusRenderer, SIGHT, buildModel } from './BusRenderer.js'
import { Fleet } from './Fleet.js'
import { Ride } from './Ride.js'
import { Timetable } from './Timetable.js'
import { buildTrack, pointAt } from './Track.js'
import { StopSigns } from './StopSigns.js'
import { BusPanel } from './panel.js'
import { beside, insideOf } from './place.js'
import { poseOf } from './pose.js'
import { BUS, FRONT, REAR } from './size.js'

/** The scene is a winter evening, and at this time all day lines are on the way. */
const START = 16 * 3600 + 50 * 60
/** The board of a stop shows within this distance, in metres. */
const AT_STOP = 14
/** Buses appear beyond the fog, or behind the player but not beside them. */
const [HIDDEN, BEHIND] = [380, 70]
/** The city loads around a point this many seconds ahead of a ride. Tiles need less time than the files of the city. */
const [TILES_AHEAD, FILES_AHEAD] = [6, 30]
const FARTHEST = [80, 420]
const HALF = BUS.width / 2

const nextFrame = () => new Promise(requestAnimationFrame)

/** Places of the stops: id to { id, x, z }. */
function stopsOf(patterns, tracks) {
  const stops = new Map()
  patterns.forEach(({ stops: calls }, k) => calls.forEach(([id], i) => {
    const s = tracks[k].stops[i]
    const [[ax, az], [bx, bz]] = [pointAt(tracks[k], s - 1), pointAt(tracks[k], s + 1)]
    const [x, z] = beside({ x: (ax + bx) / 2, z: (az + bz) / 2, dx: (bx - ax) / 2, dz: (bz - az) / 2 }, HALF + 1.5, 0)
    if (!stops.has(id)) stops.set(id, { id, x, z })
  }))
  return [...stops.values()]
}

/** The shaders for the screen and for a render target differ, and the city is drawn into a target. */
async function compile(renderer, group, camera, scene) {
  const target = new THREE.WebGLRenderTarget(1, 1)
  renderer.setRenderTarget(target)
  const compiled = renderer.compileAsync(group, camera, scene)
  renderer.setRenderTarget(null)
  target.dispose()
  await compiled
}

/**
 * Loads the buses in small steps between the frames of the city. `goTo(view)` moves the player and loads the place.
 * `people()` lists people who can stand on the road, and `cars()` the cars. `gatesAlong(track)` finds the traffic lights of a track.
 */
export async function loadBuses({ renderer, scene, camera, field, walker, city, goTo, people = () => [], signals = null, gatesAlong = () => [], cars = () => [] }) {
  const { terrain, town } = city
  const response = await fetch('./town/rides.json')
  if (!response.ok) throw new Error(`rides.json is missing (${response.status})`)
  const rides = await response.json()
  const tracks = []
  for (const pattern of rides.patterns) {
    const track = buildTrack(rides.edges, pattern)
    tracks.push(Object.assign(track, { gates: gatesAlong(track) }))
    await nextFrame()
  }
  const timetable = new Timetable(rides)
  const seen = (x, z) => {
    const away = Math.hypot(x - camera.position.x, z - camera.position.z)
    if (away > HIDDEN) return false
    ball.center.set(x, camera.position.y, z)
    return away < BEHIND || view.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)).intersectsSphere(ball)
  }
  const fleet = new Fleet(timetable, (k) => tracks[k], { unseen: (x, z) => !seen(x, z), signals })
  const ride = new Ride(fleet, walker)
  const stops = stopsOf(rides.patterns, tracks)
  await nextFrame()
  // The far model first, because it prepares the code for the near one, which has more parts.
  const far = await buildModel(false, nextFrame)
  await nextFrame()
  const near = await buildModel(true, nextFrame)
  await nextFrame()
  const drawing = new BusRenderer({ scene, field, patterns: rides.patterns, near, far })
  await nextFrame()
  const lines = Map.groupBy(rides.patterns.flatMap(({ line, stops: calls }) => calls.map(([id]) => ({ id, line }))), ({ id }) => id)
  const signs = new StopSigns({
    scene,
    field,
    ground: terrain.ground,
    stopsNear: (x, z, reach) => [...town.chunks.values()].flatMap((chunk) => chunk.stops.filter((s) => Math.hypot(s.x - x, s.z - z) < reach)),
    linesOf: (id) => [...new Set((lines.get(id) ?? []).map(({ line }) => line))].sort((a, b) => a - b),
  })
  let signsAt = 0
  await nextFrame()
  await compile(renderer, drawing.group, camera, scene)
  await nextFrame()
  fleet.start(START)
  await nextFrame()

  /** Puts the player at a stop of a line shortly before its bus. */
  async function goToRide(line, to) {
    ride.end()
    const found = ride.find(line, to)
    if (found.clock) fleet.start(found.clock)
    const stand = () => {
      const place = ride.waitingPlace(found)
      walker.stand(place)
      return place
    }
    const { x, z, yaw } = stand()
    const y = walker.y
    await goTo({ from: [x, y, z], to: [x - Math.sin(yaw), y, z - Math.cos(yaw)] })
    // Only now the obstacles of the place are known.
    stand()
  }
  const panel = new BusPanel({ timetable, rows: [...new Set(rides.patterns.map(({ line, to }) => `${line}|${to}`))], ride, goToRide })

  const buses = {
    fleet,
    ride,
    drawing,
    panel,
    goToRide,
    /** Moves the buses and a player on board. Call before the walker moves. */
    update(dt, t) {
      const player = ride.before(dt)
      const crowd = people().map(({ x, z, street }) => ({ x, z, r: 0.1, yields: !street }))
      fleet.step(dt, { ...player, obstacles: [...(player.obstacles ?? []), ...crowd], guests: cars() })
      for (const bus of fleet.buses) {
        const { place } = bus
        if (bus !== ride.bus && Math.hypot(place.x - walker.x, place.z - walker.z) > SIGHT) {
          bus.pose = null
          continue
        }
        bus.pose = poseOf(bus, terrain, bus.pose, dt)
        const [ax, az] = pointAt(bus.track, bus.s + 1, bus.detour)
        const [bx, bz] = pointAt(bus.track, bus.s - 1, bus.detour)
        const turn = Math.atan2(place.dx * (az - bz) - place.dz * (ax - bx), place.dx * (ax - bx) + place.dz * (az - bz))
        bus.steer = (bus.steer ?? 0) + (turn - (bus.steer ?? 0)) * Math.min(1, dt * 6)
        bus.slows = bus.v < (bus.lastV ?? 0) - 0.3 * dt || (bus.slows && bus.v < (bus.lastV ?? 0))
        bus.lastV = bus.v
      }
      ride.after(dt)
      this.pushPlayer()
      if (t > signsAt) {
        signsAt = t + 0.4
        signs.update(walker.x, walker.z)
      }
      const { news } = ride
      if (news) drawing.news.write(news.stop ? 'Peatus' : news.end ? 'Lõpp-peatus' : 'Järgmine peatus', news.stop ?? news.next)
      panel.update(t, stops.filter((s) => Math.hypot(s.x - walker.x, s.z - walker.z) < AT_STOP).sort((a, b) => Math.hypot(a.x - walker.x, a.z - walker.z) - Math.hypot(b.x - walker.x, b.z - walker.z))[0])
    },
    /** A bus that turns can touch a player who stands still. */
    pushPlayer() {
      if (ride.bus || walker.free) return
      const hit = this.collidersAround(walker.x, walker.z).length && fleet.buses.some(({ place }) => {
        const [right, back] = insideOf(place, walker.x, walker.z)
        return Math.abs(right) < HALF + 0.3 && back > FRONT - 0.3 && back < REAR + 0.3
      })
      if (hit) [walker.x, walker.z] = walker.pushed(walker.x, walker.z)
    },
    draw: (t) => drawing.update(fleet.buses, camera, ride.bus, t),
    collidersAround(x, z) {
      return fleet.buses.filter(({ place, pose }) => pose && Math.hypot(place.x - x, place.z - z) < 12).map(({ place, pose }) => ({
        ring: [[-HALF, FRONT], [HALF, FRONT], [HALF, REAR], [-HALF, REAR]].map(([right, back]) => beside(place, right, back)), y0: pose.y - 1, y1: pose.y + 2.5,
      }))
    },
    /** Places on the road ahead of a ride where the city must be ready: [tiles, files]. Without a ride both are null. */
    ahead() {
      const { bus } = ride
      if (!bus) return [null, null]
      return [TILES_AHEAD, FILES_AHEAD].map((seconds, i) => pointAt(bus.track, Math.min(bus.track.length - 1, bus.s + Math.min(FARTHEST[i], Math.max(bus.v, 7) * seconds))))
    },
  }
  // Every material is drawn once before the player looks at a bus, because the driver finishes a shader at its first draw.
  await drawing.warmUp(nextFrame)
  return buses
}

const view = new THREE.Frustum()
const matrix = new THREE.Matrix4()
const ball = new THREE.Sphere(new THREE.Vector3(), 9)
