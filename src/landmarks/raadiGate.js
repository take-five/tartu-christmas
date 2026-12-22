import { SNOW } from '../city/building.js'
import { moulding } from '../city/facade.js'
import { ROOF, SURFACE, surfaceValue } from '../city/wallSurfaces.js'
import { rgb, wallFrame } from '../geo/MeshBuilder.js'
import { offset } from '../geo/polygon.js'
import { lid, skirt, slope, verge } from './classic.js'
import { pierced, reveal, shifted, snowOn } from './gothic.js'
import { wallsOf } from './masonry.js'
import { columnAt, face } from './parts/building.js'
import { SERIF } from './parts/glyphs.js'
import { lettering } from './parts/lettering.js'
import { disc } from './parts/shapes.js'
import { CREAM, IRON, WHITE, leaf } from './raadiWall.js'

// Gate and gatehouse of Raadi manor on Narva mnt, after the restoration. The outlines are from the map
// and the heights are measured on photos.
export const ids = [710646]

const STONE = rgb('#8f8a80')
const TIN = rgb('#7d868c')
const COPPER = rgb('#7a4130')
const SHUTTER = rgb('#e3dfd4')
const DARK = rgb('#1d1a17')
const LAMP = [3.4, 2.8, 1.9]

const START = [1051.5, -2291.8]
const LENGTH = 12.26
const ALONG = [-0.6118, 0.791]
const STREET = [-0.791, -0.6118]
const HALF = 0.95
/** The middle third stands forward and carries the panel with the name. */
const FORWARD = 0.25
const MIDDLE = [2.95, 9.31]
const ARCH = { s: LENGTH / 2, w: 3.9, y: -0.6, h: 3.9, rise: 1.95 }
const DOORS = [1.55, LENGTH - 1.55].map((s) => ({ s, w: 1.15, y: -0.6, h: 3.9, rise: 0.575 }))
const TOP = { capital: 6.55, side: 8.5, middle: 10.05 }

/** Outline of the gatehouse roof. */
const HOUSE = [[1057.2, -2301.9], [1049.8, -2292.5], [1041.8, -2299.2], [1049.3, -2308.5]]
const PORCH = { floor: 0.35, capital: 4, frieze: 4.42, cornice: 5.05, eaves: 5.5, ridge: 7.5 }

const level = (site) => site.ground(1047.8, -2287)
const porch = offset(HOUSE, -0.35)

export const deck = (site) => ({ ring: porch, height: () => level(site) + PORCH.floor })
export const keepOut = () => {
  const wall = wallFrame(START, ALONG, STREET)
  const strip = [[-1, 5], [LENGTH + 1, 5], [LENGTH + 1, -5], [-1, -5]].map(([s, d]) => [wall.at(s, 0, d)[0], wall.at(s, 0, d)[2]])
  return [strip, offset(HOUSE, 1)]
}

export function build(ctx, site) {
  const base = level(site)
  ctx.plaster.surface = surfaceValue(SURFACE.plaster, 0.3)
  arch(ctx, site, base)
  gatehouse(ctx, site, base)
  ctx.plaster.surface = 0
}

function arch(ctx, { far }, base) {
  const middle = wallFrame(START, ALONG, STREET, base)
  const back = wallFrame([START[0] + ALONG[0] * LENGTH, START[1] + ALONG[1] * LENGTH], ALONG.map((v) => -v), STREET.map((v) => -v), base)
  const round = (o) => ({ ...o, arc: far ? 6 : 16 })
  const [m0, m1] = MIDDLE

  for (const [frame, street] of [[middle, true], [back, false]]) {
    const wall = shifted(frame, HALF)
    const forward = shifted(wall, FORWARD)
    const sides = [[0, m0, DOORS[0]], [m1, LENGTH, DOORS[1]]]
    for (const [a, b, o] of sides) {
      pierced(ctx.plaster, wall, [a, b], [-0.6, TOP.side], [round(o)], CREAM)
      reveal(ctx.plaster, wall, round(o), HALF, CREAM, { sill: false })
    }
    pierced(ctx.plaster, forward, [m0, m1], [-0.6, TOP.middle], [round(ARCH)], CREAM)
    reveal(ctx.plaster, forward, round(ARCH), HALF + FORWARD, CREAM, { sill: false })
    for (const [s, k] of [[m0, -1], [m1, 1]]) ctx.plaster.poly([wall.at(s, -0.6, 0), wall.at(s, -0.6, FORWARD), wall.at(s, TOP.middle, FORWARD), wall.at(s, TOP.middle, 0)], [wall.r[0] * k, 0, wall.r[1] * k], CREAM)

    // White bands run over all three parts.
    const bands = far ? [[7.85, 8.25, 0.25]] : [[TOP.capital, 6.75, 0.14], [6.75, 6.85, 0.2], [7.3, 7.42, 0.1], [7.85, 8.05, 0.16], [8.05, 8.25, 0.3]]
    for (const [y0, y1, d] of bands) {
      ctx.plaster.box(wall, -d, m0, y0, y1, 0, d, WHITE)
      ctx.plaster.box(wall, m1, LENGTH + d, y0, y1, 0, d, WHITE)
      ctx.plaster.box(forward, m0 - d, m1 + d, y0, y1, 0, d, WHITE)
    }
    ctx.plaster.box(forward, m0 - 0.12, m1 + 0.12, 9.72, 9.88, 0, 0.12, WHITE)
    ctx.plaster.box(forward, m0 - 0.26, m1 + 0.26, 9.88, TOP.middle, 0, 0.26, WHITE)
    snowOn(ctx, forward, m0, m1, TOP.middle, -HALF - FORWARD, 0.24)
    for (const [a, b] of sides) {
      ctx.paint.box(wall, a, b, TOP.side, TOP.side + 0.06, -HALF, 0.1, COPPER)
      snowOn(ctx, wall, a, b, TOP.side + 0.06, -HALF, 0.06)
    }

    // The panel has the name on the street side only.
    ctx.plaster.box(forward, ARCH.s - 2, ARCH.s + 2, 8.72, 9.5, 0, 0.06, WHITE)
    if (street) lettering(ctx.paint, forward, 'EESTI RAHVA MUUSEUM', { s: ARCH.s, y: 8.98, height: 0.27, width: 3.5, weight: 0.13, d: 0.062, depth: 0.012, colour: DARK, font: SERIF, sides: false })
    if (far) continue

    for (const { s } of DOORS) {
      ctx.plaster.box(wall, s - 0.75, s + 0.75, 4.82, 5.36, 0, 0.05, WHITE)
      face(ctx.plaster, wall, s - 0.66, s + 0.66, 4.91, 5.27, SHUTTER, 0.055)
    }
    const pilasters = [[wall, 0.06, 0.66], [forward, m0 + 0.05, m0 + 0.75], [forward, m1 - 0.75, m1 - 0.05], [wall, LENGTH - 0.66, LENGTH - 0.06]]
    for (const [w, a, b] of pilasters) {
      ctx.plaster.box(w, a, b, 0.45, TOP.capital, 0, 0.09, CREAM)
      ctx.plaster.box(w, a - 0.05, b + 0.05, -0.4, 0.45, 0, 0.16, WHITE)
      ctx.plaster.box(w, a - 0.04, b + 0.04, 6.3, 6.42, 0, 0.13, WHITE)
    }
    // White blocks where the arches begin. They go through the opening.
    for (const [w, o, depth] of [[forward, ARCH, HALF + FORWARD], [wall, DOORS[0], HALF], [wall, DOORS[1], HALF]]) for (const k of [-1, 1]) {
      const at = o.s + (k * o.w) / 2
      const [a, b] = k < 0 ? [at - 0.42, at + 0.07] : [at - 0.07, at + 0.42]
      ctx.plaster.box(w, a, b, 3.02, 3.16, -depth, 0.07, WHITE)
      ctx.plaster.box(w, a, b, 3.16, 3.3, -depth, 0.13, WHITE)
    }
  }

  // Both ends, and the walls of the part above the roof line.
  for (const [s, k] of [[0, -1], [LENGTH, 1]]) {
    const n = [ALONG[0] * k, ALONG[1] * k]
    const end = wallFrame([START[0] + ALONG[0] * s, START[1] + ALONG[1] * s], STREET, n, base)
    face(ctx.plaster, end, -HALF, HALF, -0.6, TOP.side, CREAM)
    for (const [y0, y1, d] of [[TOP.capital, 6.85, 0.14], [7.85, 8.25, 0.25]]) ctx.plaster.box(end, -HALF, HALF, y0, y1, 0, d, WHITE)
  }

  // The gate is open. The side doors are closed.
  for (const k of [-1, 1]) leaf(ctx, middle, { s: ARCH.s + k * (ARCH.w / 2 - 0.05), d: -HALF - 0.2, turned: true, width: 1.88, height: 2.6, far })
  for (const { s, w } of DOORS) leaf(ctx, middle, { s: s - w / 2, d: 0, width: w, height: 2.6, far })

  const street = shifted(middle, HALF + FORWARD)
  for (const s of [m0 + 0.95, m1 - 0.95]) {
    disc(ctx.glow, street, { s, y: 3.55, r: 0.15, d: 0.14, colour: LAMP, parts: 10 })
    ctx.metal.box(street, s - 0.17, s + 0.17, 3.38, 3.72, 0, 0.13, IRON)
    ctx.field.add(...street.at(s, 3.6, 0.9), '#ffd9a0', 16, 9)
  }
  // A floodlight on the ground in front, for the name.
  ctx.field.add(...middle.at(ARCH.s, 6.5, HALF + 4.5), '#ffe2b4', 26, 11)
  ctx.field.add(...middle.at(ARCH.s, 4, -HALF - 1.6), '#ffd9a0', 18, 11)

  const openings = [DOORS[0], ARCH, DOORS[1]]
  const edges = [0, ...openings.flatMap((o) => [o.s - o.w / 2, o.s + o.w / 2]), LENGTH]
  const corner = (s, d) => [middle.at(s, 0, d)[0], middle.at(s, 0, d)[2]]
  for (let k = 0; k < edges.length; k += 2) ctx.colliders.push({ ring: [corner(edges[k], -HALF - 0.1), corner(edges[k + 1], -HALF - 0.1), corner(edges[k + 1], HALF + 0.1), corner(edges[k], HALF + 0.1)] })
}

function gatehouse(ctx, { far }, base) {
  const { floor, capital, frieze, cornice, eaves, ridge } = PORCH
  const beam = offset(HOUSE, -0.45)
  const room = offset(HOUSE, -2.3)
  const y = (h) => base + h

  // Three steps around the porch.
  for (const [out, top] of [[-0.35, floor], [0, 0.2], [0.35, 0.06]]) {
    const ring = offset(HOUSE, out)
    skirt(ctx.plaster, ring, y(-0.7), ring, y(top), STONE)
    lid(out > 0.1 ? ctx.snow : ctx.plaster, ring, y(top), out > 0.1 ? SNOW : STONE)
  }

  const walls = wallsOf(beam, base)
  const line = wallsOf(offset(HOUSE, -0.8), base)
  walls.forEach((wall, i) => {
    const L = wall.length
    const out = [wall.n[0], 0, wall.n[1]]
    face(ctx.plaster, wall, 0, L, capital, frieze, WHITE)
    face(ctx.plaster, wall, 0, L, frieze, cornice, CREAM)
    if (!far) {
      ctx.plaster.box(wall, 0, L, frieze - 0.06, frieze, 0, 0.05, WHITE)
      const n = Math.round(L / 0.98)
      for (let k = 0; k < n; k++) {
        const s = ((k + 0.5) * L) / n
        for (const e of [-0.12, 0, 0.12]) ctx.plaster.box(wall, s + e - 0.045, s + e + 0.045, frieze, cornice, 0, 0.05, WHITE)
        ctx.plaster.box(wall, s - 0.18, s + 0.18, frieze - 0.13, frieze - 0.06, 0, 0.05, WHITE)
      }
    }
    // Gable with a round window.
    ctx.plaster.poly([wall.at(0, eaves), wall.at(L, eaves), wall.at(L / 2, ridge - 0.12)], out, CREAM)
    const fall = (ridge - eaves) / (L / 2 + 0.45)
    for (const s of [-0.45, L + 0.45]) verge(ctx, wall, [s, eaves - 0.28], [L / 2, ridge - 0.28], WHITE, { out: 0.45, thick: 0.27 })
    if (!far) for (const s of [1.1, L - 1.1]) verge(ctx, wall, [s, eaves + fall * 1.1 - 0.42], [L / 2, ridge - 0.5], WHITE, { out: 0.14, thick: 0.24 })
    disc(ctx.plaster, wall, { s: L / 2, y: 6.35, r: 0.42, d: 0.05, colour: WHITE, parts: far ? 8 : 20 })
    disc(ctx.metal, wall, { s: L / 2, y: 6.35, r: 0.24, d: 0.07, colour: DARK, parts: far ? 6 : 16 })

    const row = line[i]
    for (const s of [0, 1.15, row.length * 0.37, row.length * 0.64, row.length - 1.15]) column(row, s)
  })
  moulding(ctx.plaster, beam, [[0, y(cornice)], [0.12, y(cornice)], [0.15, y(cornice + 0.2)], [0.42, y(cornice + 0.26)], [0.45, y(eaves)], [0, y(eaves)]], WHITE)
  ctx.plaster.poly(beam.map(([x, z]) => [x, y(capital), z]), [0, -1, 0], CREAM)

  function column(row, s) {
    const at = row.at(s, floor)
    const top = y(capital)
    ctx.colliders.push({ x: at[0], z: at[2], r: 0.3 })
    columnAt(ctx.plaster, at, top, 0.27, WHITE, far ? 6 : 14)
    if (far) return
    // Dark lines are cheaper than real flutes and look the same at two metres.
    for (let k = 0; k < 14; k++) {
      const [c, q] = [Math.cos((k / 14) * Math.PI * 2), Math.sin((k / 14) * Math.PI * 2)]
      const strip = (e, h) => [at[0] + c * 0.274 - q * e, h, at[2] + q * 0.274 + c * e]
      ctx.plaster.poly([strip(-0.013, at[1] + 0.12), strip(0.013, at[1] + 0.12), strip(0.013, top - 0.34), strip(-0.013, top - 0.34)], [c, 0, q], FLUTE)
    }
    columnAt(ctx.plaster, [at[0], top - 0.32, at[2]], top - 0.14, 0.33, WHITE, 14)
    ctx.plaster.poly(Array.from({ length: 10 }, (_, k) => [at[0] + 0.33 * Math.cos(k * 0.628), top - 0.32, at[2] + 0.33 * Math.sin(k * 0.628)]), [0, -1, 0], WHITE)
    const block = { r: row.r, n: row.n, at: (u, h, d = 0) => [at[0] + row.r[0] * u + row.n[0] * d, h, at[2] + row.r[1] * u + row.n[1] * d] }
    ctx.plaster.box(block, -0.38, 0.38, top - 0.14, top, -0.38, 0.38, WHITE, { back: true })
  }

  // The room behind the columns. All shutters are closed.
  const rooms = wallsOf(room, base)
  rooms.forEach((wall, i) => {
    face(ctx.plaster, wall, 0, wall.length, floor, capital, CREAM)
    const park = wall.n[0] * STREET[0] + wall.n[1] * STREET[1] < -0.7
    for (const [k, s] of [0.2, 0.5, 0.8].entries()) {
      const [at, w] = [wall.length * s, 0.52]
      const door = park && k === 1
      const [y0, y1] = door ? [floor, 2.75] : [1.15, 2.95]
      ctx.plaster.box(wall, at - w - 0.17, at + w + 0.17, y0 - (door ? 0 : 0.14), y1 + 0.2, 0, 0.06, WHITE)
      if (door) face(ctx.wood, wall, at - w, at + w, y0, y1, DARK, 0.07)
      else {
        face(ctx.paint, wall, at - w, at + w, y0, y1, SHUTTER, 0.07)
        if (!far) ctx.paint.box(wall, at - 0.015, at + 0.015, y0, y1, 0.07, 0.085, FLUTE)
      }
      if (!far && !door) ctx.plaster.box(wall, at - w - 0.26, at + w + 0.26, y1 + 0.3, y1 + 0.42, 0, 0.16, WHITE)
    }
    if (i % 2) return
    ctx.field.add(...wall.at(wall.length / 2, 3.2, 0.6), '#ffd9a0', 9, 9)
    ctx.glow.box(wall, wall.length / 2 - 0.12, wall.length / 2 + 0.12, 3.86, 3.97, 0.5, 0.74, LAMP, { back: true })
  })
  ctx.colliders.push({ ring: room })

  // Four gables of one height meet in the middle.
  ctx.roof.surface = surfaceValue(ROOF.tin, 0.4)
  const eave = offset(HOUSE, 0.02)
  const c = [0, 1].map((k) => eave.reduce((sum, p) => sum + p[k], 0) / 4)
  eave.forEach((p, i) => {
    const q = eave[(i + 1) % 4]
    const m = [(p[0] + q[0]) / 2, y(ridge), (p[1] + q[1]) / 2]
    for (const e of [p, q]) slope(ctx.roof, [[e[0], y(eaves), e[1]], m, [c[0], y(ridge), c[1]]], TIN)
  })
  const [r, n] = [walls[0].r, walls[0].n]
  for (const [s, d, top, w] of [[-1.2, 0.4, 9.2, 1.9], [2.2, -0.6, 8.6, 1.5]]) {
    const frame = wallFrame([c[0] + r[0] * s + n[0] * d, c[1] + r[1] * s + n[1] * d], r, n, base)
    ctx.plaster.box(frame, -w / 2, w / 2, ridge - 0.9, top, -0.35, 0.35, CREAM, { back: true })
    ctx.plaster.box(frame, -w / 2 - 0.14, w / 2 + 0.14, top - 0.3, top, -0.49, 0.49, WHITE, { back: true })
    snowOn(ctx, frame, -w / 2 - 0.12, w / 2 + 0.12, top, -0.47, 0.47)
  }
}

const FLUTE = rgb('#a9a596')
