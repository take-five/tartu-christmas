import * as THREE from 'three'
import { rgb } from '../geo/MeshBuilder.js'
import { edge } from '../geo/polygon.js'
import { splitAt } from '../passages/cut.js'
import { drawFurniture } from './furniture.js'
import { GLASS } from './front.js'
import { leafPanes, leavesOf } from './leaf.js'

/** Kinds of surface for the shader in material.js. */
export const COVER = { plain: 0, boards: 1, tiles: 2 }
const DADO = 1
/** Colours above 1 are light, as in the tiles far away. */
const BULB = [5, 3.8, 2.4]
const CORD = rgb('#1c1a18')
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
function reveal(builder, room, { sides: [left, right], frame: { right: r }, y, h, door }, floor) {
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
    builder.add(new THREE.SphereGeometry(0.06, 10, 8), new THREE.Matrix4().setPosition(...f.at(0, y + 0.05, 0)), BULB)
  }
}

/** Metres above the floor. */
export const lampHeight = (room, { y }) => y ?? Math.min(2.2, room.height - 0.45)

const pane = (builder, f, [s0, s1, y0, y1]) => builder.poly([f.at(s0, y0), f.at(s1, y0), f.at(s1, y1), f.at(s0, y1)], [f.n[0], 0, f.n[1]], [1, 1, 1])

/** The clear glass of the windows. */
export function drawPanes(builder, room, floor) {
  for (const { door, frame, u, w, y, h } of room.openings) {
    if (door) continue
    const [x, z] = frame.at(u, GLASS)
    pane(builder, { n: frame.into.map((v) => -v), at: (s, height) => [x + frame.right[0] * s, floor + y + height, z + frame.right[1] * s] }, [-w / 2, w / 2, 0, h])
  }
}

/** One leaf of a door, with its left side at x = 0. x goes along the leaf and z to the street. `glass` gets its pane. */
export function drawLeaf(wood, glass, door, k) {
  const [s0, s1] = leavesOf(door)[k]
  const [a, b, y0, y1] = leafPanes(door)[k].map((v, i) => (i < 2 ? v - s0 : v))
  const f = { r: [1, 0], n: [0, 1], at: (s, y, d = 0) => [s, y, d] }
  const colour = rgb(door.colour)
  const w = s1 - s0
  for (const [from, to, low, high] of [[0, a, 0, door.h], [b, w, 0, door.h], [a, b, 0, y0], [a, b, y1, door.h]]) wood.box(f, from, to, low, high, -0.025, 0.025, colour, { back: true })
  if (!door.slides) for (const d of [[0.025, 0.07], [-0.07, -0.025]]) wood.box(f, w - 0.09, w - 0.05, 0.95, 1.15, ...d, rgb('#b9a26a'), { back: true })
  pane(glass, f, [a, b, y0, y1])
}
