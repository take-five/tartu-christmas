import { SNOW } from '../city/building.js'
import { rgb, wallFrame } from '../geo/MeshBuilder.js'
import { railing } from '../landmarks/parts/railing.js'
import { board, entrySigns, exitSigns, portal, stripedBar, warning } from './signs.js'
import { WALL } from './Ramp.js'

const CONCRETE = rgb('#a8a498')
const JOINT = rgb('#79766d')
const CAP = rgb('#b5b1a6')
const FLOOR = rgb('#8b8a87')
const SLOT = rgb('#2b2c2d')
const CEILING = rgb('#c2bfb6')
const SHUTTER = rgb('#8f959b')
const GROOVE = rgb('#4d5257')
const IRON = rgb('#1d2023')
const ORANGE = rgb('#ea9340')
const TUBE = [2.6, 2.6, 2.4]

/** Height of the wall above the ground beside it. */
const KERB = 0.18
const STEEL = rgb('#8d9298')
const YELLOW = rgb('#cfa52f')
/** Below the roof of Kaubamaja there is no snow. The orange wall on the street side is as high as a railing. */
const UNDER_ROOF = { inside: YELLOW, light: '#ffe9b0', roofed: true, parapet: { side: 1, from: 0.6, height: 1, colour: ORANGE }, rails: {} }
const LOOKS = {
  kvartal: { inside: CONCRETE, light: '#fff1d8', rails: { left: true, right: true }, style: { post: 0.03, posts: 1.6, top: 1, rails: [[0.1, 0.03], [1.02, 0.045]], bars: 0.3, colour: IRON } },
  kaubamaja: { inside: YELLOW, light: '#ffe9b0', parapet: { side: -1, from: 2, height: 1, colour: ORANGE }, rails: { right: true }, style: { post: 0.035, posts: 2, top: 1, rails: [[0.4, 0.04], [0.72, 0.04], [1.04, 0.06]], colour: STEEL } },
  'kaubamaja-exit': { ...UNDER_ROOF, style: { post: 0.03, posts: 1.6, top: 1, rails: [[0.1, 0.03], [1.02, 0.045]], bars: 0.12, colour: rgb('#c9cdd0') } },
  'kaubamaja-entry': { ...UNDER_ROOF, style: { post: 0.035, posts: 2, top: 1, rails: [[0.4, 0.04], [0.72, 0.04], [1.04, 0.06]], colour: STEEL } },
}
/** A railing starts where the ramp is this deep. */
const DEEP = 0.45

const up = [0, 1, 0]

/** Entrance of an underground car park: the ramp between its walls, and a lit room that ends at a closed door. */
export function addCarPark(ctx, { id, ramp, against, column }, near) {
  const { half, mouth, length, clear } = ramp
  const look = LOOKS[id]
  const point = (s, d, y) => {
    const { x, z } = ramp.at(s, d)
    return [x, y, z]
  }
  const floor = (s) => ramp.at(s).floor
  const land = (s, side) => ramp.at(s, side).land
  const ceiling = floor(mouth) + clear
  /** Direction down the ramp at a place, and to the right of it. */
  const frameAt = (s) => {
    const [a, b] = [ramp.at(Math.max(0, s - 0.05)), ramp.at(Math.min(length, s + 0.05))]
    const l = Math.hypot(b.x - a.x, b.z - a.z)
    const dir = [(b.x - a.x) / l, (b.z - a.z) / l]
    return { dir, right: [-dir[1], dir[0]] }
  }
  /** A wall across the ramp that looks up to the street. Its positions are 0 in the middle and positive on the right. */
  const facing = (s) => {
    const { dir, right } = frameAt(s)
    const { x, z } = ramp.at(s)
    return wallFrame([x, z], right, dir.map((v) => -v))
  }
  const pieces = (s0, s1) => {
    const all = ramp.stations(s0, s1)
    return all.slice(1).map((b, i) => [all[i], b])
  }

  ground()
  for (const side of [-1, 1]) {
    openWall(side)
    for (const [a, b] of pieces(mouth, length)) wallFace(side, a, b, () => ceiling, look.inside)
  }
  room()
  front()
  lamp(mouth * 0.55)
  colliders()
  if (id === 'kvartal') portal(ctx, facing(0.6), { half, base: floor(0.6), near })
  else if (id === 'kaubamaja-exit') wayOut()
  else {
    board(ctx, facing(mouth), { s: 0, y: land(mouth, 1) + 0.42, width: 3.4, height: 0.75, d: 0.02, near })
    if (id === 'kaubamaja-entry') entrySigns(ctx, ...onColumn())
    else streetBoard()
  }

  function ground() {
    // The first strip goes a little over the street, so that no gap shows between them.
    for (const [a, b] of [[-0.3, 0], ...pieces(0, length)]) {
      const y = (s) => (s < 0 ? floor(0) + 0.015 : floor(s))
      ctx.plaster.poly([point(a, -half - 0.02, y(a)), point(a, half + 0.02, y(a)), point(b, half + 0.02, y(b)), point(b, -half - 0.02, y(b))], up, FLOOR)
    }
    // Drain in front of the opening.
    const [a, b] = [mouth - 0.6, mouth - 0.48]
    ctx.plaster.poly([[a, -half], [a, half], [b, half], [b, -half]].map(([s, d]) => point(s, d, floor(s) + 0.008)), up, SLOT)
  }

  function wallFace(side, a, b, top, colour, { d = half, low = (s) => floor(s) - 0.1, out = -1, builder = ctx.plaster } = {}) {
    const { right } = frameAt((a + b) / 2)
    builder.poly([point(a, side * d, low(a)), point(b, side * d, low(b)), point(b, side * d, top(b)), point(a, side * d, top(a))], [right[0] * side * out, 0, right[1] * side * out], colour)
  }

  function openWall(side) {
    const outer = half + WALL
    const top = (s) => land(s, side) + KERB
    const parapet = side === look.parapet?.side && look.parapet
    for (const [a, b] of pieces(0, mouth)) {
      wallFace(side, a, b, top, CONCRETE)
      cover(side, a, b, top, ctx.plaster, CAP)
      if (side === against) continue
      wallFace(side, a, b, top, CAP, { d: outer, low: (s) => land(s, side) - 0.6, out: 1 })
      if (!parapet) cover(side, a, b, (s) => top(s) + 0.05, ctx.snow, SNOW, 0.03)
    }
    cap(side, 0, land(0, side) - 0.3, top(0), CAP)
    // The concrete was cast between boards, and their joints are visible.
    if (near) for (let s = 1.2; s < mouth; s += 1.2) wallFace(side, s, s + 0.02, (v) => top(v) - 0.03, JOINT, { d: half - 0.008 })
    if (parapet) {
      const high = (s) => land(s, side) + parapet.height
      for (const [a, b] of pieces(parapet.from, mouth)) {
        for (const [d, out] of [[half, -1], [outer, 1]]) wallFace(side, a, b, high, parapet.colour, { d, out, low: top })
        if (look.roofed) cover(side, a, b, high, ctx.plaster, parapet.colour)
        else cover(side, a, b, (s) => high(s) + 0.05, ctx.snow, SNOW, -0.02)
      }
      cap(side, parapet.from, top(parapet.from), high(parapet.from), parapet.colour)
    }
    if (!look.rails[side < 0 ? 'left' : 'right']) return
    const from = ramp.stations(0, mouth).find((s) => land(s, side) - floor(s) > DEEP)
    for (const [a, b] of pieces(from, mouth)) {
      const [p, q] = [ramp.at(a, side * (half + WALL / 2)), ramp.at(b, side * (half + WALL / 2))]
      const l = Math.hypot(q.x - p.x, q.z - p.z)
      const dir = [(q.x - p.x) / l, (q.z - p.z) / l]
      railing(ctx, wallFrame([p.x, p.z], dir, [-dir[1], dir[0]]), { s0: 0, s1: l, d: 0, height: (s) => top(a + ((b - a) * s) / l), ...look.style, far: !near })
    }
  }

  /** Flat top of a side wall. */
  function cover(side, a, b, top, builder, colour, less = 0) {
    const [d0, d1] = [side * (half + less), side * (half + WALL - less)]
    builder.poly([point(a, d0, top(a)), point(b, d0, top(b)), point(b, d1, top(b)), point(a, d1, top(a))], up, colour)
  }

  /** The end of a side wall that looks to the street. */
  function cap(side, s, y0, y1, colour) {
    const { dir } = frameAt(s)
    const [d0, d1] = [side * half, side * (half + WALL)]
    ctx.plaster.poly([point(s, d0, y0), point(s, d1, y0), point(s, d1, y1), point(s, d0, y1)], [-dir[0], 0, -dir[1]], colour)
  }

  /** The room behind the opening. */
  function room() {
    for (const [a, b] of pieces(mouth, length)) ctx.plaster.poly([point(a, -half, ceiling), point(a, half, ceiling), point(b, half, ceiling), point(b, -half, ceiling)], [0, -1, 0], CEILING)
    const end = facing(length)
    const low = floor(length)
    ctx.metal.poly([end.at(-half, low, 0), end.at(half, low, 0), end.at(half, ceiling, 0), end.at(-half, ceiling, 0)], [end.n[0], 0, end.n[1]], SHUTTER)
    for (let y = low + 0.12; y < ceiling - 0.35 && near; y += 0.12) ctx.metal.box(end, -half + 0.12, half - 0.12, y, y + 0.015, 0, 0.012, GROOVE)
    // The box with the rolled up door, and its two rails.
    ctx.metal.box(end, -half, half, ceiling - 0.3, ceiling, 0, 0.35, GROOVE)
    for (const side of [-1, 1]) ctx.metal.box(end, side < 0 ? -half : half - 0.12, side < 0 ? -half + 0.12 : half, low, ceiling - 0.3, 0, 0.1, GROOVE)
    for (const share of [0.3, 0.72]) {
      const s = mouth + (length - mouth) * share
      const frame = facing(s)
      ctx.glow.box(frame, -0.7, 0.7, ceiling - 0.07, ceiling - 0.02, -0.06, 0.06, TUBE, { back: true })
      ctx.field.add(...frame.at(0, ceiling - 0.25, 0), look.light, 9, 7)
    }
  }

  /** Small lamp on the wall, because the lamps of the street do not reach the floor of the ramp. */
  function lamp(s) {
    const { right } = frameAt(s)
    const { x, z, land: soil } = ramp.at(s, half)
    const wall = wallFrame([x, z], [right[1], -right[0]], right.map((v) => -v))
    const y = soil - 0.12
    ctx.metal.box(wall, -0.2, 0.2, y - 0.02, y + 0.12, 0, 0.09, IRON)
    ctx.glow.box(wall, -0.17, 0.17, y - 0.05, y - 0.02, 0.01, 0.08, TUBE)
    ctx.field.add(...wall.at(0, y + 0.1, 0.8), look.light, 7, 8)
  }

  /** The wall above the opening. */
  function front() {
    const frame = facing(mouth)
    const outer = half + WALL
    const top = (d) => land(mouth, d) + KERB
    const high = Math.max(top(-1), top(1)) + (look.parapet ? 0.25 : 0)
    ctx.plaster.box(frame, -outer, outer, ceiling, high, -WALL, 0, CONCRETE, { back: true })
    if (!look.roofed) ctx.snow.box(frame, -outer + 0.03, outer - 0.03, high, high + 0.05, -WALL + 0.03, -0.03, SNOW, { back: true })
    for (const side of [-1, 1]) if (top(side) < high) {
      const [a, b] = side < 0 ? [-outer, -half] : [half, outer]
      ctx.plaster.box(frame, a, b, top(side) - 0.8, high, -WALL, 0, CONCRETE, { back: true })
    }
    railing(ctx, frame, { s0: -outer + 0.05, s1: outer - 0.05, d: -WALL / 2, height: () => high, ...look.style, far: !near })
    stripedBar(ctx, frame, { width: 2 * half - 0.5, y: floor(mouth) + Math.min(2.05, clear - 0.15), d: 0.12, hang: ceiling })
    ctx.field.add(...frame.at(0, ceiling + 0.3, 1.4), look.light, 8, 8)
  }

  /** The side of a column that drivers on Uueturu see first, with the height of the ground there. */
  function onColumn() {
    const { dir, right } = frameAt(column[0])
    const { x, z } = ramp.at(...column)
    return [wallFrame([x, z], right.map((v) => -v), dir), { y: land(Math.max(0, column[0]), 1), d: 0.4 }]
  }

  /** Low wall behind the top of the ramp, where cars turn to the street. */
  function wayOut() {
    exitSigns(ctx, ...onColumn())
    const { dir, right } = frameAt(0)
    const { x, z, floor: y } = ramp.at(-6)
    const wall = wallFrame([x, z], right.map((v) => -v), dir)
    const [s0, s1] = [-2.05, half + WALL]
    ctx.plaster.box(wall, s0, s1, y - 0.6, y + 0.8, -WALL, 0, ORANGE, { back: true })
    warning(ctx, wall, { y: y + 0.36, d: 0.02 })
    const [a, b] = [wall.at(s0, 0, -WALL / 2), wall.at(s1, 0, -WALL / 2)]
    ctx.colliders.push({ from: [a[0], a[2]], to: [b[0], b[2]], r: WALL / 2 })
  }

  /** The large board stands on the pavement beside the street. */
  function streetBoard() {
    const [s, d] = [8, -half - 1.9]
    const frame = facing(s)
    const base = land(s, -1)
    board(ctx, frame, { s: d, y: base + 2.4, width: 2.9, height: 1.5, d: -0.12, near })
    for (const post of [d - 1.1, d + 1.1]) {
      ctx.metal.box(frame, post - 0.05, post + 0.05, base - 0.3, base + 2.4, -0.1, 0, IRON, { back: true })
      const [x, , z] = frame.at(post, 0, 0)
      ctx.colliders.push({ x, z, r: 0.08 })
    }
    ctx.field.add(...frame.at(d, base + 3.2, 1.6), '#ffe9c8', 7, 7)
  }

  function colliders() {
    const roof = Math.min(land(mouth, -1), land(mouth, 1), land(length, -1), land(length, 1)) - 0.8
    const line = (p, q, limits = {}) => ctx.colliders.push({ from: [p.x, p.z], to: [q.x, q.z], r: WALL / 2, ...limits })
    const middle = half + WALL / 2
    for (const side of [-middle, middle]) {
      for (const [a, b] of pieces(0, mouth)) line(ramp.at(a, side), ramp.at(b, side))
      // People walk over the tunnel.
      for (const [a, b] of pieces(mouth, length)) line(ramp.at(a, side), ramp.at(b, side), { y1: roof })
    }
    line(ramp.at(length - 0.1, -half), ramp.at(length - 0.1, half), { y1: roof })
    line(ramp.at(mouth + WALL / 2, -half), ramp.at(mouth + WALL / 2, half), { y0: roof })
  }
}
