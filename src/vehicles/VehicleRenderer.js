import * as THREE from 'three'
import { Shape } from '../bus/model/Shape.js'
import { rgb } from '../geo/MeshBuilder.js'
import { addCar } from './model/body.js'
import { addLorry } from './model/lorry.js'
import { POOL, createGlassMaterial, createRoadLight, createSolidMaterial } from './model/material.js'
import { createGlyphs } from './model/plates.js'
import { TYPES } from './types.js'

/** Each level is drawn up to this distance, and the fog hides everything behind the last one. */
const REACH = { near: 24, mid: 85, far: 480 }
/** Standing cars without lamps are lost in the fog earlier. */
export const PARKED_REACH = 330
const SHEET_REACH = 170
/** The most vehicles of one type at each level, and of all types for the light on the road. */
const MOST = { near: 14, mid: 60, far: 260 }
const SHEETS = 220
const LEVELS = Object.keys(REACH)

/** One level of one type: [solid, glass] geometries. */
export function buildModel(name, level) {
  const [solid, glass] = [new Shape(), new Shape()]
  const type = TYPES[name]
  ;(type.lorry ? addLorry : addCar)(solid, glass, type, level)
  return [solid, glass].map((shape) => shape.build())
}

const attribute = (count, size) => new THREE.InstancedBufferAttribute(new Float32Array(count * size), size).setUsage(THREE.DynamicDrawUsage)

class Batch {
  constructor(parts, most, extra) {
    this.most = most
    this.count = 0
    this.data = { place: attribute(most, 16), state: attribute(most, 4), mood: attribute(most, 4), ...extra }
    this.meshes = parts.filter(([geometry]) => geometry.index.count).map(([geometry, material]) => {
      for (const [name, data] of Object.entries(this.data)) if (name !== 'place') geometry.setAttribute(name, data)
      const mesh = new THREE.InstancedMesh(geometry, material, most)
      mesh.instanceMatrix = this.data.place
      return Object.assign(mesh, { count: 0, visible: false, frustumCulled: false, matrixAutoUpdate: false })
    })
  }

  finish() {
    for (const mesh of this.meshes) Object.assign(mesh, { count: this.count, visible: this.count > 0 })
    for (const data of Object.values(this.data)) {
      data.clearUpdateRanges()
      data.addUpdateRange(0, this.count * data.itemSize)
      data.needsUpdate = this.count > 0
    }
  }
}

/**
 * Draws all vehicles in sight. A vehicle is { type, look, matrix, x, y, z, lamps, driven, steer, brakes, blink, onDeck }:
 * `look` comes from createLook(), and `matrix` has the 16 numbers of its place in the world.
 */
export class VehicleRenderer {
  group = new THREE.Group()
  batches = {}

  /** Builds the models in steps. `pause` runs between them, because all of them take too long for one frame. */
  static async create({ scene, field, pause = () => {} }) {
    const drawing = new VehicleRenderer()
    const [solid, glass] = [createSolidMaterial(field, createGlyphs()), createGlassMaterial(field)]
    for (const name of Object.keys(TYPES)) {
      drawing.batches[name] = {}
      for (const level of LEVELS) {
        const [body, panes] = buildModel(name, level)
        const batch = new Batch([[body, solid], [panes, glass]], MOST[level], { paint: attribute(MOST[level], 3) })
        if (batch.meshes[1]) batch.meshes[1].renderOrder = 4
        drawing.batches[name][level] = batch
        await pause()
      }
    }
    const sheet = new THREE.PlaneGeometry(2, 1, 4, 10).rotateX(-Math.PI / 2).translate(0, 0, 0.5)
    drawing.sheets = new Batch([[sheet, createRoadLight(field)]], SHEETS, { body: attribute(SHEETS, 4) })
    drawing.sheets.meshes[0].renderOrder = 1
    drawing.all = [...Object.values(drawing.batches).flatMap((levels) => Object.values(levels)), drawing.sheets]
    drawing.group.add(...drawing.all.flatMap((batch) => batch.meshes))
    scene.add(drawing.group)
    return drawing
  }

  /** Draws each mesh once with matrices of zero size, because the driver finishes a shader at its first draw. */
  async warmUp(nextFrame) {
    this.warm = true
    for (const mesh of this.all.flatMap((batch) => batch.meshes)) {
      Object.assign(mesh, { count: 1, visible: true })
      await nextFrame()
      mesh.visible = false
    }
    this.warm = false
  }

  begin(camera, t) {
    this.camera = camera
    this.blinks = (t * 1.4) % 1 < 0.5
    frustum.setFromProjectionMatrix(view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
    for (const batch of this.all) batch.count = 0
  }

  add(vehicle) {
    const { x, y, z, type, look } = vehicle
    const { position } = this.camera
    const away = Math.hypot(x - position.x, y - position.y, z - position.z)
    if (away > (vehicle.lamps ? REACH.far : PARKED_REACH)) return
    ball.center.set(x, y + 1, z)
    const size = TYPES[type]
    const radius = size.length * 0.6
    if (away < SHEET_REACH) {
      ball.radius = radius + (vehicle.lamps ? POOL.ahead : 0.5)
      if (!frustum.intersectsSphere(ball)) return
      const i = this.#put(this.sheets, vehicle)
      if (i >= 0) this.sheets.data.body.setXYZW(i, size.width / 2, size.nose, size.tail, vehicle.onDeck ? 1 : 0)
    }
    ball.radius = radius
    if (!frustum.intersectsSphere(ball)) return
    const batch = this.batches[type][away < REACH.near ? 'near' : away < REACH.mid ? 'mid' : 'far']
    const i = this.#put(batch, vehicle)
    if (i >= 0) batch.data.paint.setXYZ(i, ...rgb(look.paint))
  }

  #put(batch, { matrix, look, lamps = 0, driven = 0, steer = 0, brakes = 0, blink = 0, type }) {
    if (batch.count === batch.most) return -1
    const i = batch.count++
    const { place, state, mood } = batch.data
    place.array.set(matrix, i * 16)
    state.setXYZW(i, (driven / TYPES[type].wheel) % (Math.PI * 2), steer, brakes, this.blinks ? blink : 0)
    mood.setXYZW(i, lamps, look.snow, look.digits, look.letters)
    return i
  }

  finish() {
    if (this.warm) return
    for (const batch of this.all) batch.finish()
  }
}

const frustum = new THREE.Frustum()
const view = new THREE.Matrix4()
const ball = new THREE.Sphere()
