import * as THREE from 'three'
import { ParkedCars } from './parked/ParkedCars.js'
import { TrafficLights } from '../traffic/TrafficLights.js'
import { PARKED_REACH, VehicleRenderer } from './VehicleRenderer.js'
import { outline } from './outline.js'
import { matrixOf, standOn } from './pose.js'
import { TYPES } from './types.js'

/** Cars beyond this distance are not drawn, and the fog hides them. */
const SIGHT = 480
/** The player is an obstacle for cars also where they will be after this time, in seconds. */
const SOON = 0.8
/** The springs smooth steps of the ground over this time, in seconds. */
const SPRING = 0.12
/** A car indicates this many metres before a turn. */
const INDICATES = 32

const nextFrame = () => new Promise(requestAnimationFrame)

async function fetchJson(name) {
  const response = await fetch(`./town/${name}.json`)
  if (!response.ok) throw new Error(`${name}.json is missing (${response.status})`)
  return response.json()
}

/** Steering, blinkers and the height of a car on the road, for the drawing. */
function dress(car, terrain, dt) {
  const { place, piece, size } = car
  const pose = standOn(terrain, place, car.type, car.onDeck)
  const share = car.pose ? 1 - Math.exp(-dt / SPRING) : 1
  for (const [name, value] of Object.entries(pose)) pose[name] = car.pose && Math.abs(value - car.pose[name]) < 0.5 ? car.pose[name] + (value - car.pose[name]) * share : value
  Object.assign(car, { pose, matrix: matrixOf(place, pose, car.matrix), x: place.x, y: pose.y, z: place.z, lamps: 1 })
  car.pointAt(0.6, ahead)
  car.pointAt(-0.6, behind)
  const [dx, dz] = [ahead[0] - behind[0], ahead[1] - behind[1]]
  const turn = Math.atan2(place.dx * dz - place.dz * dx, place.dx * dx + place.dz * dz)
  car.steer = (car.steer ?? 0) + (Math.max(-0.6, Math.min(0.6, turn)) - (car.steer ?? 0)) * Math.min(1, dt * 7)
  const way = piece.junction === undefined ? car.path[car.k + 1] : piece
  car.blink = car.aside ? (car.driven - car.aside.from < size.wheelbase + 14 ? -1 : 1) : way && way !== piece && piece.line.length - car.s > INDICATES ? 0 : way?.side ?? 0
}
const [ahead, behind] = [[0, 0], [0, 0]]

/**
 * Loads the cars and their models in small steps between the frames of the city. `buses()` lists the buses, and `crowd()` people
 * who can stand on the road. `claims()` lists the parts of crossings that people use.
 */
export async function loadVehicles({ renderer, scene, camera, field, city, walker, traffic, signals, plans, buses = () => null, crowd = () => [], claims = () => [] }) {
  const file = await fetchJson('parked')
  const parked = new ParkedCars(file, city.terrain)
  await nextFrame()
  const drawing = await VehicleRenderer.create({ scene, field, pause: nextFrame })
  const lights = new TrafficLights({ plans, signals, field, terrain: city.terrain })
  drawing.group.add(lights.group)
  await nextFrame()
  // The city is drawn into a target, and shaders for a target differ from those for the screen.
  const target = new THREE.WebGLRenderTarget(1, 1)
  renderer.setRenderTarget(target)
  const compiled = renderer.compileAsync(drawing.group, camera, scene)
  renderer.setRenderTarget(null)
  target.dispose()
  await compiled
  await drawing.warmUp(nextFrame)
  const busesNear = ({ x, z }) => buses()?.fleet.buses.filter(({ place }) => Math.hypot(place.x - x, place.z - z) < 560) ?? []
  const inSteps = async (steps) => {
    let pause = performance.now()
    for (const _ of steps) if (performance.now() > pause + 4) {
      await nextFrame()
      pause = performance.now()
    }
  }
  await inSteps(traffic.prepare(camera.position.x, camera.position.z))
  traffic.buses = busesNear(camera.position)
  await inSteps(traffic.filling(camera.position.x, camera.position.z))
  return {
    parked,
    drawing,
    traffic,
    /** Moves the cars. Call after the buses and the player moved. */
    update(dt) {
      const { x, z } = camera.position
      signals.clock = buses()?.fleet.clock ?? signals.clock + dt
      traffic.buses = busesNear(camera.position)
      const stands = !walker.seat && walker.y - walker.floor < 5
      const player = stands ? [0, SOON].map((s) => ({ x: walker.x + walker.speed.x * s, z: walker.z + walker.speed.z * s, r: 0.4 })) : []
      traffic.obstacles = [...player, ...crowd().map((p) => ({ x: p.x, z: p.z, r: 0.2, yields: !p.street }))]
      traffic.claims = claims()
      traffic.update(dt, x, z)
      for (const car of traffic.cars) dress(car, city.terrain, dt)
    },
    draw(t) {
      const { x, z } = camera.position
      lights.update(t, camera.position)
      drawing.begin(camera, t)
      for (const car of traffic.cars) if (Math.hypot(car.x - x, car.z - z) < SIGHT) drawing.add(car)
      parked.each(x, z, PARKED_REACH, (car) => drawing.add(car))
      drawing.finish()
    },
    /** The ground in a box has changed. */
    refresh: (box) => parked.refresh(box),
    /** The moving vehicles in the form that the sounds need. */
    heard: () => traffic.cars.filter((car) => car.pose).map((car) => ({ key: car, kind: car.type === 'lorry' ? 'lorry' : 'car', x: car.x, y: car.y + 0.7, z: car.z, speed: car.v })),
    collidersAround: (x, z) => [
      ...parked.collidersAround(x, z),
      ...lights.collidersAround(x, z),
      ...traffic.cars.filter(({ place, pose }) => pose && Math.hypot(place.x - x, place.z - z) < 8)
        .map(({ place, pose, type }) => ({ ring: outline(place, type), y0: pose.y - 1, y1: pose.y + TYPES[type].height })),
    ],
  }
}
