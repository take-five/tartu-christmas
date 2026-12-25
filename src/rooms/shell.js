import * as THREE from 'three'
import { rgb, wallFrame } from '../geo/MeshBuilder.js'
import { edge } from '../geo/polygon.js'
import { splitAt } from '../passages/cut.js'
import { drawFurniture } from './furniture.js'
import { GLASS } from './front.js'
import { heightOf, leafPanes, leavesOf } from './leaf.js'
import { PANES } from '../city/facade/windows.js'

/** Kinds of surface for the shader in material.js. */
export const COVER = { plain: 0, boards: 1, tiles: 2 }
const DADO = 1
/** Colours above 1 are light, as in the tiles far away. */
const BULB = [5, 3.8, 2.4]
const PAPER = [1.75, 1.5, 1.15]
const CORD = rgb('#1c1a18')
const BRASS = rgb('#b08a45')
const UP = [0, 1, 0]
const DOWN = [0, -1, 0]

const lift = ([x, z], y) => [x, y, z]

/** The inner side of the walls, with the doorways and windows open. */
function walls(builder, room, y0, y1) {
  const [wall, dado] = [room.colours.wall, room.colours.dado ?? room.colours.wall].map(rgb)
  room.ring.forEach((_, i) => {
    const { a, length, dir, normal } = edge(room.ring, i)
    const at = (s, y) => [a[0] + dir[0] * s, y, a[1] + dir[1] * s]
    const inwards = [-normal[0], 0, -normal[1]]
    const holes = room.openings.filter(({ sides }) => sides[0].in.i === i).map(({ sides, y, h }) => {
      const [s0, s1] = sides.map((s) => s.in.t * length).sort((p, q) => p - q)
      return { s0, s1, y0: y0 + y, y1: y0 + y + h }
    })
    const piece = (s0, s1, from, to) => {
      for (const [low, high, colour] of [[from, Math.min(to, y0 + DADO), dado], [Math.max(from, y0 + DADO), to, wall]]) {
        if (high - low > 0.001) builder.poly([at(s0, low), at(s1, low), at(s1, high), at(s0, high)], inwards, colour)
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

/** The room as one mesh: floor, walls, ceiling, furniture and lamps. `floor` is the height of the floor. */
export function drawShell(builder, room, floor) {
  const top = floor + room.height
  builder.surface = COVER[room.flooring ?? 'plain']
  builder.concave(room.ring.map((p) => lift(p, floor)), UP, rgb(room.colours.floor))
  builder.surface = COVER.plain
  builder.concave(room.ring.map((p) => lift(p, top)), DOWN, rgb(room.colours.ceiling))
  walls(builder, room, floor, top)
  for (const opening of room.openings) reveal(builder, room, opening, floor)
  drawFurniture(builder, room, floor)
  for (const lamp of room.lamps) {
    const f = room.stand(lamp.at, 0, floor)
    const y = lampHeight(room, lamp)
    builder.box(f, -0.008, 0.008, y + 0.1, room.height, -0.008, 0.008, CORD, { back: true })
    const put = (geometry, height, colour) => builder.add(geometry, new THREE.Matrix4().setPosition(...f.at(0, height, 0)), colour)
    if (lamp.shade === 'paper') put(new THREE.SphereGeometry(0.36, 20, 10).scale(1, 0.55, 1), y + 0.05, PAPER)
    else put(new THREE.SphereGeometry(0.06, 10, 8), y + 0.05, BULB)
    if (lamp.shade === 'cone') put(new THREE.CylinderGeometry(0.03, 0.15, 0.17, 16, 1, true), y + 0.15, BRASS)
  }
}

/** Metres above the floor. */
export const lampHeight = (room, { y }) => y ?? Math.min(2.2, room.height - 0.45)

const pane = (builder, f, [s0, s1, y0, y1]) => builder.poly([f.at(s0, y0), f.at(s1, y0), f.at(s1, y1), f.at(s0, y1)], [f.n[0], 0, f.n[1]], [1, 1, 1])

/** The clear glass of the windows and above the doors, and the inner side of its bars. The tile has the outer side. */
export function drawPanes(builder, glass, room, floor) {
  const colour = rgb(room.colours.bars ?? room.colours.frame)
  for (const { door, frame, u, w, y, h, panes, transom = h, colour: own } of room.openings) {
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
  for (const [from, to, low, high] of [[0, a, 0, h], [b, w, 0, h], [a, b, 0, y0], [a, b, y1, h]]) wood.box(f, from, to, low, high, -0.025, 0.025, colour, { back: true })
  if (!door.slides && !(door.double && k)) for (const d of [[0.025, 0.07], [-0.07, -0.025]]) wood.box(f, w - 0.09, w - 0.05, 0.95, 1.15, ...d, rgb('#b9a26a'), { back: true })
  pane(glass, f, [a, b, y0, y1])
}
