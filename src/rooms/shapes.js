import * as THREE from 'three'
import { area } from '../geo/polygon.js'
import { lettering, widthOf } from '../landmarks/parts/lettering.js'
import { COVER } from './covers.js'

const ROUND = 20
const INK = [0.03, 0.026, 0.024]

/** A box in the frame `f` of a piece, with its middle at `s`, and its back and front at `d0` and `d1`. */
export const box = (builder, f, s, w, y0, y1, d0, d1, colour, topColour = colour) => builder.box(f, s - w / 2, s + w / 2, y0, y1, d0, d1, colour, { back: true, topColour })

/** A box of oak. The grain goes along `way`: 's' along the piece, 'y' up or 'd' to the front. */
export function oak(builder, f, [s0, s1], [y0, y1], [d0, d1], colour, way = 's') {
  const before = builder.surface
  builder.surface = COVER.wood
  const [r, n] = [[f.r[0], 0, f.r[1]], [f.n[0], 0, f.n[1]]]
  const side = (corners, normal) => builder.poly(corners.map((p) => f.at(...p)), normal, colour, corners.map(([s, y, d]) => (way === 's' ? [y + d, s] : way === 'y' ? [s + d, y] : [s + y, d])))
  for (const [d, k] of [[d1, 1], [d0, -1]]) side([[s0, y0, d], [s1, y0, d], [s1, y1, d], [s0, y1, d]], n.map((v) => v * k))
  for (const [s, k] of [[s1, 1], [s0, -1]]) side([[s, y0, d0], [s, y0, d1], [s, y1, d1], [s, y1, d0]], r.map((v) => v * k))
  for (const [y, k] of [[y1, 1], [y0, -1]]) side([[s0, y, d0], [s1, y, d0], [s1, y, d1], [s0, y, d1]], [0, k, 0])
  builder.surface = before
}

/** The obstacle of a piece with straight sides. */
export const plot = (f, w, d0, d1) => {
  const ring = [[-w / 2, d0], [w / 2, d0], [w / 2, d1], [-w / 2, d1]].map(([s, d]) => {
    const [x, , z] = f.at(s, 0, d)
    return [x, z]
  })
  return { ring: area(ring) > 0 ? ring : ring.reverse() }
}
/** The obstacle of a round piece. */
export const post = (f, r) => {
  const [x, , z] = f.at(0, 0, 0)
  return { x, z, r }
}

/** The turn of a frame: x goes along the piece, and z to the front. */
export const turnOf = (f) => new THREE.Matrix4().makeBasis(new THREE.Vector3(f.n[1], 0, -f.n[0]), new THREE.Vector3(0, 1, 0), new THREE.Vector3(f.n[0], 0, f.n[1]))
/** Puts a three.js geometry at a place in the frame. */
export const put = (builder, f, geometry, at, colour) => builder.add(geometry, turnOf(f).setPosition(...f.at(...at)), colour)
export const disc = (builder, f, r, y0, y1, colour, s = 0, d = 0) => put(builder, f, new THREE.CylinderGeometry(r, r, y1 - y0, r < 0.1 ? 8 : ROUND), [s, (y0 + y1) / 2, d], colour)
export const lump = (builder, f, [w, h, long = w], at, colour) => put(builder, f, new THREE.SphereGeometry(1, ...(w < 0.06 ? [7, 4] : [9, 6])).scale(w, h, long), at, colour)
/** A round thing from its outline `points`, [radius, height] from the foot up. */
export const lathe = (builder, f, points, at, colour, sides = 12) => put(builder, f, new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), sides), at, colour)
/** A round stick from one place to another, `thick` metres from its middle to its side. */
export function leg(builder, f, [s0, y0, d0], [s1, y1, d1], thick, colour) {
  const way = new THREE.Vector3(s1 - s0, y1 - y0, d1 - d0)
  const turn = new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.clone().normalize()))
  put(builder, f, new THREE.CylinderGeometry(thick, thick * 0.75, way.length(), 6).applyMatrix4(turn), [(s0 + s1) / 2, (y0 + y1) / 2, (d0 + d1) / 2], colour)
}

/** A leaf or a small branch as a thin pyramid with its middle at the origin. It has 4 points, and a cone of three.js with 3 sides has 8, which counts in plants with hundreds of leaves. */
export function leaf(r, h) {
  const corners = [0, 1, 2].map((k) => [Math.sin((k * Math.PI * 2) / 3), Math.cos((k * Math.PI * 2) / 3)])
  const shape = new THREE.BufferGeometry()
  shape.setAttribute('position', new THREE.Float32BufferAttribute([0, h / 2, 0, ...corners.flatMap(([x, z]) => [x * r, -h / 2, z * r])], 3))
  shape.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, ...corners.flatMap(([x, z]) => [x, r / h, z])], 3))
  return shape.setIndex([0, 1, 2, 0, 2, 3, 0, 3, 1])
}

/** A printed word on a line of the height `h`. `s` is the left end of the line for the reader, and a word longer than `long` is narrower. */
export function write(builder, f, word, [s, y, d], h, long, colour = INK) {
  const width = Math.min(widthOf(word) * h * 0.5, long)
  lettering(builder, f, word, { s: s + width / 2, y: y + h * 0.28, height: h * 0.5, width, weight: 0.17, d, depth: 0, colour, sides: false })
}
