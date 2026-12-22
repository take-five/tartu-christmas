import { rgb } from '../geo/MeshBuilder.js'
import { SNOW } from '../city/building.js'
import { SURFACE, surfaceValue } from '../city/wallSurfaces.js'
import { wallOf } from '../city/facade.js'
import { rng } from '../random.js'
import { columnAt, curtain, face, flatRoof, footing, frontFrame, pane, plainSeed, punched, rectangle } from './parts/building.js'
import { lettering } from './parts/lettering.js'
import { disc } from './parts/shapes.js'
import { SITES } from './sites.js'

// Vanemuine theatre from 1967. Its front looks north-east over a lawn that goes down to the street. The front follows
// an evening photo, and the blocks follow the 3D building model. The concert hall on the other side is mostly a guess.
export const ids = [30229939]
/** Edge of the outline below the front of the long canopy. The axis of the theatre is at its middle. */
const FRONT_EDGE = 20
const AXIS = 13.7

const PALE = rgb('#cfd0ae')
const PANEL = rgb('#d8d3c0')
const RELIEF = rgb('#97927f')
const BRICK = rgb('#e58a4c')
const TOWER = rgb('#e6cf9c')
const GREY = rgb('#8a8780')
const ROOF = rgb('#33383a')
const DARK = rgb('#2a2e30')
const DOOR = rgb('#3a1d16')
const WHITE = rgb('#d5d5cd')
const GOLD = [1.5, 1.02, 0.42]

// [s0, s1, depth0, depth1, height]. s goes along the front, to the left for a person on the lawn. Heights count from the lowest ground.
const FRAME = [0.85, 26.8, 5.3, 10, 13]
const FOYER = [-4.1, 31.6, 10, 37, 15]
const HALL = [2, 24.2, 14.5, 37, 18.1]
const HALL_TOP = 19.6
const STAGE = [1.5, 25.7, 39.2, 58.6, 31.2]
const STAGE_TOP = 32.2
const BRICKS = [[28.3, 42.8, 37.4, 71.6, 21], [-2.9, 32.5, 58, 80.9, 21], [-26.7, -2.9, 62, 80.9, 18.5], [-41.5, 1.5, 37.4, 62, 21.4]]
const LOW = [-46.3, -4, 28.4, 69, 13.6]
const CANOPY = { s0: -9.4, s1: 36.8, y: 4.1, thick: 0.4 }

/** Low wall with gongs between the two stairs to the lawn, and three light posts in the lawn. */
const GONGS = [1.6, 25.8, -17.2, -16.8]
const POSTS = [[24.7, 45], [15.4, 45], [5.4, 45]]
const front = () => frontFrame(SITES[ids[0]], FRONT_EDGE)
export const keepOut = () => [rectangle(front(), ...GONGS)]
export const lawnPosts = () => POSTS.map(([s, d]) => rectangle(front(), s - 0.2, s + 0.2, -d - 0.2, -d + 0.2))

export function build(ctx, site) {
  ctx.colliders.push({ ring: site.ring })
  const { far } = site
  const random = rng(ids[0])
  const f = front()
  const { low } = footing(site)
  const groundAt = (wall, s = wall.length / 2, d = 0.5) => {
    const [x, , z] = wall.at(s, 0, d)
    return site.ground(x, z)
  }
  const sides = ([s0, s1, p0, p1]) => {
    const ring = rectangle(f, s0, s1, p0, p1)
    return { ring, list: ring.map((_, i) => wallOf(ring, i)) }
  }
  const foot = low - 0.6

  foyer()
  hall()
  stage()
  for (const block of BRICKS) brick(block)
  concertFoyer()
  canopy()
  gongs()
  posts()

  /** Pale frame with seven tall windows, and wider panels with a relief behind it. */
  function foyer() {
    const back = sides(FOYER)
    const top = low + FOYER[4]
    back.list.forEach((wall, i) => {
      const L = wall.length
      face(ctx.plaster, wall, 0, L, foot, top - 0.4, PANEL)
      // The long sides have upright fins.
      if (i % 2 && !far) for (let s = 0.8; s < L; s += 1.6) ctx.plaster.box(wall, s - 0.13, s + 0.13, low, top - 0.5, 0, 0.5, PANEL)
      if (i) return
      for (const [a, b] of [[0.3, 4.7], [L - 4.7, L - 0.3]]) {
        diamonds(wall, a, b, low + 4.6, top - 0.9, 5, 6)
        ctx.field.add(...wall.at((a + b) / 2, low + 6, 2.2), '#ffd98c', 13, 10)
      }
    })
    flatRoof(ctx, back.ring, top - 0.4, ROOF, { rim: 0.35, over: 0.7 })

    const box = sides(FRAME)
    const head = low + FRAME[4]
    for (const wall of box.list) face(ctx.plaster, wall, 0, wall.length, foot, head - 0.3, PALE)
    flatRoof(ctx, box.ring, head - 0.3, GREY, { rim: 0.3, over: 0.35 })
    const wall = box.list[0]
    const L = wall.length
    const step = (L - 2.6) / 7
    for (let k = 0; k < 7; k++) {
      const [a, b] = [1.3 + k * step + 0.22, 1.3 + (k + 1) * step - 0.22]
      const [seed, level] = [plainSeed(random, false), random.range(0.8, 1)]
      for (const [y0, y1] of [[7.3, 12.1], [4.7, 6.8]]) {
        // Each window has two panes, so the pictures in the hall show at the size of a real one.
        const m = (a + b) / 2
        pane(ctx, wall, a, m, low + y0, low + y1, seed, level, 0.02)
        pane(ctx, wall, m, b, low + y0, low + y1, seed, level, 0.02)
        if (far) continue
        for (const s of [a, m, b]) ctx.metal.box(wall, s - 0.04, s + 0.04, low + y0, low + y1, 0, 0.1, WHITE)
        for (const y of [y0, y0 + (y1 - y0) * 0.2, y1]) ctx.metal.box(wall, a, b, low + y - 0.03, low + y + 0.03, 0, 0.08, WHITE)
      }
      if (k % 2) ctx.field.add(...wall.at((a + b) / 2, low + 9, 3), '#fff0c4', 20, 11)
    }
    // Doors in the middle of the ground floor, below the canopy.
    const g = groundAt(wall)
    face(ctx.plaster, wall, 0, L, foot, low + 4, GREY, 0.01)
    curtain(ctx, wall, { s0: L / 2 - 6.4, s1: L / 2 + 6.4, y0: g + 0.05, y1: g + 2.7, floors: 1, spandrel: 0, bay: 1.6, random, lit: 0.9, levels: [0.6, 0.9], run: 8, shelves: false, colour: DOOR, far, d: 0.04 })
    for (const s of [3.5, L / 2 - 4, L / 2 + 4, L - 3.5]) ctx.field.add(...wall.at(s, low + 3, 2.4), '#ffdcae', 9, 9)
  }

  /** Squares on their points, one inside the other, as in a woven belt. */
  function diamonds(wall, s0, s1, y0, y1, across, up, d = 0.02) {
    if (far) return
    const [w, h] = [(s1 - s0) / across / 2, (y1 - y0) / up / 2]
    const n = [wall.n[0], 0, wall.n[1]]
    for (let i = 0; i < across; i++) for (let j = 0; j < up; j++) {
      const [cs, cy] = [s0 + (2 * i + 1) * w, y0 + (2 * j + 1) * h]
      for (const [outer, inner] of [[0.98, 0.84], [0.64, 0.5], [0.3, 0]]) {
        const corner = (k, t) => wall.at(cs + [1, 0, -1, 0][k % 4] * w * t, cy + [0, 1, 0, -1][k % 4] * h * t, d)
        for (let k = 0; k < 4; k++) ctx.plaster.poly([corner(k, outer), corner(k + 1, outer), corner(k + 1, inner), corner(k, inner)], n, RELIEF)
      }
    }
  }

  /** Dark roof that is a shallow arc across the building. The name of the theatre stands on its front. */
  function hall() {
    const [s0, s1, p0, p1, spring] = HALL
    for (const wall of sides(HALL).list) face(ctx.metal, wall, 0, wall.length, low + FOYER[4] - 0.5, low + spring, ROOF)
    const parts = far ? 6 : 16
    const y = (t) => low + spring + (HALL_TOP - spring) * (1 - (2 * t - 1) ** 2)
    const at = (t, p, h = y(t)) => f.at(s0 + (s1 - s0) * t, h, -p)
    for (let k = 0; k < parts; k++) {
      const [a, b] = [k / parts, (k + 1) / parts]
      const tilt = -(y(b) - y(a)) / ((s1 - s0) / parts)
      const l = Math.hypot(1, tilt)
      ctx.snow.poly([at(a, p0 + 0.3), at(b, p0 + 0.3), at(b, p1), at(a, p1)], [(f.r[0] * tilt) / l, 1 / l, (f.r[1] * tilt) / l], SNOW)
      ctx.metal.poly([at(a, p0), at(b, p0), at(b, p0 + 0.3), at(a, p0 + 0.3)], [0, 1, 0], ROOF)
      for (const [p, sign] of [[p0, 1], [p1, -1]]) ctx.metal.poly([at(a, p, low + spring - 0.05), at(b, p, low + spring - 0.05), at(b, p), at(a, p)], [f.n[0] * sign, 0, f.n[1] * sign], ROOF)
    }
    const wall = sides(HALL).list[0]
    lettering(ctx.glow, wall, 'TEATER VANEMUINE', { s: wall.length / 2, y: low + 16.7, height: 1.25, width: 15.8, weight: 0.17, gap: 0.34, d: 0.25, depth: 0.14, colour: GOLD, sides: !far })
    ctx.field.add(...wall.at(wall.length / 2, low + 17.3, 1.6), '#ffc566', 5, 9)
  }

  /** Stage tower in orange light from below, with a flat gable. */
  function stage() {
    const { ring, list } = sides(STAGE)
    const [base, eaves] = [low + FOYER[4] - 1, low + STAGE[4] - 0.4]
    list.forEach((wall, i) => {
      const L = wall.length
      face(ctx.plaster, wall, 0, L, base, eaves, TOWER)
      ctx.metal.box(wall, 0, L, eaves - 2.2, eaves - 1.3, 0, 0.08, GREY)
      if (i === 0) {
        diamonds(wall, 0.2, L - 0.2, eaves - 8.6, eaves - 2.4, 12, 3)
        for (const t of [0.32, 0.5, 0.68]) ctx.metal.box(wall, L * t - 1.3, L * t + 1.3, eaves - 2.4, eaves - 0.8, 0, 0.14, DARK)
      }
      for (const t of i % 2 ? [0.5] : [0.08, 0.36, 0.64, 0.92]) ctx.field.add(...wall.at(L * t, low + 21.2, 2.2), '#ffa030', i ? 60 : 200, 15)
    })
    flatRoof(ctx, ring, eaves, ROOF, { rim: 0.4, over: 0.5 })
    const [s0, s1, p0, p1] = STAGE
    const m = (s0 + s1) / 2
    const [h0, h1] = [eaves + 0.38, low + STAGE_TOP]
    for (const [e, sign] of [[s0 - 0.4, -1], [s1 + 0.4, 1]]) {
      const slope = (h1 - h0) / (m - s0)
      ctx.snow.poly([f.at(e, h0, -p0 + 0.4), f.at(m, h1, -p0 + 0.4), f.at(m, h1, -p1 - 0.4), f.at(e, h0, -p1 - 0.4)], [f.r[0] * slope * sign, 1, f.r[1] * slope * sign], SNOW)
    }
    for (const [d, sign] of [[-p0 + 0.4, 1], [-p1 - 0.4, -1]]) ctx.metal.poly([f.at(s0 - 0.4, h0, d), f.at(s1 + 0.4, h0, d), f.at(m, h1, d)], [f.n[0] * sign, 0, f.n[1] * sign], ROOF)
  }

  function brick(block) {
    const { ring, list } = sides(block)
    const top = low + block[4]
    ctx.plaster.surface = surfaceValue(SURFACE.brick, 0.6)
    list.forEach((wall, i) => {
      const L = wall.length
      face(ctx.plaster, wall, 0, L, foot, top - 0.4, BRICK)
      const g = Math.max(groundAt(wall), low)
      // The side to the lawn has no windows above the ground floor.
      if (i) punched(ctx, wall, { y0: g + 5.5, y1: top - 0.4, floors: 2, bay: 4.2, width: 1.1, height: 1.7, sill: 1.6, random, lit: 0.3, colour: BRICK, far, skip: (_, k, bays) => bays > 5 && k > 1 && k < bays - 2 })
      for (const t of L > 20 ? [0.2, 0.5, 0.8] : [0.35, 0.75]) ctx.field.add(...wall.at(L * t, g + (i ? 6 : 8), 3), '#ffac62', i ? 16 : 45, 15)
    })
    ctx.plaster.surface = 0
    flatRoof(ctx, ring, top - 0.4, ROOF, { rim: 0.4, over: 0.3 })
  }

  /** Low glass foyer around the concert hall, with a restaurant on the side of the lawn. */
  function concertFoyer() {
    const { ring, list } = sides(LOW)
    const top = low + LOW[4]
    list.forEach((wall) => {
      const L = wall.length
      const g = Math.min(Math.max(groundAt(wall, 2), groundAt(wall), groundAt(wall, L - 2)), top - 5)
      face(ctx.plaster, wall, 0, L, foot, g + 0.4, GREY)
      curtain(ctx, wall, { y0: g + 0.4, y1: top - 1.4, floors: 2, spandrel: 0.08, bay: 2.4, random, lit: 0.6, levels: [0.4, 0.85], run: 5, colour: DARK, far })
      face(ctx.plaster, wall, 0, L, top - 1.4, top - 0.4, PANEL)
      for (const t of [0.2, 0.5, 0.8]) ctx.field.add(...wall.at(L * t, g + 3.4, 3.4), '#ffe2ba', 13, 13)
    })
    flatRoof(ctx, ring, top - 0.4, PANEL, { rim: 0.4, over: 0.3 })
  }

  /** Long thin roof across the whole front. Its ends reach over the stairs on both sides. */
  function canopy() {
    const { s0, s1, y, thick } = CANOPY
    const [y0, y1] = [low + y - thick, low + y]
    for (const [a, b, back] of [[s0, 0.85, -3.2], [0.85, 26.8, -5.4], [26.8, s1, -3.2]]) {
      ctx.plaster.box(f, a, b, y0, y1, back, 0.5, GREY, { back: true })
      ctx.snow.box(f, a + 0.08, b - 0.08, y1, y1 + 0.12, back, 0.4, SNOW)
    }
    for (let k = 0; k < 12; k++) {
      const s = s0 + 0.8 + ((s1 - s0 - 1.6) * k) / 11
      // The stairs on both sides stay free.
      if (Math.abs(s + 7) < 1.5 || Math.abs(s - 34.7) < 1.5) continue
      const [x, , z] = f.at(s, 0, -0.5)
      columnAt(ctx.metal, [x, Math.min(site.ground(x, z), y0) - 0.3, z], y0, 0.06, WHITE, far ? 4 : 8)
      ctx.colliders.push({ x, z, r: 0.2 })
    }
  }

  /** The gongs belong to the monument of the composer Eduard Tubin, who stands in front of them. */
  function gongs() {
    const [s0, s1, p0] = GONGS
    const d = -p0
    const levels = [0, 0.25, 0.5, 0.75, 1].map((t) => groundAt(f, s0 + (s1 - s0) * t, d + 0.6))
    const top = Math.max(...levels) + 1.7
    ctx.plaster.box(f, s0, s1, Math.min(...levels) - 1, top, -GONGS[3], d, PANEL, { back: true })
    ctx.snow.box(f, s0, s1, top, top + 0.1, -GONGS[3], d, SNOW)
    const wall = { ...f, length: f.length }
    for (let k = 0; k < 12; k++) {
      const s = s0 + 1 + ((s1 - s0 - 2) * k) / 11
      disc(ctx.metal, wall, { s, y: top - 0.85, r: 0.56, d: d + 0.14, colour: GREY, parts: far ? 8 : 20 })
      if (!far) disc(ctx.metal, wall, { s, y: top - 0.85, r: 0.16, d: d + 0.17, colour: WHITE, parts: 12 })
    }
    for (const t of [0.15, 0.5, 0.85]) ctx.field.add(...f.at(s0 + (s1 - s0) * t, top + 0.6, d + 2.6), '#ffe2b4', 7, 9)
    ctx.colliders.push({ ring: rectangle(f, ...GONGS) })
  }

  function posts() {
    for (const [s, d] of POSTS) {
      const [x, , z] = f.at(s, 0, d)
      const g = site.ground(x, z)
      columnAt(ctx.metal, [x, g - 0.2, z], g + 0.6, 0.1, WHITE, 8)
      columnAt(ctx.glow, [x, g + 0.6, z], g + 0.78, 0.09, [3, 2.1, 0.9], 8)
      ctx.field.add(x, g + 0.9, z, '#ffc26e', 5, 7)
      ctx.colliders.push({ x, z, r: 0.2 })
    }
  }
}
