import * as THREE from 'three'
import { rgb } from '../geo/MeshBuilder.js'
import { boneMatrix, placeOf } from '../people/gear/bone.js'
import { Gear, joinParts } from '../people/gear/Gear.js'
import { slopeAt } from './slope.js'

/**
 * The sleds. `act` is the way to sit, `lift` moves the child to the seat in metres, `hitch` is the end of the rope,
 * and `spins` is how far a sled without runners turns to the side, in radians. The friction on trodden snow is a guess.
 */
export const KINDS = [
  { name: 'wooden sled', act: 'rideHigh', lift: 0, friction: 0.1, hitch: [0.13, 0.46] },
  { name: 'plastic sledge', act: 'rideLow', lift: 0, friction: 0.115, hitch: [0.14, 0.5] },
  { name: 'disc', act: 'rideLow', lift: -0.02, friction: 0.105, hitch: [0.07, 0.34], spins: 0.5 },
  { name: 'snow tube', act: 'rideLow', lift: 0.17, friction: 0.12, hitch: [0.16, 0.44], spins: 0.35 },
]
const ROPE = KINDS.length
const RANGE = 110
/** A rope is thinner than a pixel beyond this distance. */
const ROPE_RANGE = 18
const [WOOD, PALE, STEEL, DARK, WHITE, CORD] = ['#a5713c', '#c79457', '#9aa2aa', '#24262b', '#ffffff', '#d8c9a4'].map(rgb)
export const COLOURS = ['#c8232c', '#1f62b8', '#e07b1a', '#2c8a4b', '#d2369a', '#e3b51f'].map(rgb)

const { sin, cos } = Math
const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z)

function wooden() {
  const parts = []
  for (const side of [-0.17, 0.17]) {
    const runner = new THREE.CatmullRomCurve3([[side, 0.02, -0.46], [side, 0.02, 0.24], [side, 0.07, 0.4], [side, 0.2, 0.48], [side, 0.27, 0.42]].map((p) => new THREE.Vector3(...p)))
    parts.push({ geometry: new THREE.TubeGeometry(runner, 8, 0.017, 3), colour: STEEL })
    for (const z of [-0.33, 0.05, 0.3]) parts.push({ geometry: box(0.03, 0.22, 0.035, side, 0.13, z), colour: WOOD })
    parts.push({ geometry: box(0.035, 0.03, 0.86, side, 0.24, -0.03), colour: WOOD })
  }
  for (let i = 0; i < 5; i++) parts.push({ geometry: box(0.065, 0.016, 0.84, -0.15 + i * 0.075, 0.263, -0.04), colour: i % 2 ? PALE : WOOD })
  parts.push({ geometry: box(0.4, 0.03, 0.03, 0, 0.13, 0.4), colour: WOOD })
  return parts
}

/** A tray from rings of points: the floor, the outer wall and the rim. The side inside and the side outside are drawn. */
function tray(outline, rings) {
  const [position, index, n] = [[], [], outline.length]
  for (const { y, grow } of rings) for (const [x, z] of outline) position.push(x * grow, y + Math.max(0, z - 0.3) * 0.7, z * (1 + (grow - 1) * 0.5))
  const layers = rings.length
  for (let r = 0; r < layers - 1; r++) for (let i = 0; i < n; i++) {
    const [a, b] = [r * n + i, r * n + ((i + 1) % n)]
    index.push(a, a + n, b, b, a + n, b + n)
  }
  for (let i = 1; i < n - 1; i++) index.push(0, i, i + 1, (layers - 1) * n, (layers - 1) * n + i + 1, (layers - 1) * n + i)
  const g = new THREE.BufferGeometry().setIndex(index)
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
  const flat = g.toNonIndexed()
  flat.computeVertexNormals()
  return flat
}

function plastic() {
  const outline = Array.from({ length: 16 }, (_, i) => {
    const a = (i / 16) * Math.PI * 2
    return [Math.sign(sin(a)) * Math.abs(sin(a)) ** 0.6 * 0.2, Math.sign(cos(a)) * Math.abs(cos(a)) ** 0.7 * 0.5]
  })
  // Up the outer wall, over the rim, and down the inner wall to the floor.
  const shell = tray(outline, [{ y: 0.01, grow: 0.9 }, { y: 0.06, grow: 1.08 }, { y: 0.15, grow: 1.2 }, { y: 0.165, grow: 1.27 }, { y: 0.15, grow: 1.13 }, { y: 0.045, grow: 0.9 }])
  return [
    { geometry: shell, colour: WHITE, dye: 1 },
    ...[-0.245, 0.245].map((x) => ({ geometry: box(0.03, 0.09, 0.2, x, 0.15, 0.04), colour: DARK })),
  ]
}

function disc() {
  const profile = [[0.001, 0.012], [0.2, 0.015], [0.3, 0.05], [0.345, 0.095], [0.36, 0.09], [0.31, 0.035], [0.2, 0], [0.001, 0]].map(([r, y]) => new THREE.Vector2(r, y))
  return [
    { geometry: new THREE.LatheGeometry(profile.reverse(), 16), colour: WHITE, dye: 1 },
    ...[-0.3, 0.3].map((x) => ({ geometry: box(0.035, 0.03, 0.15, x, 0.1, 0.02), colour: DARK })),
  ]
}

function tube() {
  const ring = new THREE.TorusGeometry(0.31, 0.125, 7, 18).rotateX(Math.PI / 2).translate(0, 0.125, 0)
  return [
    { geometry: ring, colour: WHITE, dye: 1 },
    { geometry: new THREE.CylinderGeometry(0.28, 0.28, 0.03, 14).translate(0, 0.05, 0), colour: DARK },
    ...[-0.36, 0.36].map((x) => ({ geometry: box(0.03, 0.035, 0.16, x, 0.245, 0.02), colour: DARK })),
  ]
}

const models = [wooden, plastic, disc, tube]
export const sledGeometry = () => joinParts([
  ...models.flatMap((model, kind) => model().map((part) => ({ ...part, kind }))),
  { geometry: new THREE.CylinderGeometry(0.007, 0.007, 1, 4, 1, true).rotateX(Math.PI / 2).translate(0, 0, 0.5), colour: CORD, kind: ROPE },
])

/** The place of the right hand of a person. */
export function handOf(p, target) {
  const { names, rest } = p.character.skeleton
  const bone = names.indexOf('RHand')
  return target.setFromMatrixPosition(rest[bone]).applyMatrix4(boneMatrix(p, bone)).applyMatrix4(placeOf(p, new THREE.Matrix4()))
}

/** Draws the sleds and their ropes in one draw call. */
export class Sleds {
  constructor(scene, field, most = 28) {
    this.gear = new Gear(sledGeometry(), field, most)
    scene.add(this.gear.mesh)
  }

  update(children, ground, eye) {
    const [at, hand, end, turned] = [new THREE.Matrix4(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Quaternion()]
    for (const c of children) {
      const { x, z, heading } = c.sled
      const far = Math.hypot(x - eye.x, z - eye.z)
      if (far > RANGE || !c.character) continue
      const lean = slopeAt(ground, x, z, heading)
      this.gear.put(placeOf({ x, z, heading, ...lean, scale: 1, width: 1 }, at), COLOURS[c.colour], c.kind)
      if (far > ROPE_RANGE || !(c.level >= 0) || !c.character.bake) continue
      const [up, ahead] = KINDS[c.kind].hitch
      end.set(0, up, ahead).applyMatrix4(at)
      handOf(c, hand)
      const way = hand.sub(end)
      const long = way.length()
      if (long < 0.05) continue
      turned.setFromUnitVectors(FORWARD, way.divideScalar(long))
      this.gear.put(at.compose(end, turned, new THREE.Vector3(1, 1, long)), CORD, ROPE)
    }
    this.gear.finish()
  }
}
const FORWARD = new THREE.Vector3(0, 0, 1)
