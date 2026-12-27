import * as THREE from 'three'
import { unpacked } from '../../people/characters.js'
import { readModels } from '../../rooms/models.js'

const UP = new THREE.Vector3(0, 1, 0)
/** The models are loaded at this distance from the first stand, in metres. */
const LOAD = 60
/** A stand keeps its details a little longer than it needs to get them, so that they do not flicker. */
const [REACH, KEEP] = [14, 16]
/** A device with a slow graphics chip has details at one stand only, and closer. */
const [PLAIN_REACH, PLAIN_KEEP] = [6, 7.5]
const PAUSE = 10
/** At most about this many milliseconds of a picture go into joining models. In one step it made a pause of 0.1 s on a slow device. */
const STEP_MS = 3

const read = async () => {
  const response = await fetch('./market/models.glb.gz')
  if (!response.ok) throw new Error(`the file is missing (${response.status})`)
  return readModels(await unpacked(await response.arrayBuffer()))
}

/** Joins the models of a stand to one geometry, one model in each step. Small numbers keep it at 28 bytes for each corner. */
function* joining(models, pieces) {
  const parts = pieces.map(({ name, matrix }) => ({ matrix, geometry: models.get(name) }))
  const sum = (count) => parts.reduce((all, { geometry }) => all + count(geometry), 0)
  const corners = sum((g) => g.attributes.position.count)
  const [position, normal, color, surf] = [new Float32Array(corners * 3), new Int8Array(corners * 4), new Uint16Array(corners * 4), new Uint8Array(corners * 4)]
  const index = new Uint32Array(sum((g) => g.index.count))
  const [p, n] = [new THREE.Vector3(), new THREE.Vector3()]
  const turned = new THREE.Matrix3()
  let [first, next] = [0, 0]
  for (const { geometry, matrix } of parts) {
    const { position: places, normal: ways, color: colours, surf: kinds } = geometry.attributes
    turned.getNormalMatrix(matrix)
    for (let i = 0, k = first; i < places.count; i++, k++) {
      p.fromBufferAttribute(places, i).applyMatrix4(matrix).toArray(position, k * 3)
      n.fromBufferAttribute(ways, i).applyMatrix3(turned).normalize()
      for (const [c, v] of [n.x, n.y, n.z].entries()) normal[k * 4 + c] = Math.round(v * 127)
      for (let c = 0; c < 3; c++) color[k * 4 + c] = Math.round(Math.min(1, colours.getComponent(i, c)) * 65535)
      surf[k * 4] = kinds.getX(i)
    }
    for (const i of geometry.index.array) index[next++] = first + i
    first += places.count
    yield
  }
  return geometryOf({ position, normal, color, surf, index })
}

function geometryOf({ position, normal, color, surf, index }) {
  const out = new THREE.BufferGeometry().setIndex(new THREE.BufferAttribute(index, 1))
  out.setAttribute('position', new THREE.BufferAttribute(position, 3))
  out.setAttribute('normal', new THREE.BufferAttribute(normal, 4, true))
  out.setAttribute('color', new THREE.BufferAttribute(color, 4, true))
  out.setAttribute('surf', new THREE.BufferAttribute(surf, 4))
  return out
}

/** A hidden triangle of no size. The colours of the models have four numbers, so they need another shader than the simple forms, and drawAll() prepares it. */
function sample(material) {
  const nothing = geometryOf({ position: new Float32Array(9), normal: new Int8Array(12), color: new Uint16Array(12), surf: new Uint8Array(12), index: new Uint32Array(3) })
  return Object.assign(new THREE.Mesh(nothing, material), { visible: false, receiveShadow: true })
}

/** Draws the goods, the straw and the crib of the market. The stands beside the player have models with all details, and the others have simple forms. */
export class StandDetails {
  group = new THREE.Group()
  models = null
  isLoading = false
  /** The stand whose models are being joined, and the steps that are left. */
  work = null
  pause = 0

  /** `stands` are { x, z, simple, pieces }: a MeshBuilder with the simple forms, and { name, matrix } for each model. */
  constructor(stands, material, { plain = false, load = read } = {}) {
    Object.assign(this, { material, load, most: plain ? 1 : 2, reach: plain ? PLAIN_REACH : REACH, keep: plain ? PLAIN_KEEP : KEEP })
    this.stands = stands.map(({ simple, ...stand }) => ({ ...stand, simple: simple.mesh(material, { cast: false }), details: null }))
    this.group.add(...this.stands.map(({ simple }) => simple), sample(material))
  }

  update({ x, y, z }) {
    if (this.work) return this.#join()
    if (this.pause-- > 0) return
    this.pause = PAUSE
    const far = (stand) => Math.hypot(stand.x - x, stand.z - z, y - stand.y)
    const near = this.stands.map((stand) => ({ stand, d: far(stand) })).sort((a, b) => a.d - b.d)
    if (!this.models) {
      if (near[0].d < LOAD) this.#fetch()
      return
    }
    const wanted = near.slice(0, this.most).filter(({ stand, d }) => d < (stand.details ? this.keep : this.reach)).map(({ stand }) => stand)
    for (const stand of this.stands) if (stand.details && !wanted.includes(stand)) this.#hide(stand)
    const next = wanted.find(({ details }) => !details)
    if (next) this.work = { stand: next, steps: joining(this.models, next.pieces) }
  }

  #fetch() {
    if (this.isLoading) return
    this.isLoading = true
    this.ready = this.load().then((models) => { this.models = models }, (error) => console.warn(`The market keeps its simple goods: ${error.message}`))
  }

  #join() {
    const { stand, steps } = this.work
    const end = performance.now() + STEP_MS
    let step
    do step = steps.next()
    while (!step.done && performance.now() < end)
    if (!step.done) return
    this.work = null
    this.#show(stand, step.value)
  }

  #show(stand, geometry) {
    stand.details = new THREE.Mesh(geometry, this.material)
    stand.details.receiveShadow = true
    stand.simple.visible = false
    this.group.add(stand.details)
  }

  #hide(stand) {
    stand.details.removeFromParent()
    stand.details.geometry.dispose()
    stand.details = null
    stand.simple.visible = true
  }
}

/** The matrix of a model at a place in the frame `f` of a prop, on the floor `y`. */
export const placedAt = (f, y, { name, at: [s, up, d], turn, scale = [1, 1, 1] }) => ({
  name,
  matrix: new THREE.Matrix4().compose(new THREE.Vector3(...f.at(s, y + up, d)), new THREE.Quaternion().setFromAxisAngle(UP, f.angle + turn), new THREE.Vector3(...scale)),
})
