import * as THREE from 'three'
import { rgb } from '../../geo/MeshBuilder.js'

// The painting on the south gable of Ülikooli 16. Students painted it in 2006 and 2007 after a lithograph from 1860 by
// Louis Höflinger. It shows the main building of the university. This is a simple drawing of the same view in flat colours.
// The bricks of the gable stay bare above the painted roof.

/** The size of the drawing. Its origin is the lower left corner. */
const SIZE = [100, 62]
/** Each layer stands this far in front of the one below. */
const LAYER = 0.012

const C = Object.fromEntries(Object.entries({
  wall: '#dcc5a8', side: '#d9ad8c', trim: '#ece2d2', glass: '#51463d', roof: '#99593f', shade: '#83705c', column: '#eae0d0',
  ground: '#dac6a6', far: '#c9b08c', house: '#e6dcc9', tower: '#a8654a', coat: '#463b33', skin: '#9a6f52', horse: '#e2d6c4',
}).map(([name, hex]) => [name, rgb(hex)]))

// The long front of the university runs from its near corner to its far end, where it looks smaller.
const [NEAR, FAR] = [{ u: 5.5, foot: 18, top: 60 }, { u: 73, foot: 25, top: 41.5 }]
const SMALLER = (NEAR.top - NEAR.foot) / (FAR.top - FAR.foot)

/** A point on the front. `t` is the way along it and `v` is the height, both from 0 to 1. */
function onFront(t, v, rise = 0) {
  const along = t / (SMALLER * (1 - t) + t)
  const at = (k) => NEAR[k] + (FAR[k] - NEAR[k]) * along
  return [at('u'), at('foot') + (at('top') - at('foot')) * v + rise]
}
const strip = (t0, t1, v0, v1) => [onFront(t0, v0), onFront(t1, v0), onFront(t1, v1), onFront(t0, v1)]
const box = (u0, u1, v0, v1) => [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]

const PORTICO = [0.71, 0.905]
const COLUMNS = 6
const ROWS = [[0.17, 0.27], [0.4, 0.57], [0.7, 0.79]]
const [WEST, EAST] = [[0.06, 0.15, 0.24, 0.33, 0.42, 0.51, 0.6], [0.925, 0.95, 0.975]]

function person([u, v], h, colour = C.coat) {
  const w = h * 0.13
  return [
    [2, colour, box(u - w * 0.6, u + w * 0.6, v, v + h * 0.45)],
    [2, colour, [[u - w, v + h * 0.4], [u + w, v + h * 0.4], [u + w * 1.1, v + h * 0.72], [u + w * 0.4, v + h * 0.8], [u - w * 0.4, v + h * 0.8], [u - w * 1.1, v + h * 0.72]]],
    [2, C.skin, box(u - w * 0.45, u + w * 0.45, v + h * 0.79, v + h * 0.92)],
    [2, colour, box(u - w * 0.6, u + w * 0.6, v + h * 0.9, v + h)],
  ]
}

const wheel = (u, v, r) => [2, C.coat, Array.from({ length: 8 }, (_, k) => [u + Math.cos((k * Math.PI) / 4) * r, v + Math.sin((k * Math.PI) / 4) * r])]

/** The shapes as [group, colour, points], and every shape is convex. A higher group lies in front. The small ones exist near the player only. */
function shapes(near) {
  const [p0, p1] = PORTICO
  const middle = onFront((p0 + p1) / 2, 1.0, 5.6)
  const list = [
    [0, C.ground, [[0, 0], [100, 0], [100, 24], [73, 25], [5.5, 18]]],
    [0, C.ground, [[0, 0], [5.5, 18], [0, 19.5]]],
    [0, C.side, [[0, 19.5], [5.5, 18], [5.5, 60], [0, 58.5]]],
    [0, C.wall, strip(0, 1, 0, 1)],
    [0, C.roof, [onFront(0, 1), [18, 62], onFront(1, 1, 1), onFront(1, 1)]],
    [1, C.trim, strip(0, 1, 0.95, 1)],
    [1, C.shade, strip(p0 + 0.005, p1 - 0.005, 0.1, 0.78)],
    [1, C.trim, strip(p0, p1, 0.78, 0.96)],
    [1, C.trim, strip(p0, p1, 0, 0.11)],
    [1, C.wall, [onFront(p0, 0.97), onFront(p1, 0.97), middle]],
    [0, C.house, [[73, 25], [92, 24.3], [92, 29], [85, 33], [73, 31]]],
    [1, C.roof, [[73, 31], [81, 30.6], [85, 33], [76, 33.4]]],
    [0, C.tower, box(90, 95.2, 29, 39)],
    [0, C.roof, [[89.4, 39], [95.8, 39], [92.6, 48]]],
    [0, C.house, [[92, 24.2], [100, 24], [100, 31], [92, 29]]],
    [1, C.far, [[41, 16.4], [80, 23], [80, 24.4], [41, 19]]],
  ]
  for (let k = 0; k < COLUMNS; k++) {
    const t = p0 + 0.012 + ((p1 - p0 - 0.04) * k) / (COLUMNS - 1)
    list.push([2, C.column, strip(t, t + 0.016, 0.1, 0.79)])
  }
  for (const [v0, v1] of ROWS) for (const t of [...WEST, ...EAST]) list.push([1, C.glass, strip(t, t + (t > p1 ? 0.012 : 0.034), v0, v1)])
  if (!near) return list
  list.push([1, C.trim, strip(0, p0, 0.32, 0.335)], [1, C.trim, box(0, 5.5, 31.5, 32.1)])
  for (const [v0, v1] of [[25.5, 30], [36, 42.5], [49, 52.5]]) list.push([1, C.glass, box(1.4, 3.8, v0, v1)])
  for (const u of [81.5, 84.5, 87.5]) list.push([1, C.glass, box(u, u + 1, 26.4, 28.6)])
  list.push([1, C.trim, Array.from({ length: 8 }, (_, k) => [92.6 + Math.cos((k * Math.PI) / 4) * 1.1, 36 + Math.sin((k * Math.PI) / 4) * 1.1])])
  const crowd = [[1.8, 5, 11], [12, 11, 8.4], [15.6, 11, 9.2], [19, 11, 8], [35.4, 18, 5], [37.6, 17.4, 5.6], [39, 17.4, 5.4], [43, 19.2, 4], [46.5, 19.6, 4], [50, 20, 3.9], [54, 20.6, 3.4], [66, 22.6, 2], [69, 23, 2], [85, 18, 4], [93.2, 20, 2.6], [84.6, 6, 9.6], [97.4, 14, 5.6]]
  for (const [u, v, h] of crowd) list.push(...person([u, v], h))
  // A carriage with two horses crosses the square.
  for (const [u, v, colour] of [[68, 14.6, C.coat], [70, 13.6, C.horse]]) {
    list.push([2, colour, [[u, v + 2.4], [u + 5, v + 2.2], [u + 5.2, v + 4.4], [u, v + 4.6]]], [2, colour, [[u - 1.6, v + 5], [u, v + 3], [u + 1.2, v + 4.4], [u - 0.6, v + 6.6]]])
    for (const leg of [0.2, 1.2, 3.8, 4.7]) list.push([2, colour, box(u + leg, u + leg + 0.45, v, v + 2.4)])
  }
  list.push([2, C.coat, [[77.5, 16], [82.6, 16], [83.4, 19.6], [77, 18.4]]], wheel(78.6, 15.4, 1.3), wheel(82.2, 15.6, 1.9), ...person([78.4, 18], 4))
  return list
}

/** Do two convex shapes share more than an edge? */
const overlap = (a, b) => [a, b].every((shape) => shape.every((p, i) => {
  const q = shape[(i + 1) % shape.length]
  const across = ([u, v]) => (u - p[0]) * (q[1] - p[1]) - (v - p[1]) * (q[0] - p[0])
  const [ka, kb] = [a.map(across), b.map(across)]
  return Math.max(...ka) > Math.min(...kb) + 1e-6 && Math.max(...kb) > Math.min(...ka) + 1e-6
}))

/** Gives each shape, a list of convex parts, a layer above all earlier shapes that it covers. Two shapes in one plane flicker where they overlap. */
function layered(list) {
  const done = []
  for (const [, colour, ...parts] of list.toSorted((a, b) => a[0] - b[0])) {
    const covers = (d) => d.parts.some((a) => parts.some((b) => overlap(a, b)))
    const layer = 1 + Math.max(0, ...done.filter(covers).map((d) => d.layer))
    done.push({ layer, colour, parts })
  }
  return done
}

/** The part of a convex shape where `side(point)` is 0 or more. */
function cut(points, side) {
  return points.flatMap((p, i) => {
    const q = points[(i + 1) % points.length]
    const [a, b] = [side(p), side(q)]
    const kept = a >= 0 ? [p] : []
    if ((a > 0 && b < 0) || (a < 0 && b > 0)) kept.push([p[0] + ((q[0] - p[0]) * a) / (a - b), p[1] + ((q[1] - p[1]) * a) / (a - b)])
    return kept
  })
}

/** The convex pieces of a shape outside a hole { s0, s1, y0, y1 }. */
function around(points, { s0, s1, y0, y1 }) {
  const pieces = []
  let rest = points
  for (const side of [([s]) => s0 - s, ([s]) => s - s1, ([, y]) => y0 - y, ([, y]) => y - y1]) {
    const piece = cut(rest, side)
    if (piece.length > 2) pieces.push(piece)
    rest = cut(rest, (p) => -side(p))
    if (rest.length < 3) break
  }
  return pieces
}

/** Draws shapes of any outline on a wall between its openings. Their points are { x, y } of the wall, and `sOf` gives the place along it. */
export function painting(ctx, wall, shapes, holes, sOf) {
  const out = [wall.n[0], 0, wall.n[1]]
  const flat = shapes.map(({ colour, points }, i) => {
    const outline = points.map(([x, y]) => new THREE.Vector2(sOf(x), y))
    return [i, rgb(colour), ...THREE.ShapeUtils.triangulateShape(outline, []).map((corners) => corners.map((k) => outline[k].toArray()))]
  })
  for (const { layer, colour, parts } of layered(flat)) {
    const pieces = holes.reduce((all, hole) => all.flatMap((piece) => around(piece, hole)), parts)
    for (const piece of pieces) ctx.plaster.poly(piece.map(([s, y]) => wall.at(s, y, LAYER * layer)), out, colour)
  }
}

/** Draws the painting on a wall between its openings. `s` is its middle, `y` its lower edge, and `holes` are { s0, s1, y0, y1 }. */
export function mural(ctx, wall, { s, y, w, h }, holes, near) {
  const out = [wall.n[0], 0, wall.n[1]]
  for (const { layer, colour, parts: [points] } of layered(shapes(near))) {
    // `s` grows to the left for a person in front of the wall.
    let pieces = [points.map(([u, v]) => [s + w / 2 - (u / SIZE[0]) * w, y + (v / SIZE[1]) * h])]
    for (const hole of holes) pieces = pieces.flatMap((piece) => around(piece, hole))
    for (const piece of pieces) ctx.plaster.poly(piece.map(([a, b]) => wall.at(a, b, LAYER * layer)), out, colour)
  }
  // Street light reaches the whole painting at night. The place of the lamps is a guess.
  for (const side of [-0.25, 0.25]) {
    const [x, , z] = wall.at(s + w * side, 0, 5)
    ctx.field.add(x, y + h * 0.45, z, '#ffd9a8', 24, 13)
  }
}
