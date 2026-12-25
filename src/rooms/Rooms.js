import * as THREE from 'three'
import { MeshBuilder } from '../geo/MeshBuilder.js'
import { compile, warmUp } from '../render/loading.js'
import { Door } from './Door.js'
import { GLASS } from './front.js'
import { furnitureColliders } from './furniture.js'
import { movePeople, peopleColliders, peopleOf } from './guests.js'
import { leavesOf } from './leaf.js'
import { ROOMS } from './list.js'
import { roomField, roomMaterial } from './material.js'
import { Visits } from './Visits.js'
import { wordSheet } from './words.js'
import { drawLeaf, drawPanes, drawShell } from './shell.js'

/** The page prepares a room at this distance in metres, draws it at the next one, and keeps it up to the last one. */
const [PREPARE, SHOW, KEEP] = [90, 32, 36]
/** Steps between two looks for a room near the player. */
const PAUSE = 20
/** Things on this layer stay in the picture while the player sees nothing of the street. */
const INDOORS = 1

/** The meshes of one room and its doors. */
class RoomModel {
  group = new THREE.Group()
  isReady = false

  constructor(room, floor, field, pane, words) {
    Object.assign(this, { room, floor, doors: room.doors.map((opening) => new Door(opening)), furniture: [...furnitureColliders(room), ...peopleColliders(room)] })
    this.field = roomField(field, room, floor)
    const material = roomMaterial(this.field, words)
    const mesh = (builder, of, options) => {
      const made = builder.mesh(of, options)
      made.layers.enable(INDOORS)
      // The room hides most of the city, so it is drawn first.
      if (of === material) made.renderOrder = -1
      return made
    }
    const add = (parent, solid, glass) => {
      if (solid.index.length) parent.add(mesh(solid, material, { cast: false }))
      if (glass.index.length) parent.add(Object.assign(mesh(glass, pane, { cast: false, receive: false }), { renderOrder: 2 }))
    }
    const build = (draw) => {
      const [solid, glass] = [new MeshBuilder({ surfaces: true }), new MeshBuilder()]
      draw(solid, glass)
      return [solid, glass]
    }
    add(this.group, ...build((solid, glass) => {
      drawShell(solid, room, floor)
      drawPanes(solid, glass, room, floor)
    }))
    this.leaves = this.doors.flatMap((door) => leavesOf(door.opening).map(([s0, s1], k) => {
      const leaf = new THREE.Group()
      add(leaf, ...build((solid, glass) => drawLeaf(solid, glass, door.opening, k)))
      this.group.add(leaf)
      return { leaf, door, hinge: door.opening.double && k ? s1 : s0, side: k ? 1 : -1 }
    }))
    this.views = room.openings.map(({ sides, y, h }) => new THREE.Box3().setFromPoints(sides.flatMap((s) => [s.out, s.in.at]).flatMap(([x, z]) => [new THREE.Vector3(x, floor + y, z), new THREE.Vector3(x, floor + y + h, z)])))
    this.hang()
  }

  get meshes() {
    const found = []
    this.group.traverse((o) => { if (o.isMesh) found.push(o) })
    return found
  }

  /** Puts the leaves where their doors are. */
  hang() {
    for (const { leaf, door, hinge, side } of this.leaves) {
      const { frame: { at, right }, u, w } = door.opening
      const [x, z] = at(u - w / 2 + hinge + side * door.shift, GLASS)
      leaf.position.set(x, this.floor, z)
      leaf.rotation.y = Math.atan2(-right[1], right[0]) - side * door.angle
    }
  }

  get colliders() {
    return [...this.furniture, ...(this.visits?.colliders ?? []), ...this.doors.flatMap((door) => door.colliders(GLASS))]
  }
}

/**
 * The rooms that the player can enter. Far from them this costs one comparison in each picture. Near one, the page draws the room
 * in place of the closed front that the tile has, and opens its doors for the player.
 */
export class Rooms {
  models = new Map()
  shown = null
  /** The room around the player, as a model, or null. */
  inside = null
  pause = 0

  constructor({ scene, camera, renderer, field, tiles, city, pane, shadow }) {
    Object.assign(this, { scene, camera, renderer, field, tiles, city, pane, shadow })
    this.frustum = new THREE.Frustum()
    this.view = new THREE.Matrix4()
  }

  /** Obstacles in the room beside the player. */
  get colliders() {
    return this.shown?.colliders ?? []
  }

  /** What Mixer.js needs to know about the room around the player. */
  heard() {
    return this.inside && { doors: Math.max(...this.inside.doors.map((d) => d.open)) }
  }

  /** Call once in each step, before the player moves and before `crowd` moves. That is the result of loadPeople(), or null until they are loaded. */
  update(dt, player, crowd = null) {
    if (this.pause-- <= 0) {
      this.pause = PAUSE
      this.#choose(player)
    }
    if (!this.shown) {
      if (crowd) crowd.indoors = []
      return void (this.inside = null)
    }
    const { room, doors, floor, visits } = this.shown
    if (crowd) {
      this.shown.people ??= peopleOf(room, floor, crowd.cast)
      visits?.update(dt, player, crowd.pool, this.shown.people)
      crowd.indoors = [...this.shown.people, ...(visits?.people ?? [])]
    }
    movePeople(this.shown.people ?? [], dt)
    const onFoot = !player.seat && !player.free && Math.abs(player.floor - floor) < 3
    for (const door of doors) door.update(dt, onFoot ? player : null, visits?.people)
    this.shown.hang()
    this.inside = onFoot && room.holds(player.x, player.floor, player.z, this.city.terrain.ground) ? this.shown : null
  }

  #choose({ x, z }) {
    if (!ROOMS.length) return
    const far = (room) => Math.hypot(...room.doors[0].middle.map((v, k) => v - [x, z][k]))
    const room = ROOMS.reduce((best, r) => (far(r) < far(best) ? r : best))
    const distance = far(room)
    if (distance < PREPARE && !this.models.has(room)) this.#prepare(room)
    const model = this.models.get(room)
    const wanted = model?.isReady && distance < (this.shown === model ? KEEP : SHOW) ? model : null
    if (this.shown !== wanted) {
      if (this.shown) {
        this.shown.visits?.close()
        this.#exchange(this.shown, false)
      }
      this.shown = wanted
    }
    if (wanted) this.#exchange(wanted, true)
  }

  async #prepare(room) {
    // The ground of the town is exact only when its file is there.
    if (!this.#fronts(room).length) return
    const { ground, walk } = this.city.terrain
    const model = new RoomModel(room, room.floorAt(ground), this.field, this.pane, wordSheet())
    if (room.visits) model.visits = new Visits({ room, floor: model.floor, colliders: model.furniture, walk })
    this.models.set(room, model)
    this.renderer.initTexture(wordSheet())
    await compile(this.renderer, model.group, this.camera, this.scene)
    const { meshes, group } = model
    for (const mesh of meshes) Object.assign(mesh, { visible: false, frustumCulled: false })
    this.scene.add(group)
    await warmUp(meshes)
    for (const mesh of meshes) Object.assign(mesh, { visible: true, frustumCulled: true })
    group.visible = false
    model.isReady = true
  }

  #fronts(room) {
    return this.tiles.roomFronts().filter((f) => f.room === room.name)
  }

  /** Shows the room or the closed front. A tile that came back has its front closed. */
  #exchange(model, isOpen) {
    model.group.visible = isOpen
    for (const front of this.#fronts(model.room)) if (Boolean(front.detailed) !== isOpen) {
      front.detailed = isOpen
      this.tiles.figuresChanged(front)
    }
  }

  /** Leaves the city out of a picture that shows no window and no door. Call it when the camera has its place. */
  draw() {
    const { camera, frustum, inside } = this
    let isClosed = false
    // The map of the shadows is drawn with the layers of the camera, and it needs the city.
    if (inside && !this.shadow.light.shadow.needsUpdate) {
      frustum.setFromProjectionMatrix(this.view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse), camera.coordinateSystem, camera.reversedDepth)
      isClosed = !inside.views.some((box) => frustum.intersectsBox(box))
    }
    camera.layers.set(isClosed ? INDOORS : 0)
  }
}
