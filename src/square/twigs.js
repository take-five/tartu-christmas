import * as THREE from 'three'
import { rng } from '../random.js'

/** Boughs above this height have no twigs, because nobody comes close to them. In metres above the foot of the tree. */
const HIGHEST = 4.4
/** The twigs are drawn within this distance from the trunk, in metres. They are gone again a little farther away. */
const [REACH, KEEP] = [15, 17]
const PLAIN_REACH = 8
/** The tree is cut into this many sides like a cake. Each side is drawn alone. */
const SIDES = 16
const BOUGH_SIDES = 8
/** A side is hidden when the player is behind a wall that stands this far from the trunk, in metres. */
const HIDDEN = 1.1

/** A twig of 1 m along +z: two halves that fold down from the stem, and the tip hangs. */
export function twigGeometry() {
  const [position, normal, uv, index] = [[], [], [], []]
  const segments = 3
  for (const side of [-1, 1]) {
    const base = position.length / 3
    for (let k = 0; k <= segments; k++) for (const e of [0, 1]) {
      const t = k / segments
      position.push(side * e * 0.27, -0.22 * t * t - e * 0.11, t)
      // The light falls on a twig as on a round thing.
      normal.push(side * (0.15 + e * 0.75), 0.75, 0.25 * t)
      uv.push(t, 0.5 + side * e * 0.5)
    }
    for (let k = 0; k < segments; k++) {
      const a = base + k * 2
      index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2)
    }
  }
  const g = new THREE.BufferGeometry().setIndex(index)
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  return g
}

/** Places of the twigs on the low boughs. A bough is a matrix that moves a frond of 1 m along +z, with the stem in its middle. */
export function twigsOn(boughs, foot, { each = 28 } = {}) {
  const random = rng(21)
  const out = []
  const [p, dir, up, right] = Array.from({ length: 4 }, () => new THREE.Vector3())
  const basis = new THREE.Matrix4()
  for (const bough of boughs) {
    if (bough.elements[13] - foot > HIGHEST) continue
    const [across, along] = [0, 2].map((axis) => new THREE.Vector3().setFromMatrixColumn(bough, axis).normalize())
    for (let k = 0; k < each; k++) {
      const t = 0.4 + 0.57 * ((k + random()) / each)
      const side = k % 2 ? 1 : -1
      // Most twigs begin beside the stem, and the last ones are its tip.
      const e = k > each - 3 ? 0 : random.range(0.02, 0.17) * (1.25 - t)
      p.set(side * e, -0.34 * t * t + 0.1 * Math.max(0, t - 0.7) - e * 0.35 + 0.012, t).applyMatrix4(bough)
      const size = random.range(0.22, 0.38)
      if (p.y - foot < 0.3) continue
      dir.copy(along).multiplyScalar(random.range(0.6, 1.1)).addScaledVector(across, side * (k > each - 3 ? 0.25 : random.range(0.35, 1)))
      dir.y = random.range(-0.95, 0.05)
      dir.normalize()
      right.crossVectors(up.set(random.range(-0.45, 0.45), 1, random.range(-0.45, 0.45)), dir).normalize()
      up.crossVectors(dir, right)
      out.push(basis.makeBasis(right, up, dir).scale(new THREE.Vector3(size * 1.1, size, size)).setPosition(p).clone())
    }
  }
  return out
}

/** The sides of the tree as { sin, cos, of }: the direction of its middle, and the numbers of the places that belong to it. */
export function sidesOf(places, { x, z }, count = SIDES) {
  const wide = (Math.PI * 2) / count
  const sides = Array.from({ length: count }, (_, k) => ({ sin: Math.sin((k + 0.5) * wide), cos: Math.cos((k + 0.5) * wide), of: [] }))
  places.forEach((p, i) => {
    const angle = (Math.atan2(p.x - x, p.z - z) + Math.PI * 2) % (Math.PI * 2)
    sides[Math.min(count - 1, Math.floor(angle / wide))].of.push(i)
  })
  return sides
}

export const isSeen = ({ sin, cos }, trunk, eye) => (eye.x - trunk.x) * sin + (eye.z - trunk.z) * cos > HIDDEN

/**
 * One mesh for each side of the tree. three.js draws the near sides first, and then the chip does not colour what is behind them.
 * `tipAt` is a point of the shape, in its own metres, that tells to which side it belongs.
 */
function meshesOf(geometry, material, matrices, trunk, count, tipAt = 0) {
  const places = matrices.map((m) => new THREE.Vector3(0, 0, tipAt).applyMatrix4(m))
  return sidesOf(places, trunk, count).map((side) => {
    const mesh = new THREE.InstancedMesh(geometry, material, side.of.length)
    side.of.forEach((i, k) => mesh.setMatrixAt(k, matrices[i]))
    mesh.receiveShadow = true
    return { ...side, mesh }
  })
}

export const boughMeshes = (geometry, material, matrices, trunk) => meshesOf(geometry, material, matrices, trunk, BOUGH_SIDES, 1).map(({ mesh }) => Object.assign(mesh, { castShadow: true }))

/** A stem with side stems, and short needles all around them. */
export function twigTexture() {
  const [w, h] = [512, 256]
  const canvas = Object.assign(document.createElement('canvas'), { width: w, height: h })
  const c = canvas.getContext('2d')
  const random = rng(8)
  c.lineCap = 'round'
  const stem = (x0, y0, x1, y1) => {
    const [length, angle] = [Math.hypot(x1 - x0, y1 - y0), Math.atan2(y1 - y0, x1 - x0)]
    c.strokeStyle = '#6b4c2e'
    c.lineWidth = 3.5
    c.beginPath()
    c.moveTo(x0, y0)
    c.lineTo(x1, y1)
    c.stroke()
    for (let s = 0; s < length; s += 3.4) for (const side of [-1, 1]) {
      const [x, y] = [x0 + Math.cos(angle) * s, y0 + Math.sin(angle) * s]
      const a = angle + side * random.range(0.55, 1)
      const r = random.range(26, 35) * (1 - 0.4 * (s / length) ** 3)
      // Young needles at the end are lighter.
      const g = random.range(95, 165) + 45 * (s / length) ** 2
      c.strokeStyle = `rgb(${g * 0.58},${g},${g * 0.52})`
      c.lineWidth = random.range(2.2, 3.2)
      c.beginPath()
      c.moveTo(x, y)
      c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r)
      c.stroke()
    }
  }
  for (const [x, side, long] of [[20, 1, 130], [95, -1, 135], [180, 1, 120], [265, -1, 95]]) stem(x, h / 2, x + long, h / 2 + side * long * 0.66)
  stem(0, h / 2, w - 26, h / 2)
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 8
  return texture
}

/** Thick twigs on the boughs that a person can reach. Without them a bough is a flat leaf from close by. `material` makes the material of the tree for a map. */
export class Twigs {
  constructor(boughs, { x, z, foot }, material, plain) {
    const matrices = twigsOn(boughs, foot, { each: plain ? 12 : 28 })
    Object.assign(this, { trunk: { x, z }, reach: plain ? PLAIN_REACH : REACH, keep: (plain ? PLAIN_REACH : REACH) + KEEP - REACH, isNear: false })
    this.sides = meshesOf(twigGeometry(), material(twigTexture()), matrices, this.trunk, SIDES)
    // Twigs are in front of the boughs.
    for (const { mesh } of this.sides) Object.assign(mesh, { renderOrder: -1, visible: false })
  }

  get meshes() {
    return this.sides.map(({ mesh }) => mesh)
  }

  update(eye) {
    const { trunk } = this
    this.isNear = Math.hypot(eye.x - trunk.x, eye.z - trunk.z) < (this.isNear ? this.keep : this.reach)
    for (const side of this.sides) side.mesh.visible = this.isNear && isSeen(side, trunk, eye)
  }
}
