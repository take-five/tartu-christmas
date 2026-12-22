import { SURFACE, ROOF, surfaceValue } from '../city/wallSurfaces.js'
import { faceNormal } from '../city/building.js'
import { rgb } from '../geo/MeshBuilder.js'
import { edge } from '../geo/polygon.js'
import { rng } from '../random.js'
import { SNOW, axisFrame, bars, buttress, finial, inset, lowest, plain, saddleRoof } from './masonry.js'
import { plainSeed } from './parts/building.js'
import { ahead, corbels, eightSpire, eightWalls, gablet, pyramid, sidesOf } from './parts/church.js'
import { disc } from './parts/shapes.js'
import { steps } from './parts/span.js'

/** Peetri kirik from 1884, red brick with a tower front to the south-west and four corner turrets. No photo shows the end with the choir, so that side is a guess. */
export const ids = [712913]

const BRICK = rgb('#cf8866')
const DEEP = rgb('#a86a4e')
const SHADOW = rgb('#3a1d17')
const TIN = rgb('#37302f')
/** Tin on the steps of the buttresses, with some snow. */
const CAP = rgb('#7f8693')
const CREAM = rgb('#cbbd8c')
const GREEN = rgb('#8d8a5c')
const STONE = rgb('#8b857c')
const CLOCK = rgb('#1d2422')
const GOLD = rgb('#e0b050')
const IRON = rgb('#23272a')

// Metres along the church from the front of the tower, and to the left of its axis. Heights come from the
// laser scan, and the parts of the walls from photos.
const TOWER = { s0: 0, s1: 8.6, half: 4.3, top: 29.9, drum: 35.6, r: 3.95, tip: 52 }
const NAVE = { s0: 4.2, s1: 36.4, half: 13.9, eave: 14.2, ridge: 20.2 }
const TURRETS = [[6, 10.4], [6, -10.4], [33.4, 10.4], [33.4, -10.4]]
const TURRET = { r: 3.6, foot: 9.4, eave: 18, tip: 30 }
const CHOIR = { s1: 42.4, half: 4.4, low: 8.3, eave: 13 }
/** Fence along the street with its gates, from the map. */
const FENCE = [[[326, -1090.4], [320, -1094.5]], [[328.5, -1088.8], [342.5, -1079.6], [358.8, -1107]], [[360.6, -1110.2], [390.3, -1161.8]], [[392.6, -1165.5], [398.5, -1174.5]]]

export function build(ctx, site) {
  ctx.colliders.push({ ring: site.ring })
  const near = !site.far
  const base = 10.9
  const frame = axisFrame([344.44, -1119.65], [0.503, -0.864], base)
  const c = { ctx, near, site, random: rng(site.id), base, low: lowest(site) - base, frame, ...sidesOf(frame) }
  ctx.plaster.surface = surfaceValue(SURFACE.brick, 0.35)
  ctx.roof.surface = surfaceValue(ROOF.tin, 0.5)
  tower(c)
  nave(c)
  for (const [s, d] of TURRETS) turret(c, s, d)
  stairRooms(c)
  choir(c)
  fence(c)
  ctx.plaster.surface = 0
  ctx.roof.surface = 0
  floodlights(c)
}

/** Pointed window. All windows of the church show the same lit hall. */
function pointed({ ctx, near, random }, wall, s, y, w, h, { light = random.range(0.4, 0.62), columns = 2, low = 0.75, rows = Math.round(h / 0.8) } = {}) {
  const o = { s, y, w, h, kind: 'pointed', low }
  inset(ctx, wall, o, { light, rim: DEEP, width: Math.min(0.3, w * 0.2), depth: 0.16, seed: plainSeed(random, false), near })
  if (near) {
    bars(ctx, wall, o, CREAM, columns, rows, 0.07)
    ctx.paint.box(wall, s - w / 2 - 0.2, s + w / 2 + 0.2, y - 0.16, y - 0.02, 0, 0.3, TIN, { topColour: SNOW })
  }
  return o
}

const slot = ({ ctx, near }, wall, s, y, w, h, fill, kind = 'flat') => inset(ctx, wall, { s, y, w, h, kind, low: 0.75 }, { fill, rim: DEEP, width: 0.12, depth: 0.08, near })

/** Projecting course of brick with a tin cover that carries snow. */
function ledge({ ctx, near }, wall, s0, s1, y, d = 0.28, h = 0.4) {
  if (!near) return
  ctx.plaster.box(wall, s0, s1, y - h, y, 0, d, DEEP, { topColour: SNOW })
}

function tower(c) {
  const { ctx, near, low, random, front, back, left, right, frame, base } = c
  const { s0, s1, half, top, drum, r, tip } = TOWER
  const walls = [[ahead(front, -s0), -half, half], [ahead(back, s1), -half, half], [ahead(left, half), s0, s1], [ahead(right, half), -s1, -s0]]
  walls.forEach(([wall, a, b], i) => {
    const m = (a + b) / 2
    const foot = i === 1 ? 14 : low
    plain(ctx.plaster, wall, a, b, foot, top, BRICK)
    // Three lancets. Boards close the outer ones, and the bells are behind the middle one.
    for (const [ds, y, h, fill] of [[-2.05, 22.6, 3.9, CREAM], [0, 22.6, 3.9, SHADOW], [2.05, 22.6, 3.9, CREAM]]) {
      inset(ctx, wall, { s: m + ds, y, w: 0.95, h, kind: 'round' }, { fill, rim: DEEP, width: 0.2, depth: 0.14, near })
      if (near && !ds) for (let k = 0; k < 10; k++) ctx.paint.box(wall, m - 0.44, m + 0.44, 22.8 + k * 0.38, 22.88 + k * 0.38, 0.03, 0.1, CREAM)
    }
    if (near) {
      for (const ds of [-2.05, 0, 2.05]) corbels(ctx.plaster, wall, m + ds - 0.8, m + ds + 0.8, 27.7, 0.75, 0.53, SHADOW)
      ledge(c, wall, a, b, top, 0.25)
      ledge(c, wall, a, b, 21.2, 0.45, 0.6)
      corbels(ctx.plaster, wall, a + 1.4, b - 1.4, 20.1, 0.4, 0.5, DEEP)
    }
    if (i !== 1) for (const ds of [-2.3, 2.3]) for (const e of [-0.42, 0.42]) slot(c, wall, m + ds + e, 15.6, 0.42, 1.9, e * ds > 0 ? SHADOW : DEEP)
    // The roof slopes back from the square to the drum.
    const lip = [wall.at(a, top, 0.2), wall.at(b, top, 0.2), wall.at(m + 1.6, top + 1.5, -0.65), wall.at(m - 1.6, top + 1.5, -0.65)]
    ctx.paint.poly(lip, faceNormal(lip), TIN)
  })
  // Piers on the corners get thinner in steps and end in a pinnacle.
  for (const s of [s0 + 0.55, s1 - 0.55]) for (const side of [-1, 1]) {
    const d = side * (half - 0.55)
    const outer = side > 0 ? left : right
    const along = side > 0 ? s : -s
    const wall = ahead(outer, half)
    ctx.plaster.box(frame, s - 0.8, s + 0.8, top - 9, top + 1.4, d - 0.8, d + 0.8, BRICK, { back: true })
    for (const w of near ? [ahead(front, -s + 0.8), ahead(back, s + 0.8), ahead(outer, half + 0.25)] : []) {
      const at = w.n === outer.n ? along : w.n === front.n ? d : -d
      gablet(ctx, w, at, 1.6, top + 1.4, 0.9, { colour: BRICK, roof: TIN, depth: 0.02, back: 0.7, over: 0.1 })
      slot(c, w, at, top - 1.6, 0.5, 1.6, SHADOW)
    }
    pyramid(ctx.paint, frame, s, d, 0.85, top + 1.6, 4.4, TIN)
    if (s > 4) continue
    buttress(ctx, wall, along, 1.5, low, near ? [[7.6, 1.1], [14.6, 0.75], [19.4, 0.4]] : [[14.6, 0.9]], BRICK, CAP)
    buttress(ctx, ahead(front, -s0), side * (half - 0.65), 1.6, low, near ? [[7.6, 1.5], [14.6, 1.0], [19.4, 0.5]] : [[14.6, 1.2]], BRICK, CAP)
  }
  eightWalls(frame, (s0 + s1) / 2, 0, r).forEach((wall, i) => {
    const m = wall.length / 2
    plain(ctx.plaster, wall, 0, wall.length, top + 0.4, drum, BRICK)
    if (i % 2) pointed(c, wall, m, 32.1, 0.95, 1.5, { light: 0.25 })
    if (near) corbels(ctx.plaster, wall, 0.1, wall.length - 0.1, drum - 0.55, 0.4, 0.45, SHADOW)
    if (near) ctx.plaster.box(wall, -0.1, wall.length + 0.1, drum - 0.12, drum + 0.1, 0, 0.22, DEEP)
    gablet(ctx, wall, m, wall.length, drum + 0.1, 3.9, { colour: BRICK, roof: TIN, depth: 0.16, back: 2.6 })
    if (near) for (const ds of [-0.62, 0, 0.62]) slot(c, ahead(wall, 0.16), m + ds, drum + 0.4, 0.26, ds ? 0.9 : 1.7, SHADOW)
  })
  eightSpire(ctx.paint, frame, (s0 + s1) / 2, 0, r + 0.1, drum + 0.1, tip, TIN)
  const [x, , z] = frame.at((s0 + s1) / 2, 0, 0)
  finial(ctx, x, base + tip - 0.3, z, 0.55, 3.4, Math.atan2(front.n[0], front.n[1]))

  // West front: a deep arch with the large window above the door.
  const face = ahead(front, -s0)
  for (let k = 0; k < (near ? 4 : 1); k++) inset(ctx, face, { s: 0, y: 5.5, w: 5.9 - k * 0.5, h: 4.4 + k * 0.1, kind: 'pointed', low: 0.9 }, { fill: k % 2 ? BRICK : DEEP, rim: k % 2 ? DEEP : BRICK, width: 0.18, depth: 0.42 - k * 0.09, lift: 0.03 + k * 0.03, near })
  rose(c, ahead(face, 0.14))
  ledge(c, face, -2.7, 2.7, 5.5, 0.4)
  corbels(ctx.plaster, face, -2.6, 2.6, 4.4, 0.45, 0.45, SHADOW)
  inset(ctx, face, { s: 0, y: 0.35, w: 2.7, h: 2.5 }, { fill: GREEN, builder: ctx.wood, rim: DEEP, width: 0.25, depth: 0.2, near })
  if (near) {
    ctx.paint.box(face, -0.03, 0.03, 0.35, 2.85, 0.03, 0.08, IRON)
    for (let k = 0; k < 3; k++) ctx.plaster.box(face, -2 - k * 0.3, 2 + k * 0.3, low, 0.3 - k * 0.16, 0, 1.2 + k * 0.35, STONE, { topColour: SNOW })
    corbels(ctx.plaster, face, -2.2, 2.2, 14.9, 1.0, 0.72, SHADOW)
  }
  // The clock is the only one of the tower that a photo shows.
  ctx.plaster.box(face, -1.6, 1.6, 16.6, 20.8, 0, 0.18, BRICK)
  disc(ctx.paint, face, { s: 0, y: 18.6, r: 1.25, d: 0.22, colour: CLOCK, parts: near ? 24 : 10 })
  if (!near) return
  disc(ctx.metal, face, { s: 0, y: 18.6, r: 1.27, inner: 1.18, d: 0.24, colour: GOLD })
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2
    const at = (q, w) => face.at(Math.cos(a) * q - Math.sin(a) * w, 18.6 + Math.sin(a) * q + Math.cos(a) * w, 0.24)
    ctx.glow.poly([at(0.88, -0.045), at(1.1, -0.045), at(1.1, 0.045), at(0.88, 0.045)], [face.n[0], 0, face.n[1]], GOLD)
  }
  // The hands show ten to five, when the dusk is blue. `s` grows to the left of a person who looks at the clock.
  for (const [hours, length] of [[4.83, 0.62], [10, 0.95]]) {
    const turn = Math.PI / 2 + (hours / 12) * Math.PI * 2
    const at = (q, w) => face.at(Math.cos(turn) * q - Math.sin(turn) * w, 18.6 + Math.sin(turn) * q + Math.cos(turn) * w, 0.26)
    ctx.glow.poly([at(-0.1, -0.05), at(length, -0.03), at(length, 0.03), at(-0.1, 0.05)], [face.n[0], 0, face.n[1]], GOLD)
  }
}

/** Window of the west front with four lights and a rose of glass. */
function rose(c, wall) {
  const { ctx, near, random } = c
  const o = { s: 0, y: 6.1, w: 3.9, h: 3.9, kind: 'pointed', low: 0.85 }
  inset(ctx, wall, o, { light: 0.72, rim: CREAM, width: 0.12, depth: 0.06, seed: plainSeed(random, false), near })
  if (!near) return
  const line = ahead(wall, 0.05)
  bars(ctx, wall, { ...o, kind: 'flat', h: 3.4 }, CREAM, 9, 5, 0.04)
  bars(ctx, line, { ...o, kind: 'flat', h: 3.9 }, CREAM, 4, 1, 0.13)
  for (const k of [-1.5, -0.5, 0.5, 1.5]) disc(ctx.paint, wall, { s: k * 0.97, y: 10, r: 0.5, inner: 0.38, from: 0, to: 180, d: 0.08, colour: CREAM, parts: 16 })
  disc(ctx.paint, wall, { s: 0, y: 11.35, r: 1.0, inner: 0.86, d: 0.08, colour: CREAM, parts: 24 })
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2
    disc(ctx.paint, wall, { s: Math.cos(a) * 0.55, y: 11.35 + Math.sin(a) * 0.55, r: 0.3, inner: 0.22, d: 0.09, colour: CREAM, parts: 10 })
  }
}

function nave(c) {
  const { ctx, near, low, left, right, back, front, frame } = c
  const { s0, s1, half, eave, ridge } = NAVE
  const [a, b, count] = [9.2, 30.4, 6]
  const bay = (b - a) / count
  for (const [side, flip] of [[left, 1], [right, -1]]) {
    const wall = ahead(side, half)
    const span = (p, q) => (flip > 0 ? [p, q] : [-q, -p])
    plain(ctx.plaster, wall, ...span(s0, s1), low, eave, BRICK)
    plain(ctx.plaster, wall, ...span(s0, s1), low, 1.2, STONE, 0.05)
    ledge(c, wall, ...span(a, b), 1.4, 0.12, 0.2)
    ledge(c, wall, ...span(a, b), eave, 0.35, 0.5)
    if (near) corbels(ctx.plaster, wall, ...span(a, b), eave - 1, 0.45, 0.55, SHADOW)
    for (let k = 0; k < count; k++) {
      const m = flip * (a + (k + 0.5) * bay)
      const o = pointed(c, wall, m, 9.7, 1.9, 1.5, { columns: 2, rows: 2 })
      if (near) disc(ctx.paint, wall, { s: m, y: o.y + o.h + 0.35, r: 0.42, inner: 0.33, d: 0.07, colour: CREAM, parts: 12 })
      for (const e of [-0.55, 0.55]) {
        for (const [y, w, h] of [[6, 0.72, 2.3], [2.3, 0.5, 1.9]]) {
          const p = { s: m + e, y, w, h }
          inset(ctx, wall, p, { light: y > 5 ? 0.45 : 0.2, rim: DEEP, width: 0.12, depth: 0.1, seed: plainSeed(c.random, false), near })
          if (near) bars(ctx, wall, p, CREAM, 2, 3, 0.05)
        }
      }
    }
    for (let k = 0; k <= count; k++) {
      const m = flip * (a + k * bay)
      buttress(ctx, wall, m, 0.95, low, near ? [[5.4, 0.95], [11.8, 0.55]] : [[11.8, 0.7]], BRICK, CAP)
      ctx.plaster.box(wall, m - 0.55, m + 0.55, eave - 0.2, eave + 1.5, -0.75, 0.2, BRICK, { back: true })
      gablet(ctx, wall, m, 1.1, eave + 1.5, 0.55, { colour: BRICK, roof: TIN, depth: 0.2, back: 0.75, over: 0.08 })
    }
  }
  saddleRoof(ctx.roof, back, 0, half * 2 + 0.5, eave + 0.1, ridge - eave, s0 + 0.3, s1, TIN)
  // Both ends have a gable with steps of brick under the edge of the roof.
  for (const [wall, end] of [[ahead(front, -s0), -s0], [ahead(back, s1), s1]]) {
    ctx.plaster.poly([wall.at(-half, low), wall.at(half, low), wall.at(half, eave + 0.3), wall.at(0, ridge + 0.5), wall.at(-half, eave + 0.3)], [wall.n[0], 0, wall.n[1]], BRICK)
    for (const side of [-1, 1]) {
      const edgeOf = (t, y) => wall.at(side * half * (1 - t), eave + 0.3 + (ridge + 0.2 - eave) * t + y, 0)
      const [p, q] = [edgeOf(0, 0), edgeOf(1, 0)]
      const inner = (v) => [v[0] - wall.n[0] * 0.6, v[1], v[2] - wall.n[1] * 0.6]
      ctx.snow.poly([p, q, inner(q), inner(p)], [0, 1, 0], SNOW)
      ctx.plaster.poly([inner(p), inner(q), wall.at(0, ridge - 0.4, -0.6), wall.at(side * half, eave - 0.6, -0.6)], [-wall.n[0], 0, -wall.n[1]], BRICK)
      if (!near) continue
      for (let k = 0; k < 7; k++) {
        const x = side * (half - 1 - k * 1.25)
        if (Math.abs(x) < (end < 0 ? 5 : 1)) continue
        const y = eave + 0.3 + ((ridge + 0.2 - eave) * (half - Math.abs(x))) / half
        ctx.plaster.box(wall, x - 0.62, x + 0.62, y - 0.95, y - 0.55, 0, 0.14, DEEP)
      }
      if (end < 0) for (const x of [5.9, 6.6, 7.3]) slot(c, wall, side * x, eave - 0.5, 0.36, x === 6.6 ? 2 : 1.5, SHADOW)
    }
  }
  const front0 = ahead(front, -s0)
  for (const side of [-1, 1]) pointed(c, front0, side * 6.7, 9.6, 1.0, 1.7)
}

/** Octagonal turret with a round-looking foot, small gables and a tall spire. */
function turret(c, s, d) {
  const { ctx, near, low, frame, base, front } = c
  const { r, foot, eave, tip } = TURRET
  for (const wall of eightWalls(frame, s, d, r + 0.55)) {
    plain(ctx.plaster, wall, 0, wall.length, low, foot - 2.2, BRICK)
    const slope = [wall.at(0, foot - 2.2, 0.1), wall.at(wall.length, foot - 2.2, 0.1), wall.at(wall.length - 0.2, foot - 1.7, -0.5), wall.at(0.2, foot - 1.7, -0.5)]
    ctx.paint.poly(slope, faceNormal(slope), TIN)
  }
  eightWalls(frame, s, d, r).forEach((wall, i) => {
    const m = wall.length / 2
    plain(ctx.plaster, wall, 0, wall.length, foot - 2.4, eave, BRICK)
    const [x, , z] = wall.at(m, 0, 0.5)
    // Walls that face the church have no windows.
    const outside = !insideNave(c, x, z)
    if (outside) pointed(c, wall, m, foot + 0.2, 1.0, 2.0)
    if (outside && near) {
      ledge(c, wall, 0, wall.length, foot - 0.4, 0.16, 0.25)
      ledge(c, wall, 0, wall.length, 14.4, 0.3, 0.35)
    }
    if (near) for (const e of [-0.75, 0, 0.75]) slot(c, wall, m + e, 15, 0.36, 1.2, e || i % 2 ? DEEP : SHADOW, 'pointed')
    if (near) corbels(ctx.plaster, wall, 0.1, wall.length - 0.1, eave - 0.6, 0.4, 0.45, SHADOW)
    if (near) ctx.plaster.box(wall, -0.1, wall.length + 0.1, eave - 0.15, eave + 0.05, 0, 0.22, DEEP)
    gablet(ctx, wall, m, wall.length, eave + 0.05, 1.7, { colour: BRICK, roof: TIN, depth: 0.16, back: 1.6 })
  })
  eightSpire(ctx.paint, frame, s, d, r + 0.1, eave + 0.1, tip, TIN)
  const [x, , z] = frame.at(s, 0, d)
  finial(ctx, x, base + tip - 0.25, z, 0.32, 1.9, Math.atan2(front.n[0], front.n[1]))
}

function insideNave({ frame }, x, z) {
  const [ox, , oz] = frame.at(0, 0, 0)
  const [s, d] = [(x - ox) * frame.r[0] + (z - oz) * frame.r[1], (x - ox) * frame.n[0] + (z - oz) * frame.n[1]]
  return s > NAVE.s0 && s < NAVE.s1 && Math.abs(d) < NAVE.half
}

/** Low rooms with the stairs, on both sides of the tower. */
function stairRooms(c) {
  const { ctx, near, low, front, left, right } = c
  const wall = ahead(front, 0.3)
  for (const side of [-1, 1]) {
    const [a, b] = side < 0 ? [-9.8, -4.3] : [4.3, 9.8]
    plain(ctx.plaster, wall, a, b, low, 7.6, BRICK)
    const outer = ahead(side > 0 ? left : right, 9.8)
    plain(ctx.plaster, outer, ...(side > 0 ? [-0.3, 4.3] : [-4.3, 0.3]), low, 7.6, BRICK)
    const roof = [wall.at(a - 0.2, 7.7, 0.2), wall.at(b + 0.2, 7.7, 0.2), wall.at(b + 0.2, 9.3, -4.6), wall.at(a - 0.2, 9.3, -4.6)]
    ctx.roof.poly(roof, faceNormal(roof), TIN)
    const m = (a + b) / 2 + side * 0.4
    pointed(c, wall, m, 1.7, 0.95, 1.5, { light: 0.35 })
    if (!near) continue
    inset(ctx, wall, { s: m, y: 1.2, w: 2.2, h: 2.4, kind: 'pointed', low: 0.75 }, { fill: BRICK, rim: DEEP, width: 0.2, depth: 0.12, lift: 0.01 })
    ledge(c, wall, a, b, 5.6, 0.2, 0.25)
    corbels(ctx.plaster, wall, a + 0.2, b - 0.2, 6.2, 0.9, 0.55, SHADOW)
    ledge(c, wall, a, b, 7.6, 0.25, 0.3)
    ctx.plaster.box(wall, side * 9.6 - 0.45, side * 9.6 + 0.45, low, 9, -0.6, 0.3, BRICK)
    gablet(ctx, wall, side * 9.6, 0.9, 9, 0.8, { colour: BRICK, roof: TIN, depth: 0.3, back: 0.6, over: 0.1 })
  }
}

/** The end with the altar. Its outline and heights are measured, and its windows are a guess. */
function choir(c) {
  const { ctx, near, low, frame, back, left, right } = c
  const { s1, half, low: height, eave } = CHOIR
  const s0 = NAVE.s1
  for (const side of [left, right]) {
    const flip = side === left ? 1 : -1
    const span = (a, b) => (flip > 0 ? [a, b] : [-b, -a])
    plain(ctx.plaster, ahead(side, 8.3), ...span(s0, 41.2), low, height, BRICK)
    pointed(c, ahead(side, 8.3), flip * (s0 + 2.4), 3, 1.0, 2.2, { light: 0.3 })
  }
  const end = ahead(back, 41.2)
  plain(ctx.plaster, end, -8.3, 8.3, low, height, BRICK)
  for (const d of [-6.4, 6.4]) pointed(c, end, d, 3, 1.0, 2.2, { light: 0.3 })
  const roof = (d) => [end.at(d, height, 0.2), end.at(Math.sign(d) * half, height + 1, 0.2), end.at(Math.sign(d) * half, height + 1, -4.9), end.at(d, height, -4.9)]
  for (const d of [-8.5, 8.5]) {
    const points = roof(d)
    ctx.roof.poly(points, faceNormal(points), TIN)
  }
  // The apse has five sides, which are the outer sides of an octagon.
  const r = half / Math.cos(Math.PI / 8)
  const middle = s1 - half
  for (const wall of eightWalls(frame, middle, 0, r)) {
    if (wall.n[0] * frame.r[0] + wall.n[1] * frame.r[1] < -0.1) continue
    plain(ctx.plaster, wall, 0, wall.length, low, eave, BRICK)
    pointed(c, wall, wall.length / 2, 5.4, 1.7, 4.2, { light: 0.6, columns: 3 })
    ledge(c, wall, 0, wall.length, eave, 0.3)
    if (near) corbels(ctx.plaster, wall, 0.1, wall.length - 0.1, eave - 0.95, 0.4, 0.5, SHADOW)
    buttress(ctx, wall, 0.1, 0.9, low, near ? [[4, 0.8], [10, 0.5]] : [[10, 0.6]], BRICK, CAP)
    const slope = [wall.at(-0.1, eave, 0.3), wall.at(wall.length + 0.1, eave, 0.3), frame.at(middle, eave + 2.4, 0)]
    ctx.roof.poly(slope, faceNormal(slope), TIN)
  }
  for (const side of [left, right]) {
    const flip = side === left ? 1 : -1
    const wall = ahead(side, half)
    plain(ctx.plaster, wall, ...(flip > 0 ? [s0, middle] : [-middle, -s0]), low, eave, BRICK)
    const slope = [wall.at(flip * s0, eave, 0.3), wall.at(flip * (middle + 1.8), eave, 0.3), frame.at(middle, eave + 2.4, 0), frame.at(s0, eave + 2.4, 0)]
    ctx.roof.poly(slope, faceNormal(slope), TIN)
  }
}

/** Brick posts with an iron fence between them. */
function fence({ ctx, near, site }) {
  for (const line of FENCE) line.slice(1).forEach((end, i) => {
    const e = edge([line[i], end], 0)
    const wall = { r: e.dir, n: e.normal, at: (s, y, d = 0) => [e.a[0] + e.dir[0] * s + e.normal[0] * d, y, e.a[1] + e.dir[1] * s + e.normal[1] * d] }
    const count = Math.max(1, Math.round(e.length / 3.6))
    const soil = (s) => {
      const [x, , z] = wall.at(s, 0)
      return site.ground(x, z)
    }
    ctx.colliders.push({ from: e.a, to: end, r: 0.25 })
    const spots = steps(0, e.length, count)
    spots.forEach((s, k) => {
      const y = soil(s)
      ctx.plaster.box(wall, s - 0.32, s + 0.32, y - 0.4, y + 1.6, -0.32, 0.32, DEEP, { back: true })
      if (near) pyramid(ctx.snow, { at: (a, h, d) => wall.at(a, h, d) }, s, 0, 0.4, y + 1.6, 0.4, SNOW)
      if (!k) return
      const [p, y0] = [spots[k - 1], soil(spots[k - 1])]
      const strip = (low, high, builder, colour, d) => {
        for (const n of [-1, 1]) builder.poly([wall.at(p, y0 + low, d * n), wall.at(s, y + low, d * n), wall.at(s, y + high, d * n), wall.at(p, y0 + high, d * n)], [wall.n[0] * n, 0, wall.n[1] * n], colour)
      }
      strip(-0.4, 0.35, ctx.plaster, STONE, 0.12)
      for (const h of near ? [0.5, 1.25] : [1.25]) strip(h, h + 0.05, ctx.metal, IRON, 0.02)
      if (near) for (let u = p + 0.45; u < s - 0.35; u += 0.17) {
        const h = y0 + ((y - y0) * (u - p)) / (s - p)
        for (const n of [-1, 1]) ctx.metal.poly([wall.at(u - 0.012, h + 0.35, 0), wall.at(u + 0.012, h + 0.35, 0), wall.at(u + 0.012, h + 1.35, 0), wall.at(u - 0.012, h + 1.35, 0)], [wall.n[0] * n, 0, wall.n[1] * n], IRON)
      }
    })
  })
}

/** Warm lamps in the grass around the church. The strongest ones light the tower. No evening photo was found, so they are a guess. */
function floodlights({ ctx, front, left, right, back }) {
  const add = (wall, s, y, d, power, radius = 13) => ctx.field.add(...wall.at(s, y, d), '#ffbd80', power, radius)
  for (const [y, power] of [[2.5, 16], [10, 17], [19, 20], [27, 22]]) add(front, 0, y, 4.5, power)
  for (const side of [left, right]) {
    const flip = side === left ? 1 : -1
    for (const y of [20, 27, 36]) add(side, flip * 4.3, y + 1, y > 30 ? 6.5 : 8.6, 17)
    for (const s of [5, 12, 19, 26, 34]) add(side, flip * s, 3.5, 17.4, 13)
    for (const s of [6, 33]) add(side, flip * s, 13, 17, 12)
  }
  add(front, 0, 37, 1.5, 14)
  for (const s of [-8, 0, 8]) add(back, s, 3.5, 46, 10)
  add(front, 0, 3.6, 1.6, 5, 8)
}
