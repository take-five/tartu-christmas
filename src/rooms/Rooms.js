import * as THREE from 'three'
import { MeshBuilder } from '../geo/MeshBuilder.js'
import { compile, warmUp } from '../render/loading.js'
import { lightCorners, lightOf } from './baked.js'
import { Door } from './Door.js'
import { GLASS } from './front.js'
import { furnitureColliders } from './furniture.js'
import { movePeople, peopleColliders, peopleOf } from './guests.js'
import { leavesOf } from './leaf.js'
import { hallPlaces } from '../windowGuests/places.js'
import { ROOMS } from './list.js'
import { roomField, roomMaterial } from './material.js'
import { kindsOf, meshesOf } from './models.js'
import { hallParts } from './mall/hall.js'
import { hallField } from './mall/light.js'
import { sightOf, storeysSeen } from './mall/sight.js'
import { carried, hallColliders, storeyAt } from './mall/storeys.js'
import { hallMaterial } from './mall/surfaces.js'
import { drawLeaf, drawPanes, drawShell, reveal } from './shell.js'
import { Visits } from './Visits.js'

/** The page prepares a room at this distance in metres, draws it at the next one, and keeps it up to the last one. */
const [PREPARE, SHOW, KEEP] = [90, 32, 36]
/** A room this far away leaves the memory. A room that the player has left also does so as soon as the page draws another one. */
const FORGET = 120
/** Steps between two looks for a room near the player. */
const PAUSE = 20
/** Things on this layer stay in the picture while the player sees nothing of the street. */
const INDOORS = 1
/** Eyes this many metres above a floor see no opening of its storey to the street. */
const [BELOW, UPSTAIRS] = [0.5, 4.3]
/** The feet of a person who sits can be this far below the floor, in metres. */
const ON_CHAIR = 0.5

/** The meshes of one room and its doors. */
class RoomModel {
  group = new THREE.Group()
  isReady = false
  /** The parts of a hall as { group, from, to }, see hallParts(). */
  floors = []
  /** The numbers of the storeys in the last picture, or null for all. */
  seen = null

  /** `hall` has the parts of a hall, which take longer to make. `light` is that of baked.js or null. */
  constructor(room, floor, field, { pane, window: goodsMaterial }, hall, light) {
    Object.assign(this, { room, floor, doors: room.doors.map((opening) => new Door(opening)), furniture: [...furnitureColliders(room, floor), ...peopleColliders(room, floor), ...(room.hall ? hallColliders(room, floor) : [])] })
    this.field = field
    const material = (room.hall ? hallMaterial : roomMaterial)(this.field)
    const indoors = (made) => {
      made.layers.enable(INDOORS)
      // The room hides most of the city, so it is drawn first.
      if (made.material === material) made.renderOrder = -1
      return made
    }
    const mesh = (builder, of, options) => indoors(builder.mesh(of, options))
    const add = (parent, solid, glass) => {
      if (solid.index.length) parent.add(mesh(solid, material, { cast: false }))
      if (glass.index.length) parent.add(Object.assign(mesh(glass, pane, { cast: false, receive: false }), { renderOrder: 2 }))
    }
    const build = (draw) => {
      const [solid, glass] = [new MeshBuilder({ surfaces: true }), new MeshBuilder()]
      draw(solid, glass)
      return [solid, glass]
    }
    for (const { from, to, solid, glass, goods } of hall ?? []) {
      const openings = room.openings.filter(({ y }) => from === to && storeyAt(room.hall, y) === from)
      for (const opening of openings) reveal(solid, room, opening, floor)
      drawPanes(solid, glass, room, floor, openings)
      const group = new THREE.Group()
      if (goods.index.length) group.add(mesh(goods, goodsMaterial, { cast: false, receive: false }))
      add(group, solid, glass)
      this.group.add(group)
      this.floors.push({ group, from, to })
    }
    if (hall) this.storeysSeen = storeysSeen(room, floor)
    else add(this.group, ...build((solid, glass) => {
      solid.models = light?.models
      drawShell(solid, room, floor)
      drawPanes(solid, glass, room, floor)
      if (light) this.kinds = kindsOf(solid)
    }))
    if (light) {
      field.uniforms.roomPieces.value = lightCorners(this.group.children[0].geometry, this.kinds, light)
      for (const piece of meshesOf(this.kinds, material)) this.group.add(indoors(piece))
    }
    this.leaves = this.doors.flatMap((door) => leavesOf(door.opening).map(([s0, s1], k) => {
      const leaf = new THREE.Group()
      add(leaf, ...build((solid, glass) => drawLeaf(solid, glass, door.opening, k)))
      const storey = room.hall && storeyAt(room.hall, door.opening.y)
      const place = this.floors.find(({ from, to }) => from === storey && to === storey)?.group ?? this.group
      place.add(leaf)
      return { leaf, door, hinge: door.opening.double && k ? s1 : s0, side: k ? 1 : -1 }
    }))
    this.views = room.openings.map((opening) => [opening, room.hall ? sightOf(room, opening) : () => true]).map(([{ sides, y, h }, isSeen]) => ({
      isSeen,
      base: floor + room.baseOf({ y }),
      storey: room.hall ? storeyAt(room.hall, y) : 0,
      box: new THREE.Box3().setFromPoints(sides.flatMap((s) => [s.out, s.in.at]).flatMap(([x, z]) => [new THREE.Vector3(x, floor + y, z), new THREE.Vector3(x, floor + y + h, z)])),
    }))
    this.hang()
  }

  get meshes() {
    const found = []
    this.group.traverse((o) => { if (o.isMesh) found.push(o) })
    return found
  }

  /** Frees the memory of the graphics card. `city` has the materials and `field` the light that other things on the page also use. */
  dispose(city, field) {
    const shared = Object.values(city)
    for (const mesh of this.meshes) {
      const { geometry, material } = mesh
      geometry.dispose()
      if (!shared.includes(material)) material.dispose()
      if (mesh.isInstancedMesh) mesh.dispose()
    }
    for (const [name, { value }] of Object.entries(this.field.uniforms)) if (value?.isTexture && value !== field.uniforms[name]?.value) value.dispose()
  }

  /** Puts the leaves where their doors are. */
  hang() {
    for (const { leaf, door, hinge, side } of this.leaves) {
      const { frame: { at, right }, u, w } = door.opening
      const [x, z] = at(u - w / 2 + hinge + side * door.shift, GLASS)
      leaf.position.set(x, this.floor + door.opening.y, z)
      leaf.rotation.y = Math.atan2(-right[1], right[0]) - side * door.angle
    }
  }

  get colliders() {
    const walking = (this.people ?? []).filter((p) => p.way).map(({ x, y, z }) => ({ x, z, r: 0.3, y0: y - 1, y1: y + 2 }))
    return [...this.furniture, ...walking, ...(this.visits?.colliders ?? []), ...this.doors.flatMap((door) => door.colliders(GLASS))]
  }

  /** The openings to the street on the storey of somebody whose feet or eyes are at the height `y`. */
  viewsFrom(y) {
    return this.views.filter(({ base }) => y > base - BELOW && y < base + UPSTAIRS)
  }

  /** Leaves out the storeys of a hall that nobody sees. The arguments are those of storeysSeen(). */
  showStoreys(place, isInPicture) {
    this.seen = this.storeysSeen(place, isInPicture)
    for (const { group, from, to } of this.floors) group.visible = [...this.seen].some((k) => k >= from && k <= to)
  }

  /** False for somebody whose feet are at the height `y` on a storey that is not in the picture. */
  hasInPicture(y) {
    return !this.seen || this.seen.has(storeyAt(this.room.hall, y - this.floor + ON_CHAIR))
  }

  /** The steps of the escalators move. The shader repeats itself after 800 seconds. */
  move(dt) {
    const time = this.field.uniforms.hallHeights?.value
    if (time) time.w = (time.w + dt) % 800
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
  /** A room near the player that is closed, because nothing moves at its place. */
  closed = null
  pause = 0

  constructor({ scene, camera, renderer, field, tiles, city, materials, shadow, isStill = () => false }) {
    Object.assign(this, { scene, camera, renderer, field, tiles, city, materials, shadow, isStill })
    this.frustum = new THREE.Frustum()
    this.view = new THREE.Matrix4()
  }

  /** Obstacles in the room beside the player. */
  get colliders() {
    return (this.shown ?? this.closed)?.colliders ?? []
  }

  /** The cafes that the player can see from inside a hall, or null for a player on the street. */
  get places() {
    return this.inside && this.inside.places.filter(({ floor }) => this.inside.hasInPicture(floor))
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
    if (crowd) for (const model of this.models.values()) this.#invite(model, crowd)
    if (!this.shown) {
      if (crowd) crowd.indoors = []
      return void (this.inside = null)
    }
    const { shown } = this
    const { room, doors, floor, visits } = shown
    if (crowd) {
      visits?.update(dt, player, crowd, shown.people)
      const people = [...this.shown.people, ...(visits?.people ?? [])]
      crowd.indoors = people.filter(({ y }) => shown.hasInPicture(y))
    }
    movePeople(this.shown.people ?? [], dt, room.frame, player)
    this.shown.move(dt)
    const onFoot = !player.seat && !player.free && player.floor > floor + room.lowest - 3 && player.floor < floor + (room.hall?.top ?? 3)
    for (const door of doors) door.update(dt, onFoot ? player : null, visits?.people)
    this.shown.hang()
    this.inside = onFoot && room.holds(player.x, player.floor, player.z, this.city.terrain.ground) ? this.shown : null
    if (this.inside && room.hall) this.#ride(dt, player)
  }

  /** The files of the guests arrive before the player does. */
  #invite(model, { cast, wardrobe }) {
    if (!model?.isReady || model.people) return
    model.people = peopleOf(model.room, model.floor, cast, wardrobe)
    model.leave = () => {
      for (const { outdoors, character } of model.people) if (outdoors) wardrobe.giveBack(character)
      model.visits?.leave()
    }
  }

  /** The steps of an escalator carry the player along. */
  #ride(dt, player) {
    const { room, floor } = this.inside
    const place = room.frame.local(player.x, player.z)
    const way = carried(room, place, player.floor - floor, dt)
    if (way) [player.x, player.z] = room.frame.at(place[0] + way[0], place[1] + way[1])
  }

  #choose({ x, z }) {
    if (!ROOMS.length) return
    const far = (room) => room.distanceTo(x, z)
    const room = ROOMS.reduce((best, r) => (far(r) < far(best) ? r : best))
    const distance = far(room)
    if (distance < PREPARE && !this.models.has(room)) this.#prepare(room)
    const model = this.models.get(room)
    const near = model?.isReady && distance < (this.shown === model ? KEEP : SHOW) ? model : null
    // A player in the room stays in it.
    const isClosed = !this.inside && this.isStill(...room.frame.origin)
    const wanted = isClosed ? null : near
    this.closed = isClosed ? near : null
    if (this.shown !== wanted) {
      if (this.shown) {
        this.shown.visits?.close()
        this.#exchange(this.shown, false)
      }
      this.shown = wanted
    }
    if (wanted) this.#exchange(wanted, true)
    for (const [other, made] of this.models) if (made?.isReady && (far(other) > FORGET || (wanted && other !== room))) this.#forget(other)
  }

  #forget(room) {
    const model = this.models.get(room)
    this.scene.remove(model.group)
    model.leave?.()
    model.dispose(this.materials, this.field)
    this.models.delete(room)
  }

  /** Makes one room behind the cover of the page, because all rooms without a hall share their shaders. */
  async prepare() {
    const room = ROOMS.find((one) => !one.hall && this.#fronts(one).length)
    if (room && !this.models.has(room)) await this.#prepare(room)
  }

  async #prepare(room) {
    // The ground of the town is exact only when its file is there.
    if (!this.#fronts(room).length) return
    this.models.set(room, null)
    const { ground, walk } = this.city.terrain
    const floor = room.floorAt(ground)
    const hall = room.hall && await hallParts(room, floor)
    const light = await lightOf(room)
    const field = await (room.hall ? hallField : roomField)(this.field, room, floor, light)
    const model = new RoomModel(room, floor, field, this.materials, hall, light)
    // The cafes behind the shop fronts, see windowGuests.
    model.places = (hall ?? []).flatMap(({ from, to, goods }) => (from === to && goods.index.length ? hallPlaces(goods, { room, k: from, floor, buildings: this.city.buildingLookup }) : []))
    if (room.visits) model.visits = new Visits({ room, floor, colliders: model.furniture, walk })
    this.models.set(room, model)
    await compile(this.renderer, model.group, this.camera, this.scene)
    const { meshes, group } = model
    for (const mesh of meshes) Object.assign(mesh, { visible: false, frustumCulled: false })
    this.scene.add(group)
    const counts = meshes.map(({ count }) => count)
    await warmUp(meshes)
    meshes.forEach((mesh, i) => Object.assign(mesh, { visible: true, frustumCulled: true }, mesh.isInstancedMesh && { count: counts[i] }))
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

  /** Leaves out what a picture does not show: the city without a window or a door in it, and storeys of a hall. Call it when the camera has its place. */
  draw() {
    const { camera, frustum, inside, shown } = this
    let isClosed = false
    if (shown && (inside || shown.room.hall)) {
      frustum.setFromProjectionMatrix(this.view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse), camera.coordinateSystem, camera.reversedDepth)
      const isInPicture = (box) => frustum.intersectsBox(box)
      const views = shown.viewsFrom(camera.position.y).filter(({ box }) => isInPicture(box))
      if (shown.room.hall) shown.showStoreys(inside ? { eye: camera.position } : { from: views.map(({ storey }) => storey) }, isInPicture)
      // The floors of a hall hide the openings of the other storeys, and its walls hide those around a corner.
      // The map of the shadows is drawn with the layers of the camera, and it needs the city.
      isClosed = Boolean(inside) && !this.shadow.light.shadow.needsUpdate && !views.some(({ isSeen }) => isSeen(camera.position.x, camera.position.z))
    }
    camera.layers.set(isClosed ? INDOORS : 0)
  }
}
