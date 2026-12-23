import { rgb } from '../../geo/MeshBuilder.js'
import { rng } from '../../random.js'
import { block } from '../gothic.js'
import { strip, walkway } from '../walkway.js'

// Low wooden arch from the west bank to the island, after a photo. Its length and place are from the map.
const WHITE = rgb('#e6e4de')
const PLANK = rgb('#4f3c30')
const GAP = rgb('#33261e')
const SNOW = rgb('#c9d2e0')
const WIRE = rgb('#3b3d3e')
const CORE = rgb('#625d57')
const STONES = ['#a39c92', '#8b857c', '#b5ada2', '#7b756e'].map(rgb)
const [HALF, RISE, BAYS] = [0.95, 0.75, 4]
const RAILS = [0.72, 0.98]
const POST = 1.12
const ICE = -6.02
/** Heights of the stone block on the west bank, and of the baskets of stones on the island. */
const [BANK, BASKET] = [-5.12, -5.3]
/** The banks are lower than the planks for this many metres in front of each end. */
const [WEST, EAST] = [3.1, 2.8]

const frame = ({ ring }) => walkway({ ring, ground: (x) => (x < -42.5 ? BANK : BASKET) }, { shift: 0, half: HALF, over: 0.35, camber: RISE })
/** The ends lie on stones above the ice, so the banks stay as they are. The floor goes on over the approaches. */
export function bridgeDeck(site) {
  const { f, length, deck } = frame(site)
  return { ...deck, ring: f.ring(-WEST, length + EAST, -HALF, HALF), flat: true }
}

export function bridge(ctx, site) {
  const near = !site.far
  const { f, length, level } = frame(site)
  const [from, to] = [-0.35, length + 0.35]
  const at = (k, n) => from + ((to - from) * k) / n
  const planks = near ? 36 : 6
  for (let k = 0; k < planks; k++) {
    const [a, b] = [at(k, planks), at(k + 1, planks)]
    strip(ctx.wood, f, [a, near ? b - 0.02 : b], [-HALF, HALF], (s) => level(s) - 0.05, level, PLANK)
  }
  const parts = near ? 12 : 4
  if (near) for (let k = 0; k < parts; k++) strip(ctx.wood, f, [at(k, parts), at(k + 1, parts)], [-HALF + 0.05, HALF - 0.05], (s) => level(s) - 0.1, (s) => level(s) - 0.06, GAP)
  for (const side of [-1, 1]) {
    const t = side * (HALF + 0.05)
    const along = (y, high, wide, builder = ctx.plaster, colour = WHITE) => {
      for (let k = 0; k < parts; k++) strip(builder, f, [at(k, parts), at(k + 1, parts)], [t - wide, t + wide], (s) => level(s) + y, (s) => level(s) + y + high, colour)
    }
    along(-0.26, 0.24, 0.05)
    along(RAILS[1], 0.06, 0.035)
    along(RAILS[1] + 0.06, 0.03, 0.03, ctx.snow, SNOW)
    ctx.colliders.push({ from: f.point(from, t), to: f.point(to, t), r: 0.12, y0: level(0) - 0.4 })
    for (let k = 0; k <= BAYS; k++) {
      const s = at(k, BAYS) + (k === 0 ? 0.12 : k === BAYS ? -0.12 : 0)
      const y = level(s)
      block(ctx.plaster, f, [s - 0.055, s + 0.055], [t - 0.055 + side * 0.03, t + 0.055 + side * 0.03], [y - 0.3, y + POST], WHITE)
      if (near) block(ctx.snow, f, [s - 0.075, s + 0.075], [t - 0.075 + side * 0.03, t + 0.075 + side * 0.03], [y + POST, y + POST + 0.05], SNOW)
      if (!near || k === BAYS) continue
      cross(ctx, f, t, [s, at(k + 1, BAYS)], level)
    }
    if (near) along(RAILS[0], 0.05, 0.03)
  }
  approaches(ctx, f, length)
  baskets(ctx, f, length, near)
  planksAtTheBank(ctx, f, near)
}

/** Stone blocks under the snow lead from the banks to the planks, because a person cannot step up from the low bank. */
function approaches(ctx, f, length) {
  for (const [s0, s1, top] of [[-WEST, -0.35, BANK], [length + 0.35, length + EAST, BASKET]]) {
    block(ctx.plaster, f, [s0, s1], [-HALF, HALF], [ICE - 0.6, top - 0.05], STONES[0])
    block(ctx.snow, f, [s0, s1], [-HALF, HALF], [top - 0.05, top], SNOW)
  }
  // The space above the ice is too low for a person.
  ctx.colliders.push({ ring: f.ring(-WEST, length + EAST, -HALF, HALF), y1: BANK - 0.5 })
}

/** Two crossed bars between two posts. */
function cross(ctx, f, t, [a, b], level) {
  const [low, high] = [0.06, RAILS[0]]
  for (const [y0, y1] of [[low, high], [high, low]]) {
    const p = [[a, y0], [b, y1]].map(([s, y]) => [s, level(s) + y])
    for (const side of [-1, 1]) {
      const d = t + side * 0.02
      ctx.plaster.poly([f.at(p[0][0], d, p[0][1]), f.at(p[1][0], d, p[1][1]), f.at(p[1][0], d, p[1][1] + 0.07), f.at(p[0][0], d, p[0][1] + 0.07)], f.direction(0, side), WHITE)
    }
    ctx.plaster.poly([f.at(p[0][0], t - 0.02, p[0][1] + 0.07), f.at(p[1][0], t - 0.02, p[1][1] + 0.07), f.at(p[1][0], t + 0.02, p[1][1] + 0.07), f.at(p[0][0], t + 0.02, p[0][1] + 0.07)], [0, 1, 0], WHITE)
  }
}

/** Wire baskets filled with stones hold the bank of the island on both sides of the bridge. */
function baskets(ctx, f, length, near) {
  const random = rng(220630720)
  for (const [t0, t1] of [[HALF + 0.1, HALF + 4.9], [-HALF - 2.1, -HALF - 0.1]]) {
    const [s0, s1] = [length - 1.05, length + 0.05]
    block(ctx.plaster, f, [s0, s1], [t0, t1], [ICE - 0.6, BASKET], CORE)
    block(ctx.snow, f, [s0 + 0.03, s1], [t0, t1], [BASKET, BASKET + 0.05], SNOW)
    ctx.colliders.push({ ring: f.ring(s0, s1, t0, t1), y1: BASKET - 0.4 })
    if (!near) continue
    const wall = f.west(s0)
    const out = [wall.n[0], 0, wall.n[1]]
    for (let y = ICE; y < BASKET - 0.1; y += 0.21) for (let t = t0 + 0.02; t < t1 - 0.15; t += 0.27) {
      const [w, h, lift] = [random.range(0.17, 0.25), random.range(0.14, 0.2), random.range(0.015, 0.05)]
      const middle = [t + w / 2, y + h / 2]
      const points = Array.from({ length: 5 }, (_, k) => [middle[0] + Math.cos(k * 1.257 + y) * w * 0.55, middle[1] + Math.sin(k * 1.257 + y) * h * 0.55])
      ctx.plaster.poly(points.map(([a, b]) => wall.at(a, b, lift)), out, STONES[Math.floor(random() * 4)])
    }
    for (let t = t0; t <= t1 + 0.01; t += (t1 - t0) / Math.round((t1 - t0) / 1)) ctx.metal.box(wall, t - 0.012, t + 0.012, ICE, BASKET, 0.05, 0.065, WIRE)
    for (const y of [BASKET - 0.02, (BASKET + ICE) / 2]) ctx.metal.box(wall, t0, t1, y - 0.012, y + 0.012, 0.05, 0.065, WIRE)
  }
}

/** Long deck of planks at the water on the west bank, north of the bridge. It stands on a block of stone. */
function planksAtTheBank(ctx, f, near) {
  const [t0, t1] = [HALF + 0.35, HALF + 8]
  const top = BANK + 0.06
  block(ctx.plaster, f, [-1.5, 0.15], [-HALF - 0.1, HALF + 0.3], [ICE - 0.6, top - 0.18], STONES[0])
  const count = near ? 9 : 1
  const width = 1.7 / count
  for (let k = 0; k < count; k++) block(ctx.wood, f, [-1.6 + k * width, -1.6 + (k + 1) * width - (near ? 0.025 : 0)], [t0, t1], [top - 0.12, top], PLANK, near && k % 3 === 1 ? PLANK.map((v, i) => v * 0.5 + SNOW[i] * 0.5) : PLANK)
}
