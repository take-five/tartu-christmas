import * as THREE from 'three'
import { rgb } from '../../geo/MeshBuilder.js'
import { surfaceValue, SURFACE } from '../../city/wallSurfaces.js'
import { lanternHead } from '../../city/lampPosts.js'
import { rng } from '../../random.js'
import { FOOT, beam, floorUnder, propFrame } from '../../square/propFrame.js'
import { lifted } from '../../tiles/lifted.js'
import { icicle } from '../magic/icicles.js'
import { GATE } from './plan.js'

const STONES = ['#7e8498', '#8e93a4', '#70768e', '#9aa0b2', '#857f94', '#667090'].map(rgb)
const MORTAR = rgb('#454b66')
const PALE = rgb('#a9b0c4')
const [OAK, IRON] = [rgb('#94705c'), rgb('#20222a')]
const SNOW = rgb('#d4d8ea')
const COURSE = 0.62

/** The stone gate at the river end of the square. The first view of the globe looks through it. */
export function addGate(ctx, ground) {
  const { u, v, open, high, pier, depth } = GATE
  // The front looks to the river, where the player arrives.
  const f = propFrame(u, v, 1, 0)
  const random = rng(1784)
  const [half, side] = [open / 2, open / 2 + pier]
  const floor = floorUnder(f, side, depth / 2, ground)
  const spring = high - half
  lifted(ctx, floor, () => {
    ctx.plaster.surface = surfaceValue(SURFACE.roughcast, 0.4)
    const body = (s0, s1, y0, y1, d = depth / 2) => ctx.plaster.box(f, s0, s1, y0, y1, -d, d, MORTAR, { back: true })
    for (const k of [-1, 1]) body(Math.min(k * half, k * side), Math.max(k * half, k * side), FOOT, spring)
    // The masonry above the spring of the arch, as slices beside the round opening.
    const slices = 14
    for (let i = 0; i < slices; i++) {
      const [a, b] = [-half + (open * i) / slices, -half + (open * (i + 1)) / slices]
      const top = (s) => spring + Math.sqrt(Math.max(0, half * half - s * s))
      for (const d of [-depth / 2, depth / 2]) ctx.plaster.poly([f.at(a, top(a), d), f.at(b, top(b), d), f.at(b, high + 1.3, d), f.at(a, high + 1.3, d)], [f.n[0] * Math.sign(d), 0, f.n[1] * Math.sign(d)], MORTAR)
      const middle = (a + b) / 2
      ctx.plaster.poly([f.at(a, top(a), -depth / 2), f.at(b, top(b), -depth / 2), f.at(b, top(b), depth / 2), f.at(a, top(a), depth / 2)], [-f.r[0] * (middle / half), -(top(middle) - spring) / half, -f.r[1] * (middle / half)], MORTAR)
    }
    for (const k of [-1, 1]) body(Math.min(k * half, k * side), Math.max(k * half, k * side), spring, high + 1.3)
    body(-half, half, high + 1.2, high + 1.3)

    // Uneven blocks on all faces that a visitor can see. Each course is shifted against the one below.
    const block = (frame, s0, s1, y0, y1, d) => {
      const out = 0.06 + random() * 0.12
      const gap = 0.025
      const stone = random.pick(STONES)
      ctx.plaster.box(frame, s0 + gap, s1 - gap, y0 + gap, y1 - gap, d - 0.02, d + out, stone)
      ctx.plaster.box(frame, s0 + gap + 0.07, s1 - gap - 0.07, y0 + gap + 0.06, y1 - gap - 0.05, d + out, d + out + 0.045, stone.map((c) => c * 1.12))
      if (random() < 0.55) ctx.snow.box(frame, s0 + 0.07, s1 - 0.07, y1 - gap, y1 + 0.03, d, d + out + 0.02, SNOW)
    }
    const flip = { ...f, n: f.n.map((c) => -c), r: f.r.map((c) => -c), at: (s, y, d) => f.at(-s, y, -d) }
    for (const frame of [f, flip]) for (let row = 0, y = 0; y < high + 1.2; row++, y += COURSE) for (const k of [-1, 1]) {
      const free = y + COURSE > spring ? Math.sqrt(Math.max(0, (half + 0.72) ** 2 - Math.max(0, y - spring) ** 2)) : half
      const [from, to] = [Math.min(side, free), side]
      const count = Math.max(1, Math.round((to - from) / 1.05))
      const shift = row % 2 ? 0.24 : 0
      for (let i = 0; i < count; i++) {
        const [a, b] = [from + ((to - from) * i) / count + (i ? shift : 0), from + ((to - from) * (i + 1)) / count + (i < count - 1 ? shift : 0)]
        if (b - a > 0.15) block(frame, Math.min(k * a, k * b), Math.max(k * a, k * b), y, y + COURSE, depth / 2)
      }
    }
    // The outer sides, and the walls of the passage.
    for (const k of [-1, 1]) for (const [s, out] of [[side, k], [half, -k]]) {
      const origin = f.at(k * s, 0, 0)
      const n = f.r.map((c) => c * out)
      const frame = { r: [n[1], -n[0]], n, at: (a, y, d) => [origin[0] + n[1] * a + n[0] * d, origin[1] + y, origin[2] - n[0] * a + n[1] * d] }
      for (let row = 0, y = 0; y < (s === half ? spring - 0.3 : high + 1); row++, y += COURSE) for (let i = 0; i < 4; i++) {
        const a = -depth / 2 + (i * depth) / 4 + (row % 2 ? 0.2 : 0)
        block(frame, Math.max(-depth / 2, a), Math.min(depth / 2, a + depth / 4), y, y + COURSE, 0)
      }
    }
    // The ring of wedge stones around the arch.
    for (const frame of [f, flip]) for (let i = 0; i < 13; i++) {
      const [a, b] = [i, i + 1].map((k) => (k / 13) * Math.PI)
      const p = (angle, r, d) => frame.at(Math.cos(angle) * r, spring + Math.sin(angle) * r, depth / 2 + d)
      const out = i === 6 ? 0.42 : 0.24 + random() * 0.05
      const [r0, r1] = [half - 0.03, half + (i === 6 ? 1.05 : 0.78)]
      const [s, e] = [a + 0.012, b - 0.012]
      const colour = i === 6 ? PALE : random.pick(STONES)
      ctx.plaster.poly([p(s, r0, out), p(e, r0, out), p(e, r1, out), p(s, r1, out)], [frame.n[0], 0, frame.n[1]], colour)
      const m = (a + b) / 2
      const along = [frame.r[0] * Math.cos(m), Math.sin(m), frame.r[1] * Math.cos(m)]
      ctx.plaster.poly([p(s, r1, 0), p(e, r1, 0), p(e, r1, out), p(s, r1, out)], along, colour)
      ctx.plaster.poly([p(s, r0, 0), p(e, r0, 0), p(e, r0, out), p(s, r0, out)], along.map((c) => -c), colour)
    }

    // Cornice, attic with a plate, and stone balls.
    ctx.plaster.surface = surfaceValue(SURFACE.plaster, 0.3)
    const top = high + 1.3
    ctx.plaster.box(f, -side - 0.2, side + 0.2, top, top + 0.22, -depth / 2 - 0.2, depth / 2 + 0.2, PALE, { back: true })
    ctx.plaster.box(f, -side - 0.42, side + 0.42, top + 0.22, top + 0.5, -depth / 2 - 0.42, depth / 2 + 0.42, PALE, { back: true })
    ctx.plaster.surface = surfaceValue(SURFACE.roughcast, 0.7)
    ctx.plaster.box(f, -half - 0.5, half + 0.5, top + 0.5, top + 1.9, -depth / 2 + 0.7, depth / 2 - 0.5, STONES[1], { back: true })
    ctx.plaster.box(f, -half - 0.8, half + 0.8, top + 1.9, top + 2.15, -depth / 2 + 0.45, depth / 2 - 0.2, PALE, { back: true })
    for (const frame of [f, flip]) {
      const d = frame === f ? depth / 2 - 0.5 : depth / 2 - 0.7
      ctx.metal.box(frame, -2, 2, top + 0.75, top + 1.65, d, d + 0.08, rgb('#c08a3a'))
      ctx.plaster.box(frame, -1.86, 1.86, top + 0.85, top + 1.55, d + 0.08, d + 0.1, rgb('#4a3a58'))
      for (let k = 0; k < 3; k++) ctx.metal.box(frame, -1.5 + k * 0.1, 1.5 - k * 0.1, top + 1.38 - k * 0.2, top + 1.44 - k * 0.2, d + 0.1, d + 0.12, rgb('#e0b060'))
    }
    for (const s of [-side + 0.5, side - 0.5]) for (const d of [-depth / 2 + 0.6, depth / 2 - 0.6]) {
      const [x, y, z] = f.at(s, top + 0.5, d)
      const at = (h) => new THREE.Matrix4().makeTranslation(x, y + h, z)
      ctx.plaster.add(new THREE.CylinderGeometry(0.26, 0.42, 0.9, 4), at(0.45), STONES[3])
      ctx.plaster.add(new THREE.SphereGeometry(0.42, 14, 10), at(1.25), PALE)
      ctx.snow.add(new THREE.SphereGeometry(0.46, 14, 6, 0, Math.PI * 2, 0, 1.3), at(1.29), SNOW)
    }

    // Two wings of oak, open to the square, with iron bands.
    for (const k of [-1, 1]) {
      const hinge = [k * (half - 0.12), -depth / 2 - 0.1]
      const turn = -0.75
      const at = (a, y, d = 0) => f.at(hinge[0] - k * Math.sin(turn) * a + k * Math.cos(turn) * d, y, hinge[1] - Math.cos(turn) * a - Math.sin(turn) * d)
      const wing = half - 0.15
      const height = (a) => spring + Math.sqrt(Math.max(0, half * half - (half - 0.1 - a) ** 2)) - 0.12
      for (let i = 0; i < 8; i++) {
        const [a, b] = [(wing * i) / 8 + 0.01, (wing * (i + 1)) / 8 - 0.01]
        const colour = OAK.map((c) => c * (0.75 + random() * 0.45))
        for (const d of [-0.06, 0.06]) {
          const [p, q] = [at(a, 0, d), at(a, 0, 0)]
          ctx.wood.poly([at(a, 0.08, d), at(b, 0.08, d), at(b, height(b), d), at(a, height(a), d)], [p[0] - q[0], 0, p[2] - q[2]].map((c) => c / 0.06), colour)
        }
      }
      for (const y of [0.9, 2.6, spring + 0.2]) for (const d of [-0.1, 0.1]) beam(ctx.metal, at(0.3, y, d), at(wing * 0.92, y, d), 0.05, IRON)
      beam(ctx.wood, at(0.2, 1, 0.12), at(wing - 0.2, 2.5, 0.12), 0.08, OAK)
      beam(ctx.wood, at(wing, 0.08), at(wing, height(wing)), 0.09, OAK)
    }

    // Lamps at both sides of each front, and ice below the arch.
    for (const frame of [f, flip]) for (const k of [-1, 1]) {
      const [x, y, z] = frame.at(k * (half + 1.1), 3.1, depth / 2 + 0.75)
      beam(ctx.metal, frame.at(k * (half + 1.1), 4, depth / 2), [x, y + 0.9, z], 0.035, IRON)
      beam(ctx.metal, frame.at(k * (half + 1.1), 3.3, depth / 2), [x, y + 0.86, z], 0.025, IRON)
      lanternHead(ctx, x, y, z, true, [6.5, 3.4, 1.2])
      ctx.field.add(x, y + 0.2, z, '#ff9c48', 11, 9)
    }
    for (const frame of [f, flip]) for (let i = 0; i < 46; i++) {
      const s = (random() * 2 - 1) * (half + 0.6)
      const y = spring + Math.sqrt(Math.max(0, (half - 0.03) ** 2 - s * s))
      if (Math.abs(s) > half - 0.25) continue
      const long = 0.25 + random() ** 2.5 * 1.5
      icicle(ctx.snow, frame.at(s, y + 0.05, depth / 2 + 0.05 + random() * 0.15), long, 0.03 + long * 0.05, 5)
    }
  })
  for (const k of [-1, 1]) {
    const ring = [[half - 0.1, -depth / 2 - 0.2], [side + 0.2, -depth / 2 - 0.2], [side + 0.2, depth / 2 + 0.2], [half - 0.1, depth / 2 + 0.2]].map(([s, d]) => { const [x, , z] = f.at(k * s, 0, d); return [x, z] })
    ctx.colliders.push({ ring }, { from: f.at(k * (half - 0.12), 0, -depth / 2).filter((_, i) => i !== 1), to: f.at(k * (half + 1.9), 0, -depth / 2 - 2.2).filter((_, i) => i !== 1), r: 0.15 })
  }
}
