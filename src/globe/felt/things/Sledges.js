import * as THREE from 'three'
import { KINDS, handOf } from '../../../kassitoome/sleds.js'
import { slopeAt } from '../../../kassitoome/slope.js'
import { placeOf } from '../../../people/gear/bone.js'
import { Copies, shadeOf } from './Copies.js'
import { BOARDS, SLEDGE_REST } from './rest.js'

/** The model of each of the KINDS. */
const MODELS = ['Wood', 'Tray', 'Disc', 'Tube']
const PAINT = '#e0d6c4'
/** The colours of the sledges, and which of them stands for each number of COLOURS in sleds.js that the scenes use. */
export const SLEDGE_DYES = { coat: [PAINT, '#b8262f', '#2f62a8', '#2f7f4c'] }
const LOOKS = { 0: 1, 1: 2, 3: 3 }
/** Nobody can see a sledge or a cord from further away, in metres. */
const [RANGE, ROPE_RANGE] = [60, 22]
/** The shade below a small sledge and below the large one, across and along, in metres. The large one is `more` longer. */
const [SMALL, LARGE] = [[0.8, 1.25], [1.15, 2.1]]
/** The boards behind the bale begin here, on the large sledge. */
const BEHIND = -0.76
const FORWARD = new THREE.Vector3(0, 0, 1)

/** A cord from one point to another. `thick` is a factor. */
function cord(from, to, thick) {
  const way = to.clone().sub(from)
  const long = way.length()
  return new THREE.Matrix4().compose(from, new THREE.Quaternion().setFromUnitVectors(FORWARD, way.divideScalar(long)), new THREE.Vector3(thick, thick, long))
}

/** The square of a shade on the snow below a sledge. It has the lean of the sledge. */
const shade = (matrix, [wide, long], along = 0) => matrix.clone().multiply(new THREE.Matrix4().makeScale(wide, 1, long).setPosition(0, 0.035, along))

/** The sledges of one scene. `small` is the most children with a sledge, and `large` adds that of the bear, with `more` metres of boards behind the bale. */
export class Sledges {
  constructor(world, prepare, { small = 0, large = false, more = 0 }) {
    Object.assign(this, { small, more })
    const some = (count) => Array.from({ length: count }, () => ({ at: [0, 0, 0], sight: RANGE }))
    this.copies = new Copies(world, 'sledges', {
      rest: SLEDGE_REST, dyes: SLEDGE_DYES, prepare,
      places: { ...Object.fromEntries(MODELS.map((name) => [name, some(small)])), Large: some(large ? 1 : 0), Boards: some(more ? 1 : 0), Cord: some(small + (large ? 1 : 0)) },
    })
    this.shades = shadeOf(Array.from({ length: small + (large ? 1 : 0) }, () => new THREE.Matrix4()))
    Object.assign(this.shades, { frustumCulled: false, visible: false })
    this.copies.group.add(this.shades)
    this.ready = this.copies.ready.catch((error) => console.warn('The sledges are missing:', error))
    this.rest()
  }

  /** Hides all. The scene calls it in each frame while the player is far away. */
  rest() {
    if (this.isResting) return
    this.update({})
    this.isResting = Boolean(this.copies.meshes)
  }

  /**
   * `children` are figures with { sled: { x, z, heading }, kind, colour }, and a child that walks holds the cord. `eye` is the player.
   * `large` is the matrix of the large sledge, and `pull` is its cord, { from, to, thick }.
   */
  update({ children = [], ground, eye, large = null, pull = null }) {
    const { copies, small, more, shades } = this
    this.isResting = false
    shades.count = 0
    const darken = (matrix) => shades.setMatrixAt(shades.count++, matrix)
    for (let i = 0; i < small; i++) {
      const child = children[i]
      const isThere = child?.character && Math.hypot(child.sled.x - eye.x, child.sled.z - eye.z) < RANGE
      const at = isThere ? placeOf({ ...child.sled, ...slopeAt(ground, child.sled.x, child.sled.z, child.sled.heading), scale: 1, width: 1 }, new THREE.Matrix4()) : null
      MODELS.forEach((name, kind) => {
        const isKind = isThere && child.kind === kind
        copies.put(name, i, isKind ? at : null)
        if (isKind) copies.paint(name, i, [LOOKS[child.colour], 0, 0, 0])
      })
      copies.put('Cord', i, isThere ? this.#held(child, at, eye) : null)
      if (isThere) darken(shade(at, SMALL))
    }
    if (copies.has('Large')) {
      copies.put('Large', 0, large)
      copies.put('Cord', small, pull && cord(pull.from, pull.to, pull.thick))
      if (large) darken(shade(large, [LARGE[0], LARGE[1] + more], -more / 2))
    }
    if (more) copies.put('Boards', 0, large && large.clone().multiply(new THREE.Matrix4().makeScale(1 / BOARDS, 1 / BOARDS, 1 / BOARDS).setPosition(0, 0, BEHIND)))
    shades.visible = shades.count > 0
    shades.instanceMatrix.needsUpdate = true
    copies.update()
  }

  #held(child, at, eye) {
    if (!(child.level >= 0) || !child.character.bake || Math.hypot(child.sled.x - eye.x, child.sled.z - eye.z) > ROPE_RANGE) return null
    const [up, ahead] = KINDS[child.kind].hitch
    const from = new THREE.Vector3(0, up, ahead).applyMatrix4(at)
    const hand = handOf(child, new THREE.Vector3())
    return from.distanceTo(hand) < 0.05 ? null : cord(from, hand, 1)
  }
}
