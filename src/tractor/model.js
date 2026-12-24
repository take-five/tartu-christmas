import * as THREE from 'three'
import { rgb } from '../geo/MeshBuilder.js'
import { CUSHION } from '../people/moves/driving.js'
import { DRIVER, TRACTOR, WHEEL } from './size.js'

/** What the shader does with a part. */
export const KIND = { plain: 0, paint: 1, lamp: 2, tail: 3, beacon: 4, bristle: 5, tyre: 6 }
/** What turns: nothing, the big wheels, the small wheels that also steer, and the brush. */
export const TURN = { none: 0, rear: 1, front: 2, brush: 3 }
export const RADIUS = { rear: 0.43, front: 0.29, brush: 0.29 }
const [ORANGE, GREY, DARK, BLACK, STEEL, RIM, LIGHT, RED, AMBER] = ['#d4701c', '#4a4d52', '#26282b', '#141517', '#8d959c', '#8f8b80', '#fff1d8', '#a01410', '#ff8a1c'].map(rgb)
/** The brush stands a little across, so the snow goes to the right side. */
export const BRUSH = { at: [0, RADIUS.brush, 1.7], yaw: -0.2, long: 1.36 }

const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z)
const lathe = (rows, sides = 24) => new THREE.LatheGeometry(rows.map(([r, y]) => new THREE.Vector2(r, y)), sides).rotateZ(-Math.PI / 2)
const V = (p) => new THREE.Vector3(...p)

/** A round bar between two points. */
function bar(from, to, r, sides = 8) {
  const [a, b] = [V(from), V(to)]
  const way = b.clone().sub(a)
  const turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.clone().normalize())
  return new THREE.CylinderGeometry(r, r, way.length(), sides).applyQuaternion(turn).translate(...a.add(b).multiplyScalar(0.5).toArray())
}

/** A body with this outline of [z, y] seen from its left side, and with rounded edges. */
function side(outline, width, x = 0, round = 0.03) {
  const shape = new THREE.Shape(outline.map(([z, y]) => new THREE.Vector2(z, y)))
  return new THREE.ExtrudeGeometry(shape, { depth: width - round * 2, bevelEnabled: round > 0, bevelSize: round, bevelOffset: -round, bevelThickness: round, bevelSegments: 3, curveSegments: 6 })
    .translate(0, 0, round - width / 2).rotateY(-Math.PI / 2).translate(x, 0, 0)
}

/** A sheet between four points. */
const pane = (...corners) => new THREE.BufferGeometry().setIndex([0, 1, 2, 0, 2, 3]).setAttribute('position', new THREE.Float32BufferAttribute(corners.flat(), 3))
const both = (make) => [1, -1].flatMap(make)

const [CAB, ROOF, FLOOR] = [0.52, 1.98, DRIVER.floor]
/** Corners of the cab as [z, y]: the front pillar leans back, and the rear one is nearly upright. */
const POST = { low: [0.14, 0.98], top: [0.0, 1.95], rearLow: [-0.98, 0.98], rearTop: [-0.94, 1.95] }

const hood = () => [
  [side([[0.12, 0.62], [1.2, 0.62], [1.24, 0.72], [1.2, 0.98], [1.08, 1.06], [0.12, 1.12]], 0.6, 0, 0.045), ORANGE, KIND.paint],
  [box(0.44, 0.24, 0.03, 0, 0.8, 1.235), BLACK],
  ...[0.72, 0.77, 0.82, 0.87].map((y) => [box(0.42, 0.012, 0.02, 0, y, 1.252), GREY]),
  ...both((s) => [
    [new THREE.CylinderGeometry(0.055, 0.055, 0.03, 16).rotateX(Math.PI / 2).translate(s * 0.215, 0.955, 1.215), LIGHT, KIND.lamp],
    ...[0.42, 0.52, 0.62, 0.72].map((z) => [box(0.008, 0.16, 0.045, s * 0.301, 0.86, z), BLACK]),
  ]),
  [box(0.36, 0.28, 1.5, 0, 0.47, 0.5), DARK],
  [bar([-0.25, 1.0, 0.95], [-0.25, 1.62, 0.93], 0.024, 10), GREY],
  [bar([-0.25, 1.62, 0.93], [-0.25, 1.67, 0.89], 0.024, 10), GREY],
]

const cab = () => [
  [box(CAB * 2, 0.05, 0.98, 0, FLOOR - 0.025, -0.38), DARK],
  // The panels below the windows, and the box of the gears behind the seat.
  [box(CAB * 2 - 0.06, 0.52, 0.05, 0, 0.72, 0.1), DARK],
  [box(CAB * 2 - 0.06, 0.56, 0.06, 0, 0.7, -0.97), GREY],
  ...both((s) => [
    [box(0.035, 0.05, 1.1, s * CAB, 0.975, -0.42), DARK],
    [box(0.03, 0.5, 0.3, s * CAB, 0.72, -0.03), ORANGE, KIND.paint],
    [bar([s * CAB, FLOOR, 0.12], [s * CAB, POST.low[1], POST.low[0]], 0.022), DARK],
    [bar([s * CAB, POST.low[1], POST.low[0]], [s * CAB * 0.94, POST.top[1], POST.top[0]], 0.022), DARK],
    [bar([s * CAB, 0.9, POST.rearLow[0]], [s * CAB * 0.94, POST.rearTop[1], POST.rearTop[0]], 0.024), DARK],
    [bar([s * CAB, 0.98, -0.52], [s * CAB * 0.94, 1.95, -0.52], 0.014), DARK],
    // A step below the door.
    [box(0.2, 0.025, 0.22, s * 0.5, 0.27, -0.02), DARK],
    [box(0.015, 0.2, 0.03, s * 0.42, 0.36, -0.02), DARK],
    // Mirrors.
    [bar([s * 0.5, 1.6, 0.05], [s * 0.72, 1.62, 0.13], 0.009, 6), DARK],
    [box(0.13, 0.2, 0.03, s * 0.74, 1.55, 0.14), BLACK],
    [new THREE.CylinderGeometry(0.045, 0.045, 0.05, 14).rotateX(Math.PI / 2).translate(s * 0.36, 1.9, 0.075), LIGHT, KIND.lamp],
    [box(0.09, 0.1, 0.05, s * 0.36, 1.9, 0.045), BLACK],
    [box(0.07, 0.11, 0.05, s * 0.6, 0.9, -1.04), RED, KIND.tail],
  ]),
  [bar([-CAB * 0.94, 1.95, 0], [CAB * 0.94, 1.95, 0], 0.022), DARK],
  [new THREE.ExtrudeGeometry(roundRect(1.1, 1.14, 0.12), { depth: 0.06, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 3 }).rotateX(-Math.PI / 2).translate(0, ROOF - 0.01, -0.45), ORANGE, KIND.paint],
  // The orange lamp on the roof.
  [new THREE.CylinderGeometry(0.075, 0.08, 0.04, 18).translate(0.33, ROOF + 0.09, -0.72), BLACK],
  [new THREE.SphereGeometry(0.062, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 1.7, 1).translate(0.33, ROOF + 0.11, -0.72), AMBER, KIND.beacon],
]

const inside = () => {
  const [top, z] = [FLOOR + CUSHION, DRIVER.z]
  const [wy, wz] = [FLOOR + WHEEL.y, z + WHEEL.z]
  const lean = (g) => g.rotateX(WHEEL.tilt - Math.PI / 2).translate(0, wy, wz)
  return [
    [box(0.36, CUSHION - 0.08, 0.34, 0, FLOOR + (CUSHION - 0.08) / 2, z - 0.05), BLACK],
    [side([[z - 0.24, top - 0.09], [z + 0.2, top - 0.09], [z + 0.22, top - 0.02], [z + 0.15, top], [z - 0.24, top - 0.005]], 0.44, 0, 0.02), GREY],
    [side([[z - 0.27, top - 0.02], [z - 0.19, top - 0.02], [z - 0.25, top + 0.44], [z - 0.32, top + 0.44]], 0.42, 0, 0.02), GREY],
    // The dash with the column of the wheel.
    [side([[0.0, 0.5], [0.12, 0.5], [0.12, 1.1], [0.03, 1.08]], 0.5, 0, 0.02), BLACK],
    [bar([0, wy - 0.02, wz + 0.02], [0, wy - 0.16, 0.06], 0.02), BLACK],
    [lean(new THREE.TorusGeometry(WHEEL.radius, 0.013, 8, 28)), BLACK],
    ...[0, 1, 2].map((i) => [lean(bar([0, 0, 0], [Math.cos(i * 2.094 - 1.571) * WHEEL.radius, Math.sin(i * 2.094 - 1.571) * WHEEL.radius, 0], 0.009, 6)), BLACK]),
  ]
}

function roundRect(w, h, r) {
  const shape = new THREE.Shape()
  const [x, y] = [w / 2, h / 2]
  shape.moveTo(-x + r, -y).lineTo(x - r, -y).quadraticCurveTo(x, -y, x, -y + r).lineTo(x, y - r).quadraticCurveTo(x, y, x - r, y)
  return shape.lineTo(-x + r, y).quadraticCurveTo(-x, y, -x, y - r).lineTo(-x, -y + r).quadraticCurveTo(-x, -y, -x + r, -y)
}

/** A mudguard over a big wheel. */
function guard(s) {
  const [inner, outer, z] = [RADIUS.rear + 0.05, RADIUS.rear + 0.085, -TRACTOR.axle]
  const arc = (r, from, to) => Array.from({ length: 33 }, (_, i) => from + ((to - from) * i) / 32).map((a) => [z + Math.cos(a) * r, RADIUS.rear + Math.sin(a) * r])
  return side([...arc(outer, 0.35, 2.75), ...arc(inner, 2.75, 0.35)], 0.26, s * 0.59, 0.012)
}

/** A wheel around its middle, with the outer side to +x. Blocks of rubber go across the tyre in a V. */
function wheel(r, width, blocks) {
  const [w, rim] = [width / 2, r * 0.58]
  const parts = [
    [lathe([[rim, -w * 0.8], [r * 0.86, -w], [r * 0.95, -w * 0.85], [r * 0.955, w * 0.85], [r * 0.86, w], [rim, w * 0.8]], 28), BLACK, KIND.tyre],
    [lathe([[rim, w * 0.8], [rim * 0.93, w * 0.55], [rim * 0.55, w * 0.25], [rim * 0.3, w * 0.45], [0.001, w * 0.5]], 20), RIM],
    [lathe([[0.001, -w * 0.4], [rim, -w * 0.8]], 20), DARK],
  ]
  for (let i = 0; i < blocks; i++) for (const s of [1, -1]) {
    const a = ((i + (s > 0 ? 0 : 0.5)) / blocks) * Math.PI * 2
    parts.push([new THREE.BoxGeometry(w * 1.05, r * 0.07, r * 0.085).rotateY(s * 0.55).translate(s * w * 0.46, r * 0.965, 0).rotateX(a), BLACK, KIND.tyre])
  }
  return parts
}

/** The brush around its middle: rings of bristles with uneven ends. */
function brush() {
  const [rows, sides, r] = [22, 26, RADIUS.brush]
  const g = new THREE.CylinderGeometry(r, r, BRUSH.long, sides, rows, true).rotateZ(Math.PI / 2)
  const { position } = g.attributes
  const at = new THREE.Vector3()
  for (let i = 0; i < position.count; i++) {
    at.fromBufferAttribute(position, i)
    const row = Math.round(((at.x / BRUSH.long) + 0.5) * rows)
    const share = row % 2 ? 0.87 : 1
    position.setXYZ(i, at.x, at.y * share, at.z * share)
  }
  g.computeVertexNormals()
  // A plate closes each end, and the bristles stand out around it.
  const ends = both((s) => [[new THREE.CylinderGeometry(r * 0.99, r * 0.99, 0.012, sides).rotateZ(Math.PI / 2).translate(s * (BRUSH.long / 2 - 0.004), 0, 0), BLACK, KIND.tyre], [new THREE.CylinderGeometry(r * 0.45, r * 0.45, 0.02, 18).rotateZ(Math.PI / 2).translate(s * (BRUSH.long / 2 + 0.004), 0, 0), GREY]])
  return [[g, DARK, KIND.bristle], ...ends]
}

/** The cover over the brush and the arms that hold it. They stand across like the brush. */
function brushFrame() {
  const [r, half] = [RADIUS.brush, BRUSH.long / 2]
  const arc = (radius) => Array.from({ length: 22 }, (_, i) => 0.55 + i * 0.1).map((a) => [Math.cos(a) * radius, Math.sin(a) * radius])
  const parts = [
    [side([...arc(r + 0.075), ...arc(r + 0.05).reverse()], BRUSH.long + 0.06, 0, 0.008), ORANGE, KIND.paint],
    ...both((s) => [[box(0.02, 0.09, 0.42, s * (half + 0.035), 0.05, -0.05), GREY], [bar([s * (half + 0.045), 0, 0], [s * (half - 0.05), 0, 0], 0.035, 10), STEEL]]),
    [bar([-half, 0.18, -0.36], [half, 0.18, -0.36], 0.028), GREY],
  ]
  const [x, y, z] = BRUSH.at
  return parts.map(([g, ...look]) => [g.rotateY(BRUSH.yaw).translate(x, y, z), ...look])
}
const arms = () => both((s) => [[bar([s * 0.15, 0.42, 1.1], [s * 0.2, 0.47, 1.36 + s * 0.04], 0.03), GREY]])

/** Parts are [geometry, colour, kind]. `turn` says how they move around `hub`. */
function merge(groups) {
  const lists = { position: [], normal: [], color: [], kind: [], hub: [], turn: [] }
  const index = []
  for (const { parts, turn = TURN.none, hub = [0, 0, 0] } of groups) for (const [geometry, colour, kind = KIND.plain] of parts) {
    const base = lists.kind.length
    if (!geometry.attributes.normal) geometry.computeVertexNormals()
    const { count } = geometry.attributes.position
    for (const name of ['position', 'normal']) for (const v of geometry.attributes[name].array) lists[name].push(v)
    for (let i = 0; i < count; i++) {
      lists.color.push(...colour)
      lists.kind.push(kind)
      lists.hub.push(...hub)
      lists.turn.push(turn)
    }
    for (const i of geometry.index?.array ?? Array.from({ length: count }, (_, k) => k)) index.push(base + i)
  }
  const geometry = new THREE.BufferGeometry().setIndex(index)
  for (const [name, list] of Object.entries(lists)) geometry.setAttribute(name, new THREE.Float32BufferAttribute(list, list.length / lists.kind.length))
  // The wheels are stored around their middle, so the sphere is given.
  geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0.3), 2.4)
  return geometry
}

const mirrored = (parts) => parts.map(([g, ...look]) => [g.rotateY(Math.PI), ...look])

/** `pause` runs between the parts, because all of them take too long for one frame. */
export async function bodyGeometry(pause = () => {}) {
  const wheels = both((s) => [
    { turn: TURN.rear, hub: [s * 0.6, RADIUS.rear, -TRACTOR.axle], parts: s > 0 ? wheel(RADIUS.rear, 0.24, 15) : mirrored(wheel(RADIUS.rear, 0.24, 15)) },
    { turn: TURN.front, hub: [s * 0.44, RADIUS.front, TRACTOR.axle], parts: s > 0 ? wheel(RADIUS.front, 0.17, 13) : mirrored(wheel(RADIUS.front, 0.17, 13)) },
  ])
  await pause()
  const guards = both((s) => [[guard(s), ORANGE, KIND.paint]])
  const axles = [[bar([-0.6, RADIUS.rear, -TRACTOR.axle], [0.6, RADIUS.rear, -TRACTOR.axle], 0.06), DARK], [bar([-0.44, RADIUS.front, TRACTOR.axle], [0.44, RADIUS.front, TRACTOR.axle], 0.045), DARK]]
  const front = [...hood(), ...cab()]
  await pause()
  const rest = [...inside(), ...guards, ...axles, ...brushFrame(), ...arms()]
  const sweeper = { turn: TURN.brush, hub: BRUSH.at, parts: brush() }
  await pause()
  return merge([{ parts: [...front, ...rest] }, ...wheels, sweeper])
}

/** The windows of the cab. */
export function glassGeometry() {
  const { low, top, rearLow, rearTop } = POST
  const [a, b] = [CAB, CAB * 0.94]
  const point = (x, [z, y]) => [x, y, z]
  const panes = [
    pane(point(-a, low), point(a, low), point(b, top), point(-b, top)),
    pane(point(a, rearLow), point(-a, rearLow), point(-b, rearTop), point(b, rearTop)),
    ...both((s) => [pane(point(s * a, low), point(s * a, rearLow), point(s * b, rearTop), point(s * b, top))]),
  ]
  return merge([{ parts: panes.map((g) => [g, LIGHT]) }])
}
