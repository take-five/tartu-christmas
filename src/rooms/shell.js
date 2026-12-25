import { rgb, wallFrame } from '../geo/MeshBuilder.js'
import { edge } from '../geo/polygon.js'
import { splitAt } from '../passages/cut.js'
import { COVER } from './covers.js'
import { drawFurniture } from './furniture.js'
import { drawLamp, lampHeight } from './lamps.js'
import { GLASS } from './front.js'
import { shadeFurniture, shadeWalls } from './shade.js'
import { sheet } from './sheet.js'
import { drawVault } from './vault.js'
import { heightOf, leafPanes, leavesOf } from './leaf.js'
import { PANES } from '../city/facade/windows.js'

const DADO = 1
/** Corners of the walls are this far from each other, in metres, and those of the floor half as far, because shade.js makes each one darker or lighter. */
const NET = 0.4
const UP = [0, 1, 0]
const DOWN = [0, -1, 0]

const lift = ([x, z], y) => [x, y, z]

/** The inner side of the walls, with the doorways and windows open. */
function walls(builder, room, y0, y1) {
  const { into } = room.frame
  room.ring.forEach((_, i) => {
    const { a, length, dir, normal } = edge(room.ring, i)
    const at = (s, y) => [a[0] + dir[0] * s, y, a[1] + dir[1] * s]
    const inwards = [-normal[0], 0, -normal[1]]
    const isBack = into[0] * normal[0] + into[1] * normal[1] > 0.99
    const own = (isBack && room.colours.back) || room.colours.wall
    const [wall, dado] = [own, room.colours.dado ?? own].map(rgb)
    const split = y0 + (room.colours.dado === null ? 0 : DADO)
    const holes = room.openings.filter(({ sides }) => sides[0].in.i === i).map(({ sides, y, h }) => {
      const [s0, s1] = sides.map((s) => s.in.t * length).sort((p, q) => p - q)
      return { s0, s1, y0: y0 + y, y1: y0 + y + h }
    })
    const piece = (s0, s1, from, to) => {
      for (const [low, high, colour] of [[from, Math.min(to, split), dado], [Math.max(from, split), to, wall]]) {
        const [w, h] = [s1 - s0, high - low]
        if (h > 0.001) sheet(builder, Math.ceil(w / NET), Math.ceil(h / NET), { at: (i, j) => at(s0 + w * i, low + h * j), uv: (i, j) => [s0 + w * i, low + h * j - y0], n: inwards }, colour)
      }
    }
    for (const { s0, s1, hole } of splitAt(length, holes)) {
      if (!hole) piece(s0, s1, y0, y1)
      else for (const [from, to] of [[y0, hole.y0], [hole.y1, y1]]) piece(s0, s1, from, to)
    }
  })
}

/** The sides of a doorway or window, from the street to the room. */
export function reveal(builder, room, { sides: [left, right], frame: { right: r }, y, h, door }, floor) {
  const colour = rgb(room.colours.frame)
  const [low, high] = [floor + y, floor + y + h]
  for (const [side, sign] of [[left, 1], [right, -1]]) {
    builder.poly([lift(side.out, low), lift(side.in.at, low), lift(side.in.at, high), lift(side.out, high)], [r[0] * sign, 0, r[1] * sign], colour)
  }
  const level = (height, n, c) => builder.poly([left.out, right.out, right.in.at, left.in.at].map((p) => lift(p, height)), n, c)
  level(high, DOWN, colour)
  level(low, UP, door ? rgb(room.colours.floor) : colour)
}

/** The floor. Only one with four straight sides has a net, and the boards go along the front wall. */
function ground(builder, room, floor) {
  const [us, vs] = [0, 1].map((k) => [...new Set(room.plan.map((p) => p[k]))].sort((a, b) => a - b))
  const colour = rgb(room.colours.floor)
  if (room.plan.length !== 4 || us.length !== 2 || vs.length !== 2) return builder.concave(room.ring.map((p) => lift(p, floor)), UP, colour)
  const place = (i, j) => [us[0] + (us[1] - us[0]) * i, vs[0] + (vs[1] - vs[0]) * j]
  const [columns, rows] = [us, vs].map(([from, to]) => Math.ceil((to - from) / (NET / 2)))
  sheet(builder, columns, rows, { at: (i, j) => lift(room.frame.at(...place(i, j)), floor), uv: (i, j) => place(i, j).reverse(), n: UP }, colour)
}

/** How high the opening above stairs is, in metres. */
const WELL = 2.4
/** A ceiling with an opening at the right wall above stairs, `well` of the room: from `u0` to the wall and from `v0` to `v1`. The way above goes on towards the street up to `front`, out of sight. */
function ceilingWithWell(builder, room, top) {
  const { u0, v0, v1, front } = room.well
  const [us, vs] = [0, 1].map((k) => room.plan.map((p) => p[k]))
  const [left, right, street, back] = [Math.min(...us), Math.max(...us), Math.min(...vs), Math.max(...vs)]
  const at = ([u, v], y) => lift(room.frame.at(u, v), y)
  builder.concave([[left, street], [right, street], [right, v0], [u0, v0], [u0, v1], [right, v1], [right, back], [left, back]].map((p) => at(p, top)), DOWN, rgb(room.colours.ceiling))
  const { right: r, into } = room.frame
  const side = (a, b, [x, z]) => {
    const wide = Math.hypot(b[0] - a[0], b[1] - a[1])
    builder.poly([at(a, top), at(b, top), at(b, top + WELL), at(a, top + WELL)], [x, 0, z], rgb(room.colours.wall), [[0, 0], [wide, 0], [wide, WELL], [0, WELL]])
  }
  side([u0, front], [u0, v1], r)
  side([right, front], [right, v1], r.map((v) => -v))
  side([u0, front], [right, front], into)
  side([u0, v1], [right, v1], into.map((v) => -v))
  builder.poly([[u0, front], [right, front], [right, v1], [u0, v1]].map((p) => at(p, top + WELL)), DOWN, rgb(room.colours.ceiling))
}

/** The room as one mesh: floor, walls, ceiling, furniture and lamps. `floor` is the height of the floor. */
export function drawShell(builder, room, floor) {
  const top = floor + room.height
  // The computed light has all shadows, and these take longer than all else here. The player would see a pause.
  const isShaded = !builder.models
  builder.surface = COVER[room.flooring ?? 'plain']
  ground(builder, room, floor)
  builder.surface = COVER[room.walls ?? 'plain']
  walls(builder, room, floor, top)
  if (room.vault) drawVault(builder, room, floor)
  else if (room.well) ceilingWithWell(builder, room, top)
  else builder.concave(room.ring.map((p) => lift(p, top)), DOWN, rgb(room.colours.ceiling))
  if (isShaded) shadeWalls(builder, room, floor)
  builder.surface = COVER.plain
  for (const opening of room.openings) reveal(builder, room, opening, floor)
  const start = builder.position.length / 3
  drawFurniture(builder, room, floor)
  if (isShaded) shadeFurniture(builder, room, floor, start)
  for (const lamp of room.lamps) drawLamp(builder, room.stand(lamp.at, lamp.turn ?? 0, floor), lampHeight(room, lamp), lamp.shade, room.height)
}

const pane = (builder, f, [s0, s1, y0, y1]) => builder.poly([f.at(s0, y0), f.at(s1, y0), f.at(s1, y1), f.at(s0, y1)], [f.n[0], 0, f.n[1]], [1, 1, 1])

/** The clear glass of the windows and above the doors, and the inner side of its bars. The tile has the outer side. */
export function drawPanes(builder, glass, room, floor, openings = room.openings) {
  const colour = rgb(room.colours.bars ?? room.colours.frame)
  for (const { door, frame, u, w, y, h, panes, transom = h, colour: own } of openings) {
    const at = frame.at(u - w / 2, GLASS)
    const f = wallFrame(at, frame.right, frame.into.map((v) => -v), floor + y)
    const bar = (s0, s1, y0, y1, c = colour, front = 0) => builder.box(f, s0, s1, y0, y1, -0.04, front, c, { back: true })
    if (door) {
      if (transom === h) continue
      // The posts and the bar of the closed front end 7 cm in front of the glass.
      for (const [s0, s1, y0, y1] of [[0, w, transom, transom + 0.07], [0, w, h - 0.07, h], [0, 0.07, transom, h], [w - 0.07, w, transom, h], [w / 2 - 0.045, w / 2 + 0.045, transom, h]]) bar(s0, s1, y0, y1, rgb(own), 0.075)
      pane(glass, f, [0, w, transom, h])
      continue
    }
    pane(glass, f, [0, w, 0, h])
    if (!panes) continue
    for (const [s0, s1, y0, y1] of [[0, 0.07, 0, h], [w - 0.07, w, 0, h], [0, w, 0, 0.085], [0, w, h - 0.07, h]]) bar(s0, s1, y0, y1)
    for (const p of PANES[panes].posts) bar(w * p - 0.045, w * p + 0.045, 0, h)
    for (const p of PANES[panes].rails) bar(0, w, h * p - 0.035, h * p + 0.035)
  }
}

/** One leaf of a door, with its hinge at x = 0. x goes to the right and z to the street. `glass` gets its pane. */
export function drawLeaf(wood, glass, door, k) {
  const [s0, s1] = leavesOf(door)[k]
  const [a, b, y0, y1] = leafPanes(door)[k].map((v, i) => (i < 2 ? v - s0 : v))
  const w = s1 - s0
  const h = heightOf(door)
  // The second leaf of a double door has its hinge on the right.
  const left = door.double && k ? -w : 0
  const f = { r: [1, 0], n: [0, 1], at: (s, y, d = 0) => [left + s, y, d] }
  const colour = rgb(door.colour)
  const frame = [[0, a, 0, h], [b, w, 0, h], [a, b, 0, y0], [a, b, y1, h]]
  for (const [from, to, low, high] of door.solid ? [[0, w, 0, h]] : frame) wood.box(f, from, to, low, high, -0.025, 0.025, colour, { back: true })
  if (!door.slides && !(door.double && k)) for (const d of [[0.025, 0.07], [-0.07, -0.025]]) wood.box(f, w - 0.09, w - 0.05, 0.95, 1.15, ...d, rgb('#b9a26a'), { back: true })
  if (!door.solid) return pane(glass, f, [a, b, y0, y1])
  // The same raised fields as those of the closed door, see city/facade/doors.js.
  for (const [low, high] of [[0.08, 0.36], [0.41, 0.52], [0.57, 0.94]]) for (const d of [[0.025, 0.045], [-0.045, -0.025]]) wood.box(f, 0.13, w - 0.13, h * low, h * high, ...d, colour.map((c) => c * 0.72), { back: true })
}
