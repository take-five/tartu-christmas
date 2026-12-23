import * as THREE from 'three'
import { rgb } from '../geo/MeshBuilder.js'
import { SNOW } from '../city/building.js'
import { rng } from '../random.js'
import { columnAt, face, flat, flatRoof } from './parts/building.js'
import { ribbon } from './parts/ribbon.js'
import { disc, paving } from './parts/shapes.js'
import { streetPlate } from './parts/streetPlate.js'
import { ANNEX, CANOPY, MAIN, PAVILION, ROUND, STOREY, TOWER, spot, wallBetween } from './pallas/plan.js'
import { annexBoards, domus, flags, humal, officeBoards, redBox, screen, streetSigns } from './pallas/signs.js'

// Riia 4: Pallas Art Hotel, Reval Café and the bar Humal, with offices at the corner of Kalevi street. Heights of all
// parts are from the survey data. Fronts, boards and flags are from street photos of 2019 to 2024. The upper rows of
// windows towards the yard and the second red box on the roof are guesses.
export const ids = [30224812, 226927946]

const SLAB = rgb('#343b39')
const JOINT = rgb('#23292a')
const PANEL = rgb('#8fa3b4')
const CONCRETE = rgb('#8a857a')
const RENDER = rgb('#b4bbb0')
const COLUMN = rgb('#ccd3d8')
const BAND = rgb('#33424f')
const GREY = rgb('#868b8e')
const DARK = rgb('#1c2023')
const PAVING = rgb('#6d6a66')
const GREEN = rgb('#2b3f2b')
const LIGHT = [1.2, 1.1, 0.95]

/** Heights of the front at Riia street: windows of the first floor, foot of the glass, and foot of the large plates. */
const FRONT = { sill: 5.4, head: 6.95, glass: 8.9, plates: 13.8 }

export const keepOut = ({ id }) => (id === ids[0] ? [{ ring: [[CANOPY.s0, 0], [CANOPY.s1, 0], [CANOPY.s1, CANOPY.out], [CANOPY.s0, CANOPY.out]].map(spot), height: 5 }] : [])

export function build(ctx, site) {
  if (site.id === ids[1]) return shed(ctx, site)
  const { far, ground } = site
  const random = rng(site.id)
  const low = Math.min(...site.ring.map(([x, z]) => ground(x, z))) - 0.3
  const glass = (wall, s0, s1, y0, top, look = {}) => ribbon(ctx, wall, { s0, s1, y0, top, bay: 1.7, d: 0.03, random, lit: 0.3, levels: [0.35, 0.8], run: 2, shelves: false, colour: DARK, far, ...look })
  const lines = (wall, s0, s1, y0, y1, across, up) => {
    if (far) return
    for (let s = s0 + across; s < s1 - 0.1; s += across) face(ctx.plaster, wall, s - 0.015, s + 0.015, y0, y1, JOINT, 0.012)
    for (let y = y0 + up; y < y1 - 0.1; y += up) face(ctx.plaster, wall, s0, s1, y - 0.015, y + 0.015, JOINT, 0.012)
  }

  for (const { ring, top } of [MAIN, TOWER, PAVILION, ANNEX]) {
    ctx.colliders.push({ ring: ring.map(spot) })
    flatRoof(ctx, ring.map(spot), top - 0.3, GREY, { rim: 0.3, over: 0.05 })
  }
  riia()
  kalevi()
  tower()
  cafe()
  yard()
  roundRoom()
  canopy()
  storey()

  function riia() {
    const wall = wallBetween([48.9, 0], [0, 0])
    const L = wall.length
    const plates = 12.4
    face(ctx.plaster, wall, 0, L, low, FRONT.glass, SLAB)
    lines(wall, 0, L, 1, FRONT.glass, 1.8, 0.62)
    glass(wall, 1.5, 34.5, FRONT.sill, FRONT.head, { bay: 2.75, lit: 0.6, levels: [0.5, 0.9] })
    // Large smooth plates at the top beside the tower, and glass on all other parts.
    face(ctx.plaster, wall, 0, plates, FRONT.plates, MAIN.top, PANEL)
    lines(wall, 0, plates, FRONT.plates, MAIN.top, 2.07, 1.75)
    glass(wall, 0, plates, FRONT.glass, FRONT.plates, { bay: 1.24 })
    const step = (MAIN.top - 0.3 - FRONT.glass) / 4
    for (let k = 0; k < 4; k++) glass(wall, plates, L, FRONT.glass + k * step, FRONT.glass + (k + 1) * step, { bay: 2.6, lit: 0.34 })
    face(ctx.metal, wall, plates, L, MAIN.top - 0.3, MAIN.top, COLUMN, 0.1)
    if (!far) {
      for (let y = FRONT.glass; y < MAIN.top - 0.4; y += step / 3) ctx.metal.box(wall, y < FRONT.plates ? 0 : plates, L, y - 0.02, y + 0.02, 0.03, 0.09, COLUMN)
    }
    for (let s = 0.12; s < plates; s += 2.48) ctx.metal.box(wall, s - 0.1, s + 0.1, FRONT.glass, FRONT.plates, 0.02, 0.24, COLUMN)
    for (let s = plates; s < L + 0.1; s += (L - plates) / 7) ctx.metal.box(wall, s - 0.14, s + 0.14, FRONT.glass, MAIN.top - 0.02, 0.02, 0.32, COLUMN)

    // Below the long roof: the entrance of the hotel, then shop windows.
    glass(wall, 0.4, 3.4, 0.85, 3.4, { lit: 1, levels: [0.9, 1], bay: 1 })
    glass(wall, 4.2, 15.2, 1.75, 3.45, { lit: 0.95, levels: [0.8, 1], bay: 2.2, run: 5 })
    face(ctx.plaster, wall, 3.6, 15.6, 3.45, CANOPY.under, DARK, 0.05)
    flags(ctx, wall, CANOPY.top, far)
    bay(wall, L - 14, L - 0.8)
    planters(wall)
    if (!far) streetPlate(ctx, wall, 'Riia', L - 1.2, 5.45)
  }

  /** Glass room in front of the first floor at the corner, with boards of the estate agency. */
  function bay(wall, s0, s1) {
    const [y0, y1, out] = [5.9, 8.5, 1.2]
    ctx.paint.box(wall, s0, s1, y0, y0 + 0.95, 0, out, COLUMN)
    ribbon(ctx, wall, { s0, s1, y0: y0 + 0.95, top: y1, bay: 2.2, d: out, random, lit: 0.8, levels: [0.6, 0.9], run: 6, office: true, colour: COLUMN, far })
    for (const [s, way] of [[s0, -1], [s1, 1]]) {
      ctx.metal.poly([[y0 + 0.95, 0], [y0 + 0.95, out], [y1, out], [y1 + 0.55, 0]].map(([y, d]) => wall.at(s, y, d)), [wall.r[0] * way, 0, wall.r[1] * way], BAND)
    }
    ctx.snow.poly([wall.at(s0, y1, out), wall.at(s1, y1, out), wall.at(s1, y1 + 0.55, 0), wall.at(s0, y1 + 0.55, 0)], [wall.n[0] * 0.4, 0.9, wall.n[1] * 0.4], SNOW)
    if (!far) for (let s = s0 + 1.1; s < s1; s += 2.2) domus(ctx, wall, s, y0 + 0.3, out + 0.01)
    ctx.field.add(...wall.at((s0 + s1) / 2, 7.5, 2.2), '#eaf2ff', 7, 9)
  }

  function planters(wall) {
    for (const s of [17.6, 20.4]) {
      const [x, , z] = wall.at(s, 0, 1.1)
      const h = ground(x, z)
      ctx.plaster.box(wall, s - 1.2, s + 1.2, h - 0.2, h + 0.6, 0.7, 1.5, CONCRETE, { back: true })
      if (!far) for (const e of [-0.8, 0, 0.8]) ctx.fabric.add(new THREE.IcosahedronGeometry(0.42, 1), new THREE.Matrix4().makeScale(1, 0.75, 0.9).setPosition(...wall.at(s + e, h + 0.72, 1.1)), GREEN)
      ctx.snow.box(wall, s - 1.1, s + 1.1, h + 0.6, h + 0.64, 0.8, 1.4, SNOW)
      ctx.colliders.push({ ring: [[s - 1.2, 0.7], [s + 1.2, 0.7], [s + 1.2, 1.5], [s - 1.2, 1.5]].map(([a, d]) => wall.at(a, 0, d)).map(([a, , b]) => [a, b]), y1: h + 0.6 })
    }
  }

  function kalevi() {
    const wall = wallBetween([0, 0], [0, -15.7])
    const L = wall.length
    face(ctx.plaster, wall, 0, 6, low, FRONT.glass, SLAB)
    lines(wall, 0, 6, 4, FRONT.glass, 1.5, 0.62)
    face(ctx.plaster, wall, 0, 6, FRONT.glass, MAIN.top, GREY)
    officeBoards(ctx, wall, { s0: 0.5, s1: 5.6, y0: 9.2, y1: 21.6 })
    disc(ctx.metal, wall, { s: 1.8, y: 6.2, r: 0.62, d: 0.03, colour: COLUMN, parts: 20 })
    disc(ctx.metal, wall, { s: 1.8, y: 6.2, r: 0.5, d: 0.04, colour: DARK, parts: 20 })
    // White fins from the pavement to the roof, with dark glass between them.
    face(ctx.plaster, wall, 6, L, low, 4.3, SLAB)
    const rows = 6
    for (let k = 0; k < rows; k++) glass(wall, 6, L, 4.3 + (k * (MAIN.top - 4.3)) / rows, 4.3 + ((k + 1) * (MAIN.top - 4.3)) / rows, { bay: 1.21, lit: 0.25, office: true })
    for (let k = 0; k <= 8; k++) {
      const s = 6 + ((L - 6) * k) / 8
      if (k > 2 || !k) ctx.paint.box(wall, s - 0.14, s + 0.14, 3.6, MAIN.top + 0.35, 0, 0.75, COLUMN)
      else ctx.paint.box(wall, s - 0.14, s + 0.14, 7.2, MAIN.top + 0.35, 0, 0.75, COLUMN)
    }
    ctx.paint.box(wall, 5.2, 9.4, 6.9, 7.2, 0, 2, COLUMN, { topColour: SNOW })
    glass(wall, 6.6, 8.9, 3.95, 6.6, { d: 0.06, lit: 1, levels: [0.9, 1], bay: 1.15 })
    ctx.glow.poly([[6.6, 0.8], [8.2, 0.8], [8.2, 1], [6.6, 1]].map(([s, d]) => wall.at(s, 6.88, d)), [0, -1, 0], LIGHT)
    ctx.field.add(...wall.at(7.4, 6.4, 1.6), '#ffe6c4', 13, 9)
    ctx.field.add(...wall.at(3, 14, 4), '#e8f0ff', 9, 12)

    const annex = wallBetween([0, -15.7], [0, -26])
    face(ctx.plaster, annex, 0, annex.length, low, ANNEX.top, GREY)
    lines(annex, 0, annex.length, 4, ANNEX.top, 2.05, 1.6)
    for (const y of [13, 10, 6.7]) glass(annex, 1.2, 9.6, y, y + 1.35, { bay: 1.4, office: true })
    annexBoards(ctx, annex)
  }

  /** Stair tower of ribbed concrete with the name of the hotel on top. */
  function tower() {
    const { ring: [a, b, c, d], top } = TOWER
    for (const [p, q, foot] of [[b, a, low], [c, b, PAVILION.top - 0.5], [a, d, MAIN.top - 0.5], [d, c, PAVILION.top - 0.5]]) {
      const wall = wallBetween(p, q)
      face(ctx.plaster, wall, 0, wall.length, foot, top, CONCRETE)
      if (!far) for (let s = 0.2; s < wall.length - 0.1; s += 0.42) ctx.plaster.box(wall, s, s + 0.2, Math.max(foot, CANOPY.top), top - 0.1, 0, 0.09, CONCRETE)
    }
    // A strip of glass beside the ribs lights the stairs.
    const side = wallBetween(c, b)
    for (let y = PAVILION.top + 0.3; y < top - 2; y += 2.4) glass(side, 0.4, 3, y, y + 2.4, { d: 0.11, bay: 1.3, lit: 0.8, levels: [0.3, 0.5] })
    redBox(ctx, { s0: 49, s1: 55.1, d0: -1.7, d1: -7, y0: top + 0.7, y1: 30.3 })
    ctx.metal.box(wallBetween([54, -3.5], [50, -3.5]), 0, 4, top - 0.2, top + 0.7, -1.5, 0, DARK, { back: true })
    ctx.field.add(...wallBetween(b, a).at(3, 28, 3), '#ff5a55', 7, 12)
    glass(wallBetween(b, a), 0.8, 5.4, 0.85, 3.5, { lit: 1, levels: [0.9, 1], bay: 1.15 })
  }

  /** Reval Café on the ground floor and the bar Humal above it. */
  function cafe() {
    const { top } = PAVILION
    const [front, side] = [wallBetween([67, -2.8], [55.2, -2.8]), wallBetween([67, -21.9], [67, -2.8])]
    const [floor, upper] = [0.75, 5.5]
    for (const wall of [front, side]) {
      const L = wall.length
      face(ctx.plaster, wall, 0, L, low, floor, SLAB)
      glass(wall, 0.1, L - 0.1, floor, 3.45, { bay: 1.95, lit: 1, levels: [0.85, 1], run: 6 })
      face(ctx.plaster, wall, 0, L, 3.45, upper, BAND)
      glass(wall, 0.1, L - 0.1, upper, top - 0.55, { bay: 1.45, lit: 0.85, levels: [0.4, 0.65], run: 5 })
      face(ctx.plaster, wall, 0, L, top - 0.55, top, COLUMN, 0.02)
      const count = Math.round(L / 2.9)
      for (let k = 0; k <= count; k++) ctx.paint.box(wall, (L * k) / count - 0.08, (L * k) / count + 0.08, upper, top - 0.3, 0, 0.35, COLUMN)
      if (!far) ctx.paint.box(wall, 0, L, 8.1, 8.2, 0.03, 0.12, COLUMN)
      for (let s = 2.5; s < L; s += 6) ctx.field.add(...wall.at(s, 2.9, 1.3), '#ffd29a', 14, 9)
    }
    humal(ctx, front, 1.5, top - 2.6)
    humal(ctx, side, side.length - 1.5, top - 2.6)
    // The door of the café is at the corner.
    ctx.metal.box(front, 1, 3.2, floor - 0.1, 3.4, 0, 0.12, DARK)
    glass(front, 1.15, 3.05, floor, 3.2, { d: 0.13, bay: 0.95, lit: 1, levels: [1, 1.05] })
    streetSigns(ctx, wallBetween([48.9, 0], [0, 0]), front, CANOPY)
    screen(ctx, top, far)
  }

  function yard() {
    // The annex and the café cover the lower part of these two walls.
    for (const [p, q] of [[[0, -15.7], [48.9, -15.7]], [[48.9, -15.7], [48.9, 0]]]) {
      const wall = wallBetween(p, q)
      face(ctx.plaster, wall, 0, wall.length, low, MAIN.top, RENDER)
    }
    const main = wallBetween([9.2, -15.7], [48.9, -15.7])
    const L = main.length
    for (let k = 0; k < 5; k++) for (let s = 1.6; s < L - 8; s += 4.1) glass(main, s, s + 2.7, 5.3 + k * 3.5, 6.9 + k * 3.5, { bay: 1.35, lit: 0.35 })
    for (let k = 0; k < 6; k++) glass(main, L - 4.4, L - 0.4, 1 + k * 3.55, 4.4 + k * 3.55, { bay: 1.33, lit: 0.6, levels: [0.3, 0.55] })
    if (!far) for (let i = 0; i < 2; i++) for (let k = 0; k < 5; k++) ctx.paint.box(main, L - 7.4 + i * 1.2, L - 6.5 + i * 1.2, 3.6 + k * 0.95, 4.25 + k * 0.95, 0, 0.35, COLUMN)
    const side = wallBetween([48.9, -15.7], [48.9, -27.6])
    face(ctx.plaster, side, 0, side.length, low, PAVILION.top, RENDER)
    glass(side, 3, 9.4, 3.1, 4.05, { bay: 1.07, lit: 0.6 })
    ctx.metal.box(side, 8, 9.1, ground(...spot([48.9, -24])), ground(...spot([48.9, -24])) + 2.1, 0, 0.05, COLUMN)
    ctx.field.add(...side.at(8.5, 3.6, 1), '#ffe6c4', 9, 8)
    const back = wallBetween([48.9, -27.6], [62.3, -27.6])
    face(ctx.plaster, back, 0, back.length, low, PAVILION.top, RENDER)
    glass(back, 1.5, 8.5, 2.2, 3.8, { bay: 1.4, lit: 0.6 })
    const slant = wallBetween([62.3, -27.6], [67, -21.9])
    face(ctx.plaster, slant, 0, slant.length, low, PAVILION.top, RENDER)
    for (const [p, q] of [[[0, -26], [9.2, -26]], [[9.2, -26], [9.2, -15.7]]]) {
      const wall = wallBetween(p, q)
      face(ctx.plaster, wall, 0, wall.length, low, ANNEX.top, RENDER)
      for (const y of [5.6, 9.2, 12.8]) glass(wall, 1.4, wall.length - 1.4, y, y + 1.5, { bay: 1.4 })
    }
  }

  function roundRoom() {
    const { centre, r, under, top } = ROUND
    const parts = 24
    const circle = (radius) => Array.from({ length: parts }, (_, k) => {
      const a = (2 * Math.PI * k) / parts
      return [centre[0] + Math.cos(a) * radius, centre[1] + Math.sin(a) * radius]
    })
    const [edge, room] = [circle(r), circle(r - 0.9)]
    ctx.colliders.push({ ring: edge.map(spot), y0: under })
    ctx.plaster.concave(edge.map(spot).map(([x, z]) => [x, under, z]), [0, -1, 0], GREY)
    flat(ctx.snow, edge.map(spot), under + 0.35, SNOW)
    flat(ctx.snow, circle(r - 0.6).map(spot), top, SNOW)
    ctx.plaster.concave(circle(r - 0.6).map(spot).map(([x, z]) => [x, top - 0.3, z]), [0, -1, 0], GREY)
    const roof = circle(r - 0.6)
    edge.forEach((_, k) => {
      const next = (list) => wallBetween(list[k], list[(k + 1) % parts])
      const [rim, wall, cover] = [next(edge), next(room), next(roof)]
      face(ctx.plaster, rim, 0, rim.length, under, under + 0.35, COLUMN)
      face(ctx.plaster, cover, 0, cover.length, top - 0.3, top, COLUMN)
      glass(wall, 0, wall.length, under + 0.35, top - 0.3, { d: 0, bay: 2, lit: 0.7, levels: [0.35, 0.55] })
      if (!far) for (const y of [0.4, 1.35]) ctx.metal.box(rim, 0, rim.length, under + y + 0.05, under + y + 0.1, -0.06, -0.01, COLUMN, { back: true })
      if (!far) ctx.metal.box(rim, 0, 0.05, under + 0.35, under + 1.4, -0.06, -0.01, COLUMN, { back: true })
    })
    // Slanted steel beams spread from one foot like the branches of a tree.
    const post = (from, to, radius) => {
      const [p, q] = [new THREE.Vector3(...from), new THREE.Vector3(...to)]
      const way = q.clone().sub(p)
      const turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.clone().normalize())
      ctx.metal.add(new THREE.CylinderGeometry(radius, radius, way.length(), far ? 4 : 8, 1, true), new THREE.Matrix4().makeRotationFromQuaternion(turn).setPosition(p.add(q).multiplyScalar(0.5)), GREY)
    }
    const at = ([s, d], y) => {
      const [x, z] = spot([s, d])
      return [x, y, z]
    }
    const foot = [centre[0] - 1.5, centre[1] + 0.8]
    const soil = ground(...spot(foot))
    for (let k = 0; k < 6; k++) post(at(foot, soil), at([centre[0] + Math.cos(k * 1.05) * 3.6, centre[1] + Math.sin(k * 1.05) * 3.6], under), 0.12)
    const column = [centre[0] + 4, centre[1] - 3.2]
    const [x, z] = spot(column)
    columnAt(ctx.metal, [x, ground(x, z) - 0.2, z], under, 0.14, COLUMN, far ? 5 : 10)
    ctx.colliders.push({ x, z, r: 0.16 }, { x: spot(foot)[0], z: spot(foot)[1], r: 0.6 })
    ctx.field.add(...at(centre, under - 0.4), '#ffe6c4', 8, 9)
  }

  /** The long roof hangs from the wall. It has lamps on its underside and no columns. */
  function canopy() {
    const { s0, s1, out, under, top } = CANOPY
    const wall = wallBetween([s1, 0], [s0, 0])
    const [L, tower] = [wall.length, 63.5 - 48.9]
    ctx.colliders.push({ ring: [[s0, 0], [s1, 0], [s1, out], [s0, out]].map(spot), y0: under, y1: top })
    ctx.plaster.box(wall, 0, L, under, top, 0, out, COLUMN, { topColour: SNOW })
    // The café and the tower stand further back than the hotel.
    ctx.plaster.box(wall, 0, tower, under, top, -2.8, 0, COLUMN, { topColour: SNOW, back: true })
    for (let s = 1.5; s < L; s += 3) ctx.glow.poly([[s - 0.12, 1.6], [s + 0.12, 1.6], [s + 0.12, 1.84], [s - 0.12, 1.84]].map(([a, d]) => wall.at(a, under - 0.01, d)), [0, -1, 0], [2.4, 2, 1.4])
    for (let s = 3; s < L; s += 6) ctx.field.add(...wall.at(s, under - 0.4, 1.7), '#ffe0b4', 13, 8)
    paving(ctx.plaster, wall, { s0: 0.2, s1: L - 0.2, d0: 0, d1: out - 0.2, ground, colour: PAVING, step: far ? 4 : 1.2, lift: 0.07 })
    paving(ctx.plaster, wall, { s0: 0.2, s1: tower, d0: -2.7, d1: 0, ground, colour: PAVING, step: far ? 4 : 1.2, lift: 0.07 })
  }

  /** Rooms on the roof at the corner of Kalevi street, with a second red box in front of them. */
  function storey() {
    const { ring, top } = STOREY
    const [a, b, c, d] = ring
    flatRoof(ctx, ring.map(spot), top - 0.3, GREY, { rim: 0.3, over: 0.05 })
    for (const [p, q] of [[b, a], [a, d], [d, c], [c, b]]) {
      const wall = wallBetween(p, q)
      face(ctx.plaster, wall, 0, wall.length, MAIN.top - 0.5, top, GREY)
      glass(wall, 1, wall.length - 1, MAIN.top + 0.8, top - 0.9, { bay: 1.8, lit: 0.4 })
    }
    redBox(ctx, { s0: 25, s1: 32, d0: -0.6, d1: -2.6, y0: MAIN.top + 0.35, y1: MAIN.top + 2.5 })
  }
}

/** Low house of concrete in the yard. */
function shed(ctx, { ring, ground }) {
  const level = ring.map(([x, z]) => ground(x, z))
  const top = Math.max(...level) + 2.6
  ctx.colliders.push({ ring })
  ring.forEach((p, i) => {
    const q = ring[(i + 1) % ring.length]
    const length = Math.hypot(q[0] - p[0], q[1] - p[1])
    const r = [(q[0] - p[0]) / length, (q[1] - p[1]) / length]
    const middle = ring.reduce(([x, z], [a, b]) => [x + a / 4, z + b / 4], [0, 0])
    const n = (p[0] - middle[0]) * -r[1] + (p[1] - middle[1]) * r[0] > 0 ? [-r[1], r[0]] : [r[1], -r[0]]
    const at = (s, y, d = 0) => [p[0] + r[0] * s + n[0] * d, y, p[1] + r[1] * s + n[1] * d]
    face(ctx.plaster, { at, n, r }, 0, length, Math.min(...level) - 0.3, top - 0.2, CONCRETE)
    face(ctx.metal, { at, n, r }, 0.8, length - 0.8, top - 0.9, top - 0.6, DARK, 0.02)
  })
  flatRoof(ctx, ring, top - 0.3, CONCRETE, { rim: 0.2 })
}
