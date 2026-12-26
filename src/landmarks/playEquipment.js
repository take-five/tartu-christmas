import * as THREE from 'three'
import { rgb } from '../geo/MeshBuilder.js'
import { rng } from '../random.js'
import { slope, wound } from './classic.js'
import { axes, block } from './gothic.js'

const SNOW = rgb('#c9d2e0')
const TIMBER = rgb('#dcae78')
const OLD_TIMBER = rgb('#b9a585')
const DARK = rgb('#54402f')
const RED = rgb('#c4241d')
const YELLOW = rgb('#e8b90f')
const ORANGE = rgb('#e58a2e')
const BLUE = rgb('#2c6fb0')
const STEEL = rgb('#a9b1b7')
const ROPE = rgb('#2b2c2f')
const RUBBER = rgb('#c4604f')
const SAND = rgb('#c9a585')
const BOARD = rgb('#a8683f')
const LEGS = rgb('#1e2f27')

const UP = new THREE.Vector3(0, 1, 0)

/** The planks of the wood texture run along the first number of `uv`. A round timber has the grain of one plank along its length. */
function alongGrain(geometry, length) {
  const { uv } = geometry.attributes
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getY(i) * length, 0.05 + uv.getX(i) * 0.09)
  return geometry
}

/** A place with its own axes: s along `angle`, t to the left of it, y up. All parts of one item share it. */
export function spot(ctx, site, x, z, angle) {
  const near = !site.far
  const f = axes([x, z], angle, site.ground(x, z))
  const lay = (builder, geometry, [s, t, y], colour) => builder.add(geometry, new THREE.Matrix4().makeRotationY(-angle).setPosition(...f.at(s, t, y)), colour)
  return {
    ctx, near, f, lay, ground: site.ground,
    bar(builder, a, b, r, colour, sides = near ? 6 : 4) {
      const [p, q] = [a, b].map((v) => new THREE.Vector3(...f.at(...v)))
      const way = q.clone().sub(p)
      const turn = new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, way.clone().normalize()))
      builder.add(alongGrain(new THREE.CylinderGeometry(r, r, way.length(), sides, 1, true), way.length()), turn.setPosition(p.add(q).multiplyScalar(0.5)), colour)
    },
    post(builder, s, t, y, r, colour) {
      block(builder, f, [s - r, s + r], [t - r, t + r], [-0.3, y], colour)
    },
    /** A round timber with a flat top. */
    timber(s, t, y, r, colour) {
      if (!near) return this.post(ctx.wood, s, t, y, r, colour)
      this.bar(ctx.wood, [s, t, -0.3], [s, t, y], r, colour, 8)
      lay(ctx.wood, new THREE.CircleGeometry(r, 8).rotateX(-Math.PI / 2), [s, t, y], colour)
    },
    /** Flat plate that stands along s. Points are [s, y]. */
    plate(points, t, colour) {
      ctx.fabric.concave(points.map(([s, y]) => f.at(s, t, y)), f.direction(0, 1), colour)
    },
    round(s, t, r) {
      const [px, pz] = f.point(s, t)
      ctx.colliders.push({ x: px, z: pz, r })
    },
    solid: (s0, s1, t0, t1) => ctx.colliders.push({ ring: wound(f.ring(s0, s1, t0, t1)) }),
  }
}

/** Ground without snow, because children walk there. The uneven edge shows where the snow begins. */
function worn({ ctx, near, f, ground }, half, wide, lift, colour, seed) {
  const random = rng(seed)
  const n = near ? 28 : 10
  const point = (s, t) => {
    const [x, z] = f.point(s, t)
    return [x, ground(x, z) + lift, z]
  }
  const edge = Array.from({ length: n }, (_, k) => {
    const [c, d] = [Math.cos((k / n) * Math.PI * 2), Math.sin((k / n) * Math.PI * 2)]
    // A power below 1 moves the circle towards a rectangle.
    const uneven = random.range(0.91, 1)
    return point(Math.sign(c) * Math.abs(c) ** 0.6 * half * uneven, Math.sign(d) * Math.abs(d) ** 0.6 * wide * uneven)
  })
  edge.forEach((p, k) => slope(ctx.plaster, [point(0, 0), p, edge[(k + 1) % n]], colour))
}

export function sandbox(k, half, wide) {
  const { ctx, f } = k
  const [high, thick] = [0.36, 0.09]
  for (const [s, t] of [[[-half, half], [-wide, -wide + thick]], [[-half, half], [wide - thick, wide]], [[-half, -half + thick], [-wide, wide]], [[half - thick, half], [-wide, wide]]]) {
    block(ctx.wood, f, s, t, [-0.3, high], BOARD)
    block(ctx.snow, f, s, t, [high, high + 0.05], SNOW)
    k.solid(...s, ...t)
  }
  slope(ctx.snow, [f.at(-half, -wide, 0.1), f.at(half, -wide, 0.1), f.at(half, wide, 0.1), f.at(-half, wide, 0.1)], SNOW)
  worn(k, half * 0.75, wide * 0.7, 0.14, SAND, 1)
}

/** Tower with a chute along +s, a ladder on the `side` of t, and a panel opposite to it. */
function slideTower(k, { deck, top, run, side, legs, colour, chute, steps }) {
  const { ctx, near, f, bar } = k
  const h = 0.42
  for (const s of [-h, h]) for (const t of [-h, h]) k.post(ctx.wood, s, t, top, 0.05, legs)
  block(ctx.wood, f, [-h, h], [-h, h], [deck - 0.08, deck], legs)
  slope(ctx.wood, [f.at(-h, -h, deck - 0.08), f.at(h, -h, deck - 0.08), f.at(h, h, deck - 0.08), f.at(-h, h, deck - 0.08)], legs, -1)
  block(ctx.snow, f, [-h + 0.05, h - 0.05], [-h + 0.05, h - 0.05], [deck, deck + 0.05], SNOW)
  k.plate([[-h, deck], [h, deck], [h, top - 0.06], [-h, top - 0.06]], -side * h, RED)

  for (const s of [-0.34, 0.34]) {
    bar(ctx.wood, [s, side * h, deck], [s, side * (h + run), 0], 0.04, legs)
    if (!near) continue
    bar(ctx.wood, [s, side * h, deck + 0.6], [s, side * (h + run), 0.55], 0.03, legs)
    k.post(ctx.wood, s, side * (h + run), 0.58, 0.035, legs)
  }
  if (near) for (let i = 1; i < steps; i++) {
    const q = i / steps
    const t = side * (h + run * (1 - q))
    block(ctx.wood, f, [-0.34, 0.34], [t - 0.07, t + 0.07], [deck * q - 0.03, deck * q], legs)
    block(ctx.snow, f, [-0.3, 0.3], [t - 0.06, t + 0.06], [deck * q, deck * q + 0.025], SNOW)
  }

  const w = 0.27
  for (let i = 1; i < chute.length; i++) {
    const [[a, ya], [b, yb]] = [chute[i - 1], chute[i]]
    const bed = (u, up) => [f.at(a, -u, ya + up), f.at(b, -u, yb + up), f.at(b, u, yb + up), f.at(a, u, ya + up)]
    for (const up of [1, -1]) slope(ctx.paint, bed(w, 0), colour, up)
    slope(ctx.snow, bed(w * 0.7, 0.02), SNOW)
    for (const t of [-w, w]) k.plate([[a, ya - 0.04], [b, yb - 0.04], [b, yb + 0.2], [a, ya + 0.2]], t, colour)
  }
  const [end, low] = chute.at(-1)
  k.post(ctx.metal, end - 0.25, 0, low, 0.04, STEEL)
  k.solid(-0.5, end, -0.5, 0.5)
  k.solid(-0.4, 0.4, ...[side * 0.4, side * (h + run)].toSorted((a, b) => a - b))
}

export const smallSlide = (k) => slideTower(k, {
  deck: 1.1, top: 1.95, run: 0.75, side: -1, legs: DARK, colour: STEEL, steps: 6,
  chute: [[0.42, 1.12], [0.65, 1.05], [1.35, 0.52], [2, 0.3], [2.6, 0.26]],
})

export const redSlide = (k) => {
  slideTower(k, {
    deck: 1.6, top: 2.5, run: 1.6, side: 1, legs: OLD_TIMBER, colour: RED, steps: 8,
    chute: [[0.42, 1.65], [0.8, 1.6], [2.5, 0.52], [3, 0.36], [3.2, 0.14]],
  })
}

/** Four timber legs and a steel beam. */
function swingFrame(k, half, high) {
  const { ctx, near, bar } = k
  for (const sign of [-1, 1]) for (const t of [-1.15, 1.15]) {
    const foot = [sign * (half + 0.4), t, 0]
    bar(ctx.wood, [sign * half, 0, high], [...foot.slice(0, 2), -0.2], 0.06, TIMBER)
    if (near) bar(ctx.metal, [foot[0] - sign * 0.03, t * 0.93, 0.2], [...foot.slice(0, 2), -0.05], 0.075, STEEL)
    k.round(foot[0], foot[1], 0.12)
  }
  bar(ctx.metal, [-half - 0.05, 0, high], [half + 0.05, 0, high], 0.05, STEEL)
}

/** Round seat on ropes that go up to the points at `reach` from the middle. */
function basket(k, reach, high) {
  const { ctx, near, bar, lay } = k
  const [r, y] = [0.55, 0.5]
  const n = near ? 14 : 8
  lay(ctx.fabric, new THREE.CylinderGeometry(r, r * 0.8, 0.12, n, 1, true), [0, 0, y], ROPE)
  lay(ctx.snow, new THREE.CircleGeometry(r * 0.95, n).rotateX(-Math.PI / 2), [0, 0, y + 0.03], SNOW)
  if (near) for (const s of [-1, 1]) for (const t of [-1, 1]) bar(ctx.fabric, [s * r * 0.7, t * r * 0.7, y], [s * reach, 0, high], 0.012, ROPE, 3)
  k.round(0, 0, r)
}

export function basketSwing(k) {
  worn(k, 1.3, 3.4, 0.04, RUBBER, 2)
  swingFrame(k, 1.3, 2.7)
  basket(k, 0.5, 2.7)
}

export function seatSwing(k) {
  const { ctx, near, f, bar } = k
  worn(k, 1.05, 3.1, 0.04, RUBBER, 3)
  swingFrame(k, 1.65, 2.7)
  for (const m of [-0.75, 0.75]) {
    if (near) for (const d of [-0.2, 0.2]) bar(ctx.fabric, [m + d, 0, 0.45], [m + d, 0, 2.7], 0.012, ROPE, 3)
    block(ctx.fabric, f, [m - 0.23, m + 0.23], [-0.1, 0.1], [0.42, 0.47], ROPE)
    block(ctx.snow, f, [m - 0.22, m + 0.22], [-0.09, 0.09], [0.47, 0.52], SNOW)
  }
  k.solid(-1, 1, -0.12, 0.12)
}

/** Two yellow posts lean towards each other, with a round seat between them and no beam. */
export function yellowSwing(k) {
  worn(k, 1.05, 3, 0.05, RUBBER, 4)
  for (const s of [-1, 1]) {
    k.bar(k.ctx.paint, [s * 1.3, 0, -0.2], [s * 1.02, 0, 1.75], 0.075, YELLOW, 8)
    k.lay(k.ctx.snow, new THREE.ConeGeometry(0.09, 0.06, 6), [s * 1.02, 0, 1.77], SNOW)
    k.round(s * 1.25, 0, 0.13)
  }
  basket(k, 1.02, 1.7)
}

export function merryGoRound(k) {
  const { ctx, near, lay, bar } = k
  worn(k, 2.5, 2.5, 0.04, RUBBER, 5)
  const n = near ? 20 : 10
  lay(ctx.metal, new THREE.CylinderGeometry(0.88, 0.8, 0.14, n, 1, true), [0, 0, 0.17], STEEL)
  lay(ctx.snow, new THREE.CircleGeometry(0.88, n).rotateX(-Math.PI / 2), [0, 0, 0.26], SNOW)
  for (const y of near ? [0.5, 0.78] : [0.78]) lay(ctx.paint, new THREE.TorusGeometry(0.82, 0.022, 4, n).rotateX(Math.PI / 2), [0, 0, y], ORANGE)
  if (near) for (let i = 0; i < 6; i++) {
    const [s, t] = [Math.cos((i * Math.PI) / 3) * 0.82, Math.sin((i * Math.PI) / 3) * 0.82]
    bar(ctx.paint, [s, t, 0.2], [s, t, 0.78], 0.02, ORANGE, 4)
  }
  bar(ctx.paint, [0, 0, 0.2], [0, 0, 0.72], 0.05, RED)
  lay(ctx.paint, new THREE.CylinderGeometry(0.2, 0.2, 0.04, 8), [0, 0, 0.72], RED)
  k.round(0, 0, 0.9)
}

/** Red frame with three rows of yellow pieces that turn. */
export function noughtsAndCrosses(k) {
  const { ctx, near, f } = k
  const random = rng(6)
  for (const s of [-0.36, 0.36]) k.post(ctx.paint, s, 0, 1.15, 0.03, RED)
  for (const y of [0.2, 0.5, 0.8, 1.1]) block(ctx.paint, f, [-0.36, 0.36], [-0.02, 0.02], [y, y + 0.04], RED)
  block(ctx.snow, f, [-0.37, 0.37], [-0.035, 0.035], [1.14, 1.18], SNOW)
  for (let row = 0; row < 3; row++) for (let column = 0; column < 3; column++) {
    const [s, y] = [(column - 1) * 0.22, 0.37 + row * 0.3]
    block(ctx.paint, f, [s - 0.1, s + 0.1], [-0.05, 0.05], [y - 0.11, y + 0.11], YELLOW)
    if (!near) continue
    const nought = random() < 0.5
    for (const t of [-0.055, 0.055]) {
      if (nought) for (let i = 0; i < 8; i++) {
        const at = (j, r) => [s + Math.cos((j * Math.PI) / 4) * r, y + Math.sin((j * Math.PI) / 4) * r]
        k.plate([at(i, 0.055), at(i, 0.08), at(i + 1, 0.08), at(i + 1, 0.055)], t, ROPE)
      } else for (const d of [-1, 1]) k.plate([[s - 0.08, y - d * 0.07], [s - 0.055, y - d * 0.085], [s + 0.08, y + d * 0.07], [s + 0.055, y + d * 0.085]], t, ROPE)
    }
  }
  k.solid(-0.41, 0.41, -0.08, 0.08)
}

/** Orange plate with a round top, and beads on rods in the open corner below. */
export function orangePanel(k) {
  const { ctx, near, f, bar } = k
  for (const s of [-0.45, 0.45]) {
    k.post(ctx.wood, s, 0, 1.05, 0.065, OLD_TIMBER)
    block(ctx.snow, f, [s - 0.07, s + 0.07], [-0.07, 0.07], [1.05, 1.1], SNOW)
  }
  const n = near ? 8 : 4
  const top = Array.from({ length: n + 1 }, (_, i) => [0.39 * Math.cos((i / n) * Math.PI), 0.95 + 0.3 * Math.sin((i / n) * Math.PI)])
  for (const t of [-0.025, 0.025]) k.plate([[-0.39, 0.25], [-0.2, 0.25], [-0.2, 0.48], [0.39, 0.48], ...top], t, ORANGE)
  if (near) for (const y of [0.31, 0.41]) {
    bar(ctx.metal, [-0.2, 0, y], [0.4, 0, y], 0.012, STEEL, 4)
    bar(ctx.paint, [0.02, 0, y], [0.3, 0, y], 0.035, y < 0.35 ? LEGS : BOARD)
  }
  k.solid(-0.52, 0.52, -0.08, 0.08)
}

export function balanceLog(k) {
  const { ctx, near, f, bar, lay } = k
  bar(ctx.wood, [-0.9, 0, 0.14], [0.9, 0, 0.14], 0.12, DARK, near ? 10 : 5)
  if (near) for (const s of [-0.9, 0.9]) lay(ctx.wood, new THREE.CircleGeometry(0.12, 10).rotateY(Math.sign(s) * Math.PI / 2), [s, 0, 0.14], OLD_TIMBER)
  block(ctx.snow, f, [-0.86, 0.86], [-0.06, 0.06], [0.22, 0.28], SNOW)
  for (const s of [-0.7, 0.5]) bar(ctx.paint, [s, -0.28, -0.2], [s, -0.28, 0.85], 0.025, RED)
  bar(ctx.paint, [-0.75, -0.28, 0.85], [0.55, -0.28, 0.85], 0.028, RED)
  k.solid(-0.9, 0.9, -0.32, 0.12)
}

/** Small seat with a handle on a coil spring. */
export function springRider(k) {
  const { ctx, near, f, bar, lay } = k
  if (near) for (const y of [0.05, 0.11, 0.17, 0.23]) lay(ctx.paint, new THREE.TorusGeometry(0.085, 0.018, 4, 8).rotateX(Math.PI / 2 + 0.15), [0, 0, y], RED)
  else bar(ctx.paint, [0, 0, 0], [0, 0, 0.27], 0.09, RED)
  block(ctx.paint, f, [-0.3, 0.22], [-0.12, 0.12], [0.28, 0.35], BLUE)
  block(ctx.snow, f, [-0.28, 0.08], [-0.1, 0.1], [0.35, 0.39], SNOW)
  for (const t of [-0.03, 0.03]) k.plate([[0.1, 0.35], [0.26, 0.35], [0.34, 0.6], [0.22, 0.68], [0.12, 0.55]], t, YELLOW)
  bar(ctx.paint, [0.18, -0.2, 0.52], [0.18, 0.2, 0.52], 0.02, RED)
  k.round(0, 0, 0.3)
}

const BUG = [[-0.62, 0.42], [-0.6, 0.68], [-0.44, 0.72], [-0.34, 0.92], [-0.22, 0.74], [0.02, 0.66], [0.3, 0.72], [0.62, 0.62], [0.56, 0.3], [0.36, 0.2], [-0.4, 0.2]]
const WING = [[-0.18, 0.72], [-0.02, 0.94], [0.2, 0.84], [0.28, 0.6], [0.02, 0.42]]

/** Yellow animal of two plates with a striped wing. Children sit between the plates. */
export function yellowBug(k) {
  const { ctx, near, f, bar } = k
  for (const sign of [-1, 1]) {
    k.plate(BUG, sign * 0.2, YELLOW)
    k.plate(WING, sign * 0.215, BLUE)
    if (near) for (const q of [0.25, 0.5, 0.75]) {
      const at = (a, b, d) => [WING[a][0] + (WING[b][0] - WING[a][0]) * d, WING[a][1] + (WING[b][1] - WING[a][1]) * d]
      k.plate([at(0, 4, q), at(1, 3, q), at(1, 3, q + 0.1), at(0, 4, q + 0.1)], sign * 0.225, YELLOW)
    }
  }
  block(ctx.paint, f, [-0.2, 0.5], [-0.19, 0.19], [0.4, 0.45], YELLOW)
  block(ctx.snow, f, [-0.2, 0.5], [-0.18, 0.18], [0.45, 0.52], SNOW)
  for (const s of [-0.35, 0.35]) bar(ctx.metal, [s, 0, -0.1], [s, 0, 0.42], 0.07, LEGS)
  k.solid(-0.6, 0.6, -0.22, 0.22)
}

/** Yellow bench. The person on it looks towards +t. */
export function yellowBench(k) {
  const { ctx, near, f, bar } = k
  if (near) for (const s of [-0.7, 0.7]) {
    bar(ctx.metal, [s, 0.2, -0.1], [s, 0.12, 0.42], 0.035, LEGS, 4)
    bar(ctx.metal, [s, -0.32, -0.1], [s, -0.1, 0.42], 0.035, LEGS, 4)
    bar(ctx.metal, [s, -0.2, 0.36], [s, -0.36, 0.88], 0.035, LEGS, 4)
  }
  block(ctx.paint, f, [-0.95, 0.95], [-0.2, 0.22], [0.42, 0.46], YELLOW)
  block(ctx.snow, f, [-0.92, 0.92], [-0.17, 0.17], [0.46, 0.52], SNOW)
  for (const y of near ? [0.52, 0.72] : [0.6]) {
    const t = -0.2 - (y - 0.46) * 0.3
    block(ctx.paint, f, [-0.95, 0.95], [t - 0.02, t + 0.02], [y, y + 0.17], YELLOW)
    slope(ctx.paint, [f.at(-0.95, t - 0.02, y), f.at(0.95, t - 0.02, y), f.at(0.95, t + 0.02, y), f.at(-0.95, t + 0.02, y)], YELLOW, -1)
  }
  k.solid(-0.95, 0.95, -0.36, 0.24)
}

/** Park lamp with four white globes on a cross of arms. */
export function globeLamp(k) {
  const { ctx, near, bar, lay } = k
  const high = 6.3
  bar(ctx.metal, [0, 0, -0.2], [0, 0, 1.2], 0.085, ROPE)
  bar(ctx.metal, [0, 0, 1.2], [0, 0, high - 0.15], 0.05, ROPE)
  for (const [s, t] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const [a, b] = [s * 0.6, t * 0.6]
    if (near) bar(ctx.metal, [0, 0, high - 0.25], [a, b, high - 0.2], 0.025, ROPE, 4)
    lay(ctx.glow, new THREE.SphereGeometry(0.21, near ? 10 : 4, near ? 7 : 3), [a, b, high], [4.2, 3.5, 2.5])
    if (near) lay(ctx.snow, new THREE.SphereGeometry(0.2, 8, 2, 0, Math.PI * 2, 0, 1), [a, b, high + 0.04], SNOW)
  }
  const [x, y, z] = k.f.at(0, 0, high - 0.3)
  ctx.field.add(x, y, z, '#ffe2ba', 120, 30)
  k.round(0, 0, 0.15)
}
