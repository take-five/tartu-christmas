import * as THREE from 'three'
import { addBody } from './model/body.js'
import { addCabin, addFarCabin } from './model/cabin.js'
import { POOL, createGlassMaterial, createRoadLight, createSolidMaterial } from './model/material.js'
import { Shape } from './model/Shape.js'
import { News, createSheet, rowsOf } from './model/sheet.js'
import { axesOf } from './pose.js'
import { FRONT, REAR } from './size.js'
import { valueAt } from './Track.js'

/** Buses beyond the first distance are simple, and beyond the second the fog hides them. */
export const [DETAIL, SIGHT] = [55, 480]
const [NEAR_COUNT, FAR_COUNT] = [12, 60]
/** Light inside for others, and for a player on board, who wants to see the city through the windows. */
const [BRIGHT, CALM, FAR] = [1, 0.42, 0.62]
const RADIUS = 7

/** Builds one level of detail, [solid, glass] geometries. `pause` runs between the parts, because all of them take too long for one frame. */
export async function buildModel(near, pause = () => {}) {
  const [solid, glass] = [new Shape(), new Shape()]
  addBody(solid, glass, { near })
  await pause()
  if (near) addCabin(solid, glass)
  else addFarCabin(solid)
  await pause()
  return [solid, glass].map((shape) => shape.build())
}

function roadSheet() {
  const [long, wide] = [REAR + POOL.behind - FRONT + POOL.ahead, POOL.aside * 2]
  return new THREE.PlaneGeometry(wide, long, 6, 18).rotateX(-Math.PI / 2).translate(0, 0, (REAR + POOL.behind + FRONT - POOL.ahead) / 2)
}

/** Draws all buses in sight with a few draw calls. */
export class BusRenderer {
  /** `near` and `far` are models of `buildModel`. */
  constructor({ scene, field, patterns, near, far }) {
    this.rows = rowsOf(patterns)
    this.news = new News()
    const solid = createSolidMaterial(field, createSheet(this.rows), this.news.texture)
    const glass = createGlassMaterial(field)
    this.near = this.#level([[near[0], solid], [near[1], glass]], NEAR_COUNT)
    this.far = this.#level([[far[0], solid]], FAR_COUNT)
    this.road = this.#level([[roadSheet(), createRoadLight(field)]], NEAR_COUNT + FAR_COUNT)
    this.near.meshes[1].renderOrder = 4
    this.road.meshes[0].renderOrder = 1
    this.group = new THREE.Group()
    this.group.add(...[this.near, this.far, this.road].flatMap((level) => level.meshes))
    scene.add(this.group)
  }

  #level(parts, count) {
    const attribute = (size) => new THREE.InstancedBufferAttribute(new Float32Array(count * size), size).setUsage(THREE.DynamicDrawUsage)
    const data = { state: attribute(4), mood: attribute(4), deck: attribute(1), place: attribute(16) }
    const meshes = parts.map(([geometry, material]) => {
      for (const name of ['state', 'mood', 'deck']) geometry.setAttribute(name, data[name])
      const mesh = new THREE.InstancedMesh(geometry, material, count)
      mesh.instanceMatrix = data.place
      Object.assign(mesh, { count: 0, frustumCulled: false, matrixAutoUpdate: false })
      return mesh
    })
    return { data, meshes, count: 0, most: count }
  }

  /** Draws each mesh once with matrices of zero size. */
  async warmUp(nextFrame) {
    this.warm = true
    for (const mesh of this.group.children) {
      Object.assign(mesh, { count: 1, visible: true })
      await nextFrame()
      mesh.visible = false
    }
    this.warm = false
  }

  /** `mine` is the bus of the player. */
  update(buses, camera, mine, t) {
    if (this.warm) return
    frustum.setFromProjectionMatrix(view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
    const levels = [this.near, this.far, this.road]
    for (const level of levels) level.count = 0
    for (const bus of buses) {
      if (!bus.pose) continue
      const axes = axesOf(bus.place, bus.pose)
      const away = Math.hypot(bus.place.x - camera.position.x, bus.place.z - camera.position.z)
      ball.center.set(axes.origin[0], axes.origin[1] + 1.5, axes.origin[2])
      ball.radius = RADIUS + POOL.ahead
      if (!frustum.intersectsSphere(ball)) continue
      const detailed = away < DETAIL
      this.#put(this.road, bus, axes, 1, mine, t)
      ball.radius = RADIUS
      if (frustum.intersectsSphere(ball)) this.#put(detailed ? this.near : this.far, bus, axes, bus === mine ? CALM : detailed ? BRIGHT : FAR, mine, t)
    }
    for (const { data, meshes, count } of levels) {
      for (const mesh of meshes) Object.assign(mesh, { count, visible: count > 0 })
      for (const attribute of Object.values(data)) {
        attribute.clearUpdateRanges()
        attribute.addUpdateRange(0, count * attribute.itemSize)
        attribute.needsUpdate = count > 0
      }
    }
  }

  #put(level, bus, { right, up, forward, origin }, light, mine, t) {
    if (level.count === level.most) return
    const i = level.count++
    const { state, mood, deck, place } = level.data
    place.array.set([...right, 0, ...up, 0, -forward[0], -forward[1], -forward[2], 0, ...origin, 1], i * 16)
    state.setXYZW(i, bus.doors, (bus.driven / 0.48) % (Math.PI * 2), bus.steer ?? 0, this.rows.get(`${bus.trip.line}|${bus.trip.sign}`))
    // The warning lights blink while the bus leaves or comes to a stop.
    const blinks = !bus.standing && bus.s - (bus.leftAt ?? -1e9) < 14 && (t * 1.4) % 1 < 0.5
    mood.setXYZW(i, bus.standing || bus.slows ? 1 : 0, light, bus === mine ? 1 : 0, blinks ? 1 : 0)
    deck.setX(i, valueAt(bus.track.deck, bus.s) > 0.5 ? 1 : 0)
  }
}

const frustum = new THREE.Frustum()
const view = new THREE.Matrix4()
const ball = new THREE.Sphere()
