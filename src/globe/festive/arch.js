import { rgb } from '../../geo/MeshBuilder.js'
import * as THREE from 'three'
import { rng } from '../../random.js'
import { beam, floorUnder, propFrame } from '../../square/propFrame.js'
import { lifted } from '../../tiles/lifted.js'
import { strip } from '../magic/wind.js'
import { icicle } from '../magic/icicles.js'
import { ARCH } from '../square/plan.js'
import { wrapInFir } from './fir.js'
import { COLOURS, bauble, berries, cone, crate, guyRope, mistletoe, ribbonBow, strawStar } from './trimmings.js'

const PINE = rgb('#c99a62').map((c) => c * 1.7)
const SHADE = rgb('#16301f')
const SNOW = [0.8, 0.82, 0.92]
const ball = new THREE.SphereGeometry(1, 12, 8)
const lamp = new THREE.SphereGeometry(1, 8, 6)
const at = ([x, y, z], sx, sy = sx, sz = sx) => new THREE.Matrix4().makeScale(sx, sy, sz).setPosition(x, y, z)
/** The arch is straight up to this height, in metres. */
const SPRING = 2.35
const FEET = 0.62

/** The middle line of the arch as [along, up], from one foot to the other. `out` moves it away from the opening. */
export function archLine(out = 0, count = 44) {
  const [half, rise] = [ARCH.open / 2 + ARCH.thick / 2 + out, ARCH.high - SPRING + ARCH.thick / 2 + out]
  const legs = Array.from({ length: 5 }, (_, i) => (SPRING * i) / 5)
  const bow = Array.from({ length: count - 9 }, (_, i) => { const a = Math.PI * (i / (count - 10)); return [-half * Math.cos(a), SPRING + rise * Math.sin(a)] })
  return [...legs.map((y) => [-half, y]), ...bow, ...legs.reverse().map((y) => [half, y])]
}

const frameOf = () => propFrame(ARCH.u, ARCH.v, 1, 0)

/** The fir branches of the arch, as matrices for firMesh(). The wood stays visible from below and at the feet. */
export function archFir(ground) {
  const f = frameOf()
  const floor = floorUnder(f, ARCH.open / 2 + ARCH.thick, ARCH.depth / 2, ground)
  const random = rng(2412)
  return [-1, 1].flatMap((k) => {
    const line = archLine(0.1).map(([s, y]) => f.at(s, floor + y, k * ARCH.depth * 0.3)).filter(([, y]) => y > floor + FEET)
    return wrapInFir(line, random, { radius: 0.46, size: [0.34, 0.54], each: 105, side: [f.n[0] * k, 0, f.n[1] * k] })
  }).filter((m) => {
    // Nothing hangs into the opening, or the first view would be behind twigs.
    const [x, y, z] = [12, 13, 14].map((i) => m.elements[i])
    const s = (x - f.x) * f.r[0] + (z - f.z) * f.r[1]
    const h = y - floor
    const inner = h < SPRING ? Math.abs(s) - ARCH.open / 2 : Math.hypot(s / (ARCH.open / 2), (h - SPRING) / (ARCH.high - SPRING)) > 1.04 ? 1 : 0
    return inner > 0.1
  })
}

/** Snow that lies along the top of the arch: thick in the middle, thin where the arch is steep. */
function snowOn({ laid }, line, f, D, random) {
  const across = Array.from({ length: 9 }, (_, i) => (i / 4 - 1) * 1.12)
  let last = null
  for (let i = 7; i < line.length - 7; i++) {
    const [s, y] = line[i]
    const level = Math.sin((Math.PI * (i - 7)) / (line.length - 15)) ** 0.8
    const [lump, side] = [random.range(0.75, 1.1), random.range(-0.05, 0.05)]
    const row = across.map((t) => {
      const round = Math.sqrt(Math.max(0, 1 - (t / 1.12) ** 2))
      const [x, h, z] = f.at(s, y - 0.42 + (0.2 + 0.42 * level * lump) * round, (t + side) * D * (0.72 + 0.3 * level))
      const n = [f.n[0] * t * 0.8, 0.35 + round, f.n[1] * t * 0.8]
      const l = Math.hypot(...n)
      const base = laid.position.length / 3
      laid.position.push(x, h, z)
      laid.normal.push(...n.map((c) => c / l))
      laid.color.push(...SNOW)
      laid.uv.push(x, z)
      return base
    })
    if (last) strip(laid, last, row)
    last = row
  }
}

/** A light wooden arch that the town puts up for the market. The first view of the globe looks through it. */
export function addArch(ctx, ground) {
  const f = frameOf()
  const random = rng(24)
  const [half, side] = [ARCH.open / 2, ARCH.open / 2 + ARCH.thick]
  const [D, floor] = [ARCH.depth / 2, floorUnder(f, side, ARCH.depth / 2, ground)]
  lifted(ctx, floor, () => {
    // Two pairs of bent rails with rungs and braces between them.
    const rails = [-ARCH.thick / 2 + 0.06, ARCH.thick / 2 - 0.16].map((out) => archLine(out))
    for (const rail of rails) for (const d of [-D, D]) for (let i = 1; i < rail.length; i++) beam(ctx.wood, f.at(...rail[i - 1], d), f.at(...rail[i], d), 0.045, PINE)
    for (let i = 0; i < rails[0].length; i += 2) {
      const [a, b] = rails.map((rail) => rail[i])
      beam(ctx.wood, f.at(...a, -D), f.at(...a, D), 0.03, PINE.map((c) => c * 0.86))
      for (const d of [-D, D]) beam(ctx.wood, f.at(...a, d), f.at(...b, d), 0.028, PINE.map((c) => c * 0.9))
      if (i + 2 < rails[0].length) beam(ctx.wood, f.at(...a, i % 4 ? -D : D), f.at(...rails[0][i + 2], i % 4 ? D : -D), 0.022, PINE.map((c) => c * 0.8))
    }
    for (const k of [-1, 1]) {
      const s = [k * (half - 0.12), k * (side + 0.14)].sort((a, b) => a - b)
      crate(ctx, f, s, [-D - 0.16, D + 0.16], FEET, random, PINE)
      for (const d of [-1, 1]) guyRope(ctx, f.at(k * (side - 0.2), ARCH.high * 0.72, d * D), f.at(k * (side + 1.15), 0.06, d * (D + 1.25)))
    }

    const line = archLine(ARCH.thick / 2 + 0.12)
    const front = archLine(0)
    snowOn(ctx, line, f, D, random)
    // Behind the needles it is dark.
    for (const d of [-0.5, 0.5]) for (let i = 1; i < front.length; i++) if (Math.min(front[i][1], front[i - 1][1]) > FEET + 0.1) {
      const [p, q] = [i - 1, i].map((k) => archLine(0.12)[k])
      beam(ctx.fabric, f.at(...p, d * D), f.at(...q, d * D), 0.19, SHADE)
    }
    // Fairy lights in a spiral, and larger lamps along the opening.
    const turns = 15
    for (let k = 0; k < 300; k++) {
      const t = (k / 300) * (front.length - 1)
      const [i, r] = [Math.floor(t), t % 1]
      const [p, q] = [front[i], front[i + 1]]
      const a = (k / 300) * turns * Math.PI * 2
      const [s, y] = [p[0] + (q[0] - p[0]) * r, p[1] + (q[1] - p[1]) * r]
      if (y < FEET + 0.1) continue
      const away = [s, Math.max(0, y - SPRING)]
      const l = Math.hypot(...away)
      const out = 0.66 * Math.cos(a)
      ctx.bulbs.add(...f.at(s + (away[0] / l) * out, y + (away[1] / l) * out, (D + 0.3) * Math.sin(a)), random() < 0.75 ? [3, 1.7, 0.66] : [3, 0.95, 0.4], 0.036, 0.5)
    }
    for (const d of [-D - 0.16, D + 0.16]) for (let i = 4; i < front.length - 4; i += 2) {
      const [s, y] = archLine(-ARCH.thick / 2 + 0.05)[i]
      ctx.glow.add(lamp, at(f.at(s, y, d), 0.05, 0.06), i % 3 ? [2.6, 1.35, 0.5] : [2.7, 0.8, 0.4])
    }
    for (const [d, n] of [[D + 0.42, 1], [-D - 0.42, -1]]) {
      const facing = [f.n[0] * n, 0, f.n[1] * n]
      const spot = (i, out = 0) => { const [s, y] = archLine(out)[i]; return f.at(s, y, d) }
      const last = front.length - 1
      const crown = last / 2
      ribbonBow(ctx, f.at(0, ARCH.high + 0.42, d + n * 0.06), facing, 0.68)
      for (const i of [5, last - 5]) ribbonBow(ctx, spot(i), facing, 0.4, { ends: 1.9 })
      for (const i of [11, 17, last - 17, last - 11]) strawStar(ctx, spot(i, 0.05), facing, 0.27)
      for (let i = 4; i <= last - 4; i++) {
        if (Math.abs(i - crown) < 2.5) continue
        const p = spot(i, random.range(-0.3, 0.34))
        const kind = (i * 7) % 4
        if (kind === 0) cone(ctx, p, 0.13, random.range(-0.4, 0.4), random() * 6)
        else if (kind < 3) bauble(ctx, p, random.range(0.075, 0.105), kind === 1 ? COLOURS.RED : COLOURS.GOLD)
        berries(ctx, spot(i, random.range(-0.35, 0.35)), 0.032, random)
      }
    }
    mistletoe(ctx, f.at(0, ARCH.high + 0.02, 0), 0.5, random)
    for (let k = 0; k < 26; k++) {
      const i = 9 + Math.floor(random() * (front.length - 18))
      const [s, y] = archLine(-ARCH.thick / 2)[i]
      icicle(ctx.snow, f.at(s, y + 0.06, random.pick([-1, 1]) * (D + 0.1)), 0.12 + 0.35 * random() ** 2, 0.022, 5)
    }
    for (const s of [-half - 0.3, half + 0.3]) for (const d of [-1, 1]) ctx.field.add(...f.at(s * 0.9, 2.2, d * 1.1), '#ffa050', 5, 7)
    for (const s of [-1.8, 0, 1.8]) ctx.field.add(...f.at(s, ARCH.high - 0.5, 0), '#ffab5c', 6, 8)
  })
  for (const k of [-1, 1]) ctx.colliders.push({ ring: [[half - 0.15, -D - 0.2], [side + 0.2, -D - 0.2], [side + 0.2, D + 0.2], [half - 0.15, D + 0.2]].map(([s, d]) => { const [x, , z] = f.at(k * s, 0, d); return [x, z] }) })
}
