import * as THREE from 'three'
import { rgb } from '../geo/MeshBuilder.js'
import { SNOW } from '../city/building.js'
import { wallOf } from '../city/facade.js'
import { rng } from '../random.js'
import { curtain, face, flat, footing } from './parts/building.js'
import { lettering } from './parts/lettering.js'
import { RIVER_SERIF } from './parts/riverGlyphs.js'
import { deckBoards } from './parts/summerCafe.js'

// TOKO resto & baar at Vabaduse pst 1c/1. Of the pavilions on this bank it is the only one that is open all year
// (visittartu.com), so its rooms are lit. The white boards and the signs are from photos, and the roof terrace with
// its steel frame is from aerial photos. The sails of the frame are put away in winter.
export const ids = [745369672]
const [ROOF, TOP, FRAME] = [3.3, 4.5, 5.9]
/** Glass bays towards the river, along the wall. */
const BAYS = [[1.4, 4.4], [5.6, 8.6], [9.8, 12.8]]

const WHITE = rgb('#d6d4ce')
const BOARD = rgb('#e8e6e0')
const DARK = rgb('#2a2927')
const DECK = rgb('#b9b5ab')
const STONE = rgb('#8e8b85')
const STRIP = [1.8, 0.85, 0.28]

export const keepOut = (site) => {
  const [x, z] = bedOf(site)
  return [Array.from({ length: 10 }, (_, k) => [x + Math.cos((k / 10) * Math.PI * 2) * BED, z + Math.sin((k / 10) * Math.PI * 2) * BED])]
}
/** Round flower bed at the end towards the market hall. */
const BED = 1.5
const bedOf = (site) => {
  const [x, , z] = wallOf(site.ring, 2).at(4, 0, 3.2)
  return [x, z]
}

export function build(ctx, site) {
  const { ring, far, ground } = site
  ctx.colliders.push({ ring })
  const random = rng(ids[0])
  const { low } = footing(site)
  // The bank rises behind the house, and its floor is at the level of the promenade.
  const base = low + 0.2
  const walls = ring.map((_, i) => wallOf(ring, i))
  const [, river, end, back] = walls
  walls.forEach((wall) => {
    face(ctx.plaster, wall, 0, wall.length, low - 0.3, base + ROOF, WHITE)
    boards(wall)
    ctx.paint.box(wall, 0, wall.length, base + ROOF - 0.1, base + ROOF + 0.05, 0, 0.05, BOARD)
    ctx.metal.box(wall, 0, wall.length, base + TOP - 0.08, base + TOP - 0.02, -0.06, -0.01, BOARD, { back: true })
  })
  flat(ctx.snow, ring, base + ROOF + 0.06, SNOW)
  for (const [s0, s1] of BAYS) glazing(river, s0, s1)
  glazing(back, 6, 9)
  frame()
  signs()

  deckBoards(ctx, river, { s0: 0, s1: river.length, d0: 0.08, d1: 1.05, ground, colour: DECK, snow: 0 })
  deckBoards(ctx, back, { s0: 1, s1: back.length - 1, d0: 0.08, d1: 2.4, ground, colour: DECK, snow: 0.3 })
  bed()

  function glazing(wall, s0, s1) {
    curtain(ctx, wall, { s0, s1, y0: base + 0.15, y1: base + 2.6, floors: 1, spandrel: 0, bay: 1.5, random, lit: 1, levels: [0.7, 0.95], colour: DARK, far, d: 0.03, shelves: false })
    ctx.field.add(...wall.at((s0 + s1) / 2, base + 1.7, 1.6), '#ffc27a', 9, 8)
  }

  /** Upright white boards at uneven distances. Some of them carry a strip of warm light. */
  function boards(wall) {
    const step = far ? 3 : 1
    let k = 0
    for (let s = 0.12; s < wall.length - 0.1; k++) {
      const open = wall === river && BAYS.some(([a, b]) => s > a - 0.1 && s < b + 0.1) || wall === back && s > 5.9 && s < 9.1
      const lit = k % 7 === 3 && !open
      const w = far ? 0.1 : 0.045
      if (k % step === 0 || lit) {
        ctx.paint.box(wall, s - w, s + w, open ? base + 2.7 : low - 0.3, base + TOP, 0.03, 0.12, BOARD, { back: true })
      }
      if (lit) ctx.glow.box(wall, s + w + 0.015, s + w + 0.055, base + 0.3, base + TOP - 0.1, 0.03, 0.1, STRIP, { back: true })
      s += 0.2 + random() * 0.28
    }
    ctx.field.add(...wall.at(wall.length / 2, base + 2.4, 1), '#ffa557', 6, 7)
  }

  function frame() {
    const post = (wall, s, y0, y1) => ctx.metal.box(wall, s - 0.04, s + 0.04, y0, y1, -0.3, -0.22, BOARD, { back: true })
    for (const wall of [river, back]) {
      for (let k = 0; k <= 4; k++) post(wall, 0.3 + ((wall.length - 0.6) * k) / 4, base + ROOF, base + FRAME)
      ctx.metal.box(wall, 0.3, wall.length - 0.3, base + FRAME - 0.08, base + FRAME, -0.3, -0.22, BOARD, { back: true })
    }
    for (const wall of [walls[0], end]) ctx.metal.box(wall, 0.3, wall.length - 0.3, base + FRAME - 0.08, base + FRAME, -0.3, -0.22, BOARD, { back: true })
  }

  function signs() {
    const name = { weight: 0.12, d: 0.14, depth: 0.05, colour: DARK, font: RIVER_SERIF, sides: !far }
    // The boards stop behind the names, so a plain panel carries the letters.
    ctx.plaster.box(end, 1.6, 6.4, base + 1.35, base + 3, 0.1, 0.14, WHITE)
    lettering(ctx.paint, end, 'TOKO', { ...name, s: 4, y: base + 2, height: 0.75 })
    lettering(ctx.paint, end, 'RESTO & BAAR', { ...name, s: 4, y: base + 1.55, height: 0.24, sides: false })
    const s = river.length - 2.9
    ctx.plaster.box(river, s - 1.7, s + 1.7, base + 1.55, base + 2.55, 0.1, 0.14, WHITE)
    lettering(ctx.paint, river, 'TOKO', { ...name, s, y: base + 1.75, height: 0.6 })
    for (const [wall, at] of [[end, 4], [river, s]]) ctx.field.add(...wall.at(at, base + 3, 1.3), '#ffe0b8', 8, 6)
  }

  function bed() {
    const [x, z] = bedOf(site)
    const y = ground(x, z)
    ctx.plaster.add(new THREE.CylinderGeometry(BED, BED, 0.9, far ? 8 : 20, 1, true), new THREE.Matrix4().makeTranslation(x, y, z), STONE)
    ctx.snow.add(new THREE.SphereGeometry(BED, far ? 8 : 20, 3, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.Matrix4().makeScale(1, 0.2, 1).setPosition(x, y + 0.43, z), SNOW)
    ctx.colliders.push({ x, z, r: BED })
  }
}
