import * as THREE from 'three'
import { clearInTiles } from '../people/obstacles.js'
import { underfoot } from '../sound/underfoot.js'
import { unpacked } from '../people/characters.js'
import { compile, pause, warmUp } from '../render/loading.js'
import { readAnimal } from '../fourLegs/model.js'
import { clothMaterial } from '../scenes/wear/cloth.js'
import { addFeltHat } from '../scenes/wear/headwear.js'
import { Outfit } from '../scenes/wear/Outfit.js'
import { Carriage } from './Carriage.js'
import { Reins, addReinEnds } from './Reins.js'
import { Ride } from './Ride.js'
import { RideLine } from './RideLine.js'
import { Riders } from './Riders.js'
import { CarriageDrawing } from './drawing/CarriageDrawing.js'
import { createSign, signPlace } from './drawing/sign.js'
import { CORNERS } from './route.js'

/** Farther away than this nothing moves, and the carriage goes back to its stand, in metres. */
const REACH = 340
/** The hat of the driver and the reins in the hands are drawn up to this distance, and the player keeps the carriage at the stand, in metres. */
const [HAT, WAITS_FOR] = [45, 14]

async function fetchHorse() {
  const response = await fetch('./horse.bin.gz')
  if (!response.ok) throw new Error(`horse.bin.gz is missing (${response.status})`)
  return readAnimal(await unpacked(await response.arrayBuffer()))
}

/** The horse and its carriage. `people` is the result of loadPeople(), `buses()` lists the buses, and `traffic` has the cars, or is missing without them. `animals(kind, model)` changes the horse in another world and returns its picture.
 * The carriage does not leave while a part of its way is still, and at a still stand the horse does not move. */
export async function loadCarriage({ renderer, scene, camera, field, city, tiles, walker, interactions, square, people, traffic, buses, animals, isStill = () => false }) {
  const { terrain } = city
  const [model, picture] = await Promise.all([fetchHorse(), new THREE.TextureLoader().loadAsync('./tex/horse.webp')])
  const map = animals?.('horse', { ...model, map: picture }) ?? picture
  Object.assign(map, { colorSpace: THREE.SRGBColorSpace, flipY: false, anisotropy: 4 })
  await pause()
  const drawing = new CarriageDrawing(model, { field, terrain, map })
  await pause()
  // People can step aside as far as the walls and the posts.
  const isOpen = clearInTiles(city, (x, z) => [square.colliders, ...tiles.colliderLists(x, z)], 0.05)
  const carriage = new Carriage(terrain, { isOpen: (x, z, p) => isOpen(x, z, p.floor ?? p.y ?? 0) })
  carriage.horse = drawing.rig.horse
  const sign = createSign(field, signPlace(carriage, terrain))
  drawing.group.add(sign.mesh)

  const characters = new Map(people.characters.map((c) => [c.id, c]))
  const riders = new Riders({ carriage, characters, cast: people.cast, pool: people.pool, walk: terrain.walk })
  let hat = null
  const outfit = riders.driver && new Outfit([riders.driver])
  const reins = outfit && new Reins(drawing.rig, outfit.wearers[0])
  if (outfit) {
    riders.update(0)
    // A figure of the snow globe has its own hat.
    if (!riders.driver.character.isFelt) addFeltHat(outfit, outfit.wearers[0])
    addReinEnds(outfit, outfit.wearers[0])
    hat = outfit.mesh(clothMaterial(field))
    drawing.group.add(hat)
  }
  renderer.initTexture(map)
  await pause()
  await compile(renderer, drawing.group, camera, scene)
  scene.add(drawing.group)
  await warmUp([drawing.mesh, drawing.shade.mesh, sign.mesh, ...(hat ? [hat] : [])])
  sign.mesh.visible = true

  const vehicles = () => [...buses(), ...(traffic?.cars ?? [])]
  const everybody = () => [...people.others, ...people.guests.people]
  const ride = new Ride(carriage, walker, () => ({ people: everybody(), vehicles: vehicles() }))
  const line = new RideLine(ride)
  const isWayStill = () => CORNERS.some(([x, z]) => isStill(x, z))
  interactions.add(() => (riders.isBusy || isWayStill() ? [] : ride.offers).map((offer) => ({ ...offer, act: () => ride.getOn() && line.board() })))
  let isAsleep = false
  /** The driver has his place after the first step. */
  let isPlaced = false
  /** Seconds since the last hooves met the ground, for the sound. */
  let steps = []

  return {
    carriage, ride, riders, drawing,
    /** Vehicles for the cars and for the people who cross. */
    get bodies() {
      return isAsleep ? [] : carriage.bodies
    },
    /** Call before the walker moves, because the player sits in the carriage. */
    update(dt) {
      const { x, z } = walker
      if (isPlaced && isStill(carriage.place.x, carriage.place.z)) return
      isPlaced = true
      // The cars keep away from the horse as from another car.
      if (traffic) traffic.guests = this.bodies
      isAsleep = !ride.isOn && Math.hypot(x - carriage.place.x, z - carriage.place.z) > REACH
      if (isAsleep) {
        if (carriage.driven) {
          carriage.reset()
          carriage.driven = 0
          riders.clear()
        }
        people.riders = []
        return
      }
      const isUnseen = riders.isUnseen(walker, (...at) => people.drawing.sees(...at))
      const isNear = !walker.free && Math.hypot(x - carriage.place.x, z - carriage.place.z) < WAITS_FOR
      if (carriage.mode === 'waits' && carriage.wait <= 0 && !ride.isOn && !isNear && !isWayStill()) riders.board(isUnseen)
      const isPlayerThere = !walker.seat && walker.y - walker.floor < 5
      const mayLeave = ride.isOn || riders.passengers.length > 0
      const way = carriage.update(dt, { people: everybody(), player: isPlayerThere ? { x, z } : null, vehicles: vehicles(), claims: people.claims, mayLeave })
      carriage.horse.update(way, dt)
      // Without sound nobody reads them, so only the last ones stay.
      steps = [...steps.map((ago) => ago + dt), ...carriage.horse.feet.landed.map(() => 0)].slice(-4)
      // The wait begins again when a round ends.
      if (riders.passengers.length && carriage.isAtStand && carriage.wait > 1) riders.leave(isUnseen)
      ride.update(dt)
      riders.update(dt)
      people.riders = riders.people
    },
    draw() {
      line.update()
      const { x, z } = camera.position
      if (isAsleep) drawing.hide()
      else drawing.draw(carriage, camera, ride.isOn || riders.passengers.length > 0)
      sign.mesh.visible = Math.hypot(sign.collider.x - x, sign.collider.z - z) < 140
      if (!hat) return
      hat.visible = drawing.mesh.visible && Math.hypot(carriage.place.x - x, carriage.place.z - z) < HAT
      if (!hat.visible) return
      outfit.update(0)
      reins.follow()
    },
    /** The carriage in the form that the sounds need. Each step is given once. */
    heard() {
      if (isAsleep) return null
      const { x, z } = carriage.at.axle
      const { y } = carriage.pose
      const now = steps
      steps = []
      return { x, y: y + 0.6, z, v: carriage.v, floor: underfoot(city, x, z, y), steps: now }
    },
    collidersAround: (x, z) => {
      const near = !isAsleep && Math.hypot(carriage.place.x - x, carriage.place.z - z) < 9
      const { y } = carriage.pose
      return [...(near ? carriage.outlines.map((ring) => ({ ring, y0: y - 1, y1: y + 2.2 })) : []), sign.collider]
    },
  }
}
