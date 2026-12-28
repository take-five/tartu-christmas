import * as THREE from 'three'
import { createGroundMaterial } from '../city/ground.js'
import { marksTexture } from '../city/markings/marksTexture.js'
import { TILE, centreTile, keyOf, neighbours, tileOf, tilesAround, tilesWithin } from './grid.js'
import { Upload } from './Upload.js'

// Paint is mostly window frames. Their shadows are too thin to see and cost 280,000 triangles.
const QUIET = new Set(['glow', 'pane', 'window', 'ground', 'water', 'bulbs', 'paint', 'printed'])
const ORDER = { pane: 2, bulbs: 3 }

/** Limits a mesh to the index ranges outside the statues that have their details now. Each gap costs one more draw call. */
function leaveOut(mesh) {
  const { geometry, userData } = mesh
  const gaps = userData.spans.filter(({ figure }) => figure.detailed).map(({ span }) => span)
  const [plain] = [mesh.material].flat()
  geometry.clearGroups()
  mesh.material = gaps.length ? [plain] : plain
  if (!gaps.length) return
  let from = 0
  for (const [start, count] of [...gaps, [geometry.index.count, 0]]) {
    if (start > from) geometry.addGroup(from, start - from, 0)
    from = start + count
  }
}

/**
 * The figure of the tile that stands for one of a new build. The near form of a door has more parts than the far one, so the
 * two lists have different lengths. All parts at one place belong together.
 */
function sameFigure(known, figure) {
  const isSame = ({ room, name, matrix }) => room === figure.room && name === figure.name && matrix.every((v, i) => v === figure.matrix[i])
  const found = known.find(isSame)
  if (!found) known.push(figure)
  return found ?? figure
}

/** With `reach`, the choice of the tiles changes after this many metres. */
const STEP = 8

/** Loads the tiles around the player from the worker and removes those that are far behind. */
export class Tiles {
  tiles = new Map()
  swaps = []
  job = 0

  /** `loader` fetches the parts of the city that the tiles need. `patches` covers places without a tile. `reach` { view, detail } chooses tiles by distance, and without it they are a square around the player. `tilesFrom(x, z, detail)` gives a fixed list instead. `builder` is more for the worker, see worker.js. `plain` tiles have fewer triangles. `slice` is the most bytes of meshes in one frame. `farParts` draws some meshes of all distant tiles together, see globe/FarParts.js. */
  constructor({ gl, scene, field, materials, trees, shadow, anisotropy, loader, patches, reach = null, tilesFrom = null, builder = {}, quiet = [], plain = false, slice = Infinity, wear, farParts = null }) {
    Object.assign(this, { gl, scene, field, materials, trees, shadow, anisotropy, loader, patches, reach, tilesFrom, builder, quiet, plain, slice, wear, farParts })
    farParts?.start(scene, materials)
    this.worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' })
    this.worker.onmessage = ({ data }) => this.receive(data)
    this.worker.onerror = (event) => this.failed?.(new Error(event.message || 'The map worker stopped'))
  }

  open(map, fronts, streets, heights, town, markings, hasTestRoom = false) {
    this.worker.postMessage({ map, fronts, streets, heights, town, markings, hasTestRoom, plain: this.plain, wear: this.wear, ...this.builder })
  }

  /** Builds the tiles that waited for a part of the city. Tiles that were built without it start again. */
  arrivedChunk(box) {
    const inBox = ({ tx, tz }) => tx * TILE >= box[0] && tx * TILE < box[1] && tz * TILE >= box[2] && tz * TILE < box[3]
    for (const [key, tile] of this.tiles) if (tile.bare && inBox(tile)) this.unload(key)
    this.request()
    this.arrived?.()
  }

  /** Loads everything around a place and shows it at once. For the start and for jumps. */
  async load(x, z, onProgress = () => {}) {
    this.follow(x, z)
    while (this.wanted.some((w) => !this.isCurrent(w))) {
      onProgress(this.wanted.filter((w) => this.isCurrent(w)).length / this.wanted.length)
      await new Promise((resolve, reject) => Object.assign(this, { arrived: resolve, failed: reject }))
    }
    while (this.swaps.length) this.swapOne(Infinity)
  }

  /** True while a new part of the city arrives. The pictures of this time tell little about the speed of the device. */
  get isLoading() {
    return this.swaps.length > 0 || Boolean(this.waiting)
  }

  isCurrent({ key, near }) {
    return this.tiles.get(key)?.near === near
  }

  /** True when the near tiles around a place have their obstacles. */
  isOpen(x, z) {
    return Boolean(this.tiles.get(keyOf(...tileOf(x, z)))?.colliders)
  }

  /** Call once per frame. `files` is a place ahead on a ride, where the files of the city are needed next. */
  update(x, z, files) {
    this.follow(x, z, files)
    this.swapOne()
  }

  /** Returns false when the same tiles are wanted as before. */
  choose(x, z) {
    if (this.reach || this.tilesFrom) {
      if (this.centre && Math.hypot(x - this.centre[0], z - this.centre[1]) < STEP) return false
      this.centre = [x, z]
      this.wanted = this.tilesFrom ? this.tilesFrom(x, z, this.reach?.detail, this.wanted) : tilesWithin(x, z, this.reach, this.wanted)
      return true
    }
    const centre = centreTile(x, z, this.centre)
    if (centre === this.centre) return false
    this.centre = centre
    this.wanted = tilesAround(centre)
    return true
  }

  follow(x, z, files = [x, z]) {
    if (!this.choose(x, z)) return
    const keys = new Set(this.wanted.map((w) => w.key))
    for (const key of this.tiles.keys()) if (!keys.has(key)) this.unload(key)
    this.loader?.follow(...files)
    this.request()
    this.coverGaps()
  }

  coverGaps() {
    this.patches?.show(this.wanted.filter((w) => !this.tiles.get(w.key)?.meshes.has('ground')))
  }

  /** One job at a time, because a jump changes what is needed next. */
  request() {
    if (this.waiting) return
    const next = this.wanted.find((w) => !this.isCurrent(w) && (!this.loader || this.loader.ready(w.tx * TILE, w.tz * TILE)))
    if (!next) return
    this.waiting = { ...next, job: ++this.job }
    this.worker.postMessage(this.waiting)
  }

  receive({ job, parts, wear, marks, lights, colliders, trees, figures = [], places = [], fronts = [] }) {
    const { key, near, tx, tz } = this.waiting
    if (job !== this.waiting.job) return
    this.waiting = null
    const stillWanted = this.wanted.some((w) => w.key === key && w.near === near)
    if (stillWanted) {
      let tile = this.tiles.get(key)
      if (!tile) {
        tile = { tx, tz, meshes: new Map(), colliders, figures, bare: this.loader?.failed.has(this.loader.keyAt(tx * TILE, tz * TILE)) }
        this.tiles.set(key, tile)
        this.swaps.push({ tile, key, lights, trees })
      }
      Object.assign(tile, { near, places, fronts })
      // An older swap would bring back the detail of before.
      this.cancel(tile, (swap) => !swap.lights)
      const names = new Set(['ground', ...Object.keys(parts), ...tile.meshes.keys()])
      for (const name of this.farParts?.names ?? []) names.add(name)
      const own = figures.map((f) => ({ figure: sameFigure(tile.figures, f), spans: f.spans }))
      const spansOf = (name) => own.flatMap(({ figure, spans }) => (spans[name] ? [{ figure, span: spans[name] }] : []))
      for (const name of names) this.swaps.push({ tile, name, part: parts[name], spans: spansOf(name), ...(name === 'ground' && { wear, marks }) })
      if (near) this.swaps.at(-1).last = true
    }
    this.request()
    this.arrived?.()
  }

  /** Gives up the waiting work of a tile. */
  cancel(tile, isOld = () => true) {
    this.swaps = this.swaps.filter((swap) => {
      if (swap.tile !== tile || !isOld(swap)) return true
      swap.upload?.dispose()
      return false
    })
  }

  /** Places the lights and trees of a tile, or changes one mesh to its new detail. More work in one frame would delay it. */
  swapOne(bytes = this.slice) {
    const [swap] = this.swaps
    if (!swap) return this.farParts?.update()
    const { tile, name, part, spans, wear, marks, last } = swap
    if (swap.lights) {
      this.swaps.shift()
      this.field.addLights(swap.key, swap.lights)
      this.trees.add(swap.key, swap.trees)
      return
    }
    if (this.farParts?.names.includes(name)) {
      const isFar = !tile.near
      this.farParts.set(tile, name, isFar && part)
      if (isFar) {
        this.swaps.shift()
        return this.drop(tile, name)
      }
    }
    if (part) {
      swap.upload ??= new Upload(this.gl, part)
      swap.upload.send(bytes)
      // The mesh of before stays in the picture until the new one is complete.
      if (!swap.upload.isDone) return
    }
    this.swaps.shift()
    this.drop(tile, name)
    if (part) {
      const mesh = this.mesh(name, swap.upload, tile, wear, marks)
      tile.meshes.set(name, mesh)
      Object.assign(mesh.userData, { spans, blocks: part.blocks })
      leaveOut(mesh)
      this.scene.add(mesh)
    }
    if (name === 'ground') this.coverGaps()
    if (last) this.shadow.redraw()
  }

  mesh(name, upload, { tx, tz, near }, wear, marks) {
    const { geometry } = upload
    const material = name === 'ground' ? createGroundMaterial(this.field, this.materials, this.wearTexture(wear), marksTexture(marks), tx, tz) : this.materials[name]
    if (name === 'ground') this.materials.dressGround?.(material)
    const mesh = name === 'bulbs' ? new THREE.Points(geometry, material) : new THREE.Mesh(geometry, material)
    mesh.userData.upload = upload
    mesh.castShadow = near && !QUIET.has(name) && !this.quiet.includes(name)
    mesh.receiveShadow = name !== 'glow' && name !== 'bulbs'
    mesh.renderOrder = ORDER[name] ?? 0
    mesh.matrixAutoUpdate = false
    return mesh
  }

  wearTexture(pixels) {
    const side = Math.sqrt(pixels.length / 4)
    const texture = new THREE.DataTexture(pixels, side, side)
    texture.generateMipmaps = true
    texture.magFilter = THREE.LinearFilter
    texture.minFilter = THREE.LinearMipmapLinearFilter
    texture.anisotropy = this.anisotropy
    texture.needsUpdate = true
    texture.onUpdate = () => {
      texture.image.data = null
    }
    return texture
  }

  drop(tile, name) {
    const mesh = tile.meshes.get(name)
    if (!mesh) return
    tile.meshes.delete(name)
    mesh.removeFromParent()
    mesh.userData.upload.dispose()
    if (name !== 'ground') return
    for (const texture of mesh.material.userData.maps) texture.dispose()
    mesh.material.dispose()
  }

  unload(key) {
    const tile = this.tiles.get(key)
    this.tiles.delete(key)
    this.cancel(tile)
    for (const name of [...tile.meshes.keys()]) this.drop(tile, name)
    for (const name of this.farParts?.names ?? []) this.farParts.set(tile, name, null)
    this.field.removeLights(key)
    this.trees.remove(key)
  }

  /** Call after a change of `figure.detailed`. The tile does not draw the simple version of such a statue. */
  figuresChanged(figure) {
    for (const { figures, meshes } of this.tiles.values()) if (figures.includes(figure)) for (const mesh of meshes.values()) leaveOut(mesh)
  }

  /** The statues of the near tiles, for statues/StatueDetails.js. */
  statues() {
    return [...this.tiles.values()].flatMap(({ near, figures }) => (near ? figures.filter((f) => !f.room) : []))
  }

  /** The closed fronts of rooms, for rooms/Rooms.js. */
  roomFronts() {
    return [...this.tiles.values()].flatMap(({ figures }) => figures.filter((f) => f.room))
  }

  /** The cafes of the near tiles, for windowGuests/WindowGuests.js. */
  guestPlaces() {
    return [...this.tiles.values()].flatMap(({ places }) => places ?? [])
  }

  /** Obstacles of the tile at a place and of its neighbours. */
  collidersAround(x, z) {
    return neighbours(...tileOf(x, z)).flatMap((at) => {
      const tile = this.tiles.get(keyOf(...at))
      return tile?.colliders ? [...tile.colliders, ...tile.fronts] : []
    })
  }

  /** The same as one list for each tile. A list stays the same object as long as its tile. */
  colliderLists(x, z) {
    return neighbours(...tileOf(x, z)).map((at) => this.tiles.get(keyOf(...at))?.colliders).filter(Boolean)
  }
}
