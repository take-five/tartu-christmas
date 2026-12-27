import * as THREE from 'three'
import { MOST_OPEN, openWindowMaterials } from '../city/facade/glass.js'
import { unpacked } from '../people/characters.js'
import { compile, warmUp } from '../render/loading.js'
import { movePeople, peopleOf } from '../rooms/guests.js'
import { readModels } from '../rooms/models.js'
import { standIn } from '../rooms/Room.js'
import { nearestPlaces } from './choose.js'
import { Furniture } from './furniture.js'
import { layoutOf } from './layout.js'

/** Steps between two looks for places near the player. */
const PAUSE = 15
/** The usual window disappears or comes back in this many seconds. */
const FADE = 0.8
/** The size of each attribute of the glass of a place. */
const SIZES = { position: 3, normal: 3, uv: 2, win: 4, box: 4, inner: 2 }

const keyOf = ({ origin }) => origin.map((c) => c.toFixed(2)).join()

/** The glass as a mesh. Without a place it is a triangle of no size, to prepare the shaders. */
function geometryOf(glass) {
  const geometry = new THREE.BufferGeometry()
  for (const [name, size] of Object.entries(SIZES)) geometry.setAttribute(name, new THREE.BufferAttribute(glass?.[name] ?? new Float32Array(3 * size), size))
  return geometry
}

/** Inside a hall the page draws only this layer, see rooms/Rooms.js. */
const INDOORS = 1
const withLayer = (mesh) => {
  mesh.layers.enable(INDOORS)
  return mesh
}

/** A place in the form that peopleOf() wants for a room. */
function roomOf({ origin, right, into, isBright }, guests) {
  const frame = { right, into, at: (u, v) => origin.map((c, i) => c + right[i] * u + into[i] * v) }
  return { frame, guests, isBright, staff: [], walkers: [], stand: (at, turn, y) => standIn(frame, at, turn, y), levelOf: () => 0 }
}

/**
 * Real tables and guests behind the windows of the nearest cafes, pubs and restaurants. The other ones show the pictures of
 * shopView.js. A place gets its guests first, and then the picture disappears slowly in front of them.
 */
export class WindowGuests {
  /** The places with guests by their key. `isOpen` is false until all guests have their files, `cover` is what is left of the picture, and `leaves` tells that it comes back. */
  shown = new Map()
  pause = 0

  constructor({ scene, camera, renderer, field, tiles, rooms, materials, most, isStill = () => false }) {
    Object.assign(this, { scene, camera, renderer, field, tiles, rooms, materials, isStill, most: Math.min(most, MOST_OPEN) })
    this.slots = Array(MOST_OPEN).fill(null)
  }

  /** Call once in each step, after Rooms.update(). `crowd` is the result of loadPeople(), or null until they are loaded. */
  update(dt, player, crowd) {
    if (!crowd) return
    if (this.pause-- <= 0) {
      this.pause = PAUSE
      this.#choose(player, crowd)
    }
    for (const model of this.shown.values()) {
      if (model.isOpen) this.#fade(model, dt, crowd)
      else if (this.furniture && !model.leaves && model.people.every(({ character }) => crowd.drawing.ready.has(character.levels))) this.#open(model)
      if (!model.isOpen) continue
      movePeople(model.people, dt, model.room.frame, player)
      crowd.indoors = [...crowd.indoors, ...model.people]
    }
  }

  /** Loads the furniture and the shaders before the first cafe is near. */
  prepare() {
    return this.loading ??= this.#load()
  }

  #choose(player, crowd) {
    // Nobody sees the guests from a bus, and it passes many places.
    const places = player.seat ? [] : (this.rooms.places ?? this.tiles.guestPlaces()).filter(({ origin: [x, z] }) => !this.isStill(x, z))
    const wanted = new Map(nearestPlaces(places, player, this.most, (place) => this.shown.has(keyOf(place))).map((place) => [keyOf(place), place]))
    if (wanted.size) this.prepare()
    for (const [key, model] of this.shown) {
      model.leaves = !wanted.has(key)
      if (model.leaves && !model.isOpen) this.#remove(key, model, crowd)
    }
    // One new place at a time, so that its guests differ from those of the last one.
    const [next] = [...wanted].filter(([key]) => !this.shown.has(key))
    if (next && this.slots.includes(null)) this.#invite(...next, crowd)
  }

  /** The files of the guests arrive while the window still shows its picture. */
  #invite(key, place, { cast, wardrobe }) {
    const layout = layoutOf(place)
    const room = roomOf(place, layout.guests)
    cast.people.push(...[...this.shown.values()].filter(({ isOpen }) => !isOpen).flatMap(({ people }) => people))
    const model = { place, layout, room, floor: place.floor, stand: room.stand, tint: Math.floor(place.seed * 97), people: peopleOf(room, place.floor, cast, wardrobe), cover: 1, isOpen: false, slot: this.slots.indexOf(null) }
    this.slots[model.slot] = model
    this.shown.set(key, model)
  }

  #open(model) {
    const { place, slot } = model
    const { room, glass, covers } = this.layers
    const geometry = geometryOf(place.glass)
    const layer = (material, order) => withLayer(Object.assign(new THREE.Mesh(geometry, material), { renderOrder: order }))
    covers[slot].opacity = model.cover = 1
    model.meshes = [layer(room, 0), layer(glass, 2), layer(covers[slot], 3)]
    this.scene.add(...model.meshes)
    model.isOpen = true
    geometry.computeBoundingBox()
    const { min, max } = geometry.boundingBox
    const { places, sizes } = this.materials.window.userData.rows
    const middle = model.room.frame.at(place.length / 2, 0)
    places.value[slot].set(...middle, ...place.right)
    sizes.value[slot].set(place.length / 2 + 0.01, min.y - 0.02, max.y + 0.02, Math.floor(place.glass.win[2] % 32))
    this.#furnish()
  }

  #fade(model, dt, crowd) {
    const [, , cover] = model.meshes
    const { geometry, material } = cover
    if (!geometry.boundingSphere) geometry.computeBoundingSphere()
    const isSeen = crowd.drawing.frustum.intersectsSphere(geometry.boundingSphere)
    const step = isSeen ? dt / FADE : 1
    model.cover = Math.min(1, Math.max(0, model.cover + (model.leaves ? step : -step)))
    material.opacity = model.cover
    cover.visible = model.cover > 0
    for (const { material } of model.meshes) Object.assign(material, { envMap: this.materials.window.envMap, envMapIntensity: this.materials.window.envMapIntensity })
    if (model.leaves && model.cover === 1) this.#remove(keyOf(model.place), model, crowd)
  }

  #remove(key, model, { wardrobe }) {
    for (const { outdoors, character } of model.people) if (outdoors) wardrobe.giveBack(character)
    this.shown.delete(key)
    this.slots[model.slot] = null
    if (!model.isOpen) return
    this.materials.window.userData.rows.sizes.value[model.slot].set(0, 0, 0, 0)
    this.scene.remove(...model.meshes)
    model.meshes[0].geometry.dispose()
    model.isOpen = false
    this.#furnish()
  }

  #furnish() {
    this.furniture.place([...this.shown.values()].filter(({ isOpen }) => isOpen))
  }

  /** Reads the furniture and prepares the shaders. Without the file all windows keep their pictures. */
  async #load() {
    try {
      const response = await fetch('./rooms/models.glb.gz')
      if (!response.ok) throw new Error(`models.glb.gz is missing (${response.status})`)
      const furniture = new Furniture(await readModels(await unpacked(await response.arrayBuffer())), this.field)
      const { room, glass, cover } = openWindowMaterials(this.field, this.materials.tex)
      this.layers = { room, glass, covers: this.slots.map(cover) }
      const nothing = geometryOf()
      const samples = [room, glass, ...this.layers.covers].map((material) => Object.assign(new THREE.Mesh(nothing, material), { frustumCulled: false, visible: false }))
      for (const { material } of samples) material.envMap = this.materials.window.envMap
      const group = new THREE.Group().add(...samples, ...furniture.meshes)
      furniture.meshes.forEach(withLayer)
      const all = [...samples, ...furniture.meshes]
      for (const mesh of all) mesh.visible = true
      await compile(this.renderer, group, this.camera, this.scene)
      for (const mesh of all) Object.assign(mesh, { visible: false, frustumCulled: false })
      this.scene.add(group)
      await warmUp(all)
      for (const mesh of furniture.meshes) Object.assign(mesh, { count: 0, frustumCulled: true })
      group.remove(...samples)
      nothing.dispose()
      this.furniture = furniture
    } catch (error) {
      console.warn('The cafes have no real guests:', error)
    }
  }
}
