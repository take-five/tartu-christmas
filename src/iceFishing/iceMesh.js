import * as THREE from 'three'
import { rng } from '../random.js'
import { EDGE, HOLE, HOLES, RIM, RISE, UNDER, toMap } from './sheet.js'

const [ROUND, BELOW] = [18, -0.05]
/** The open water in a hole lies a little above the surface of the river, or the two would share a plane. */
const WATER = 0.02
/** Kinds of surfaces for the material: snow and ice, dark water, a thing with its own colour, and a thing that shines. */
export const KIND = { ice: 0, water: 1, thing: 2, glow: 3 }

/** Collects triangles in map coordinates. `y` counts from the level of the river. */
export class Pieces {
  position = []
  colour = []
  kind = []
  /** 1 is the thin wet ice at the edge, and -1 is wet snow beside a hole. */
  rim = []
  index = []

  constructor(level) {
    this.level = level
  }

  point([x, z], y, { colour = [1, 1, 1], kind = KIND.ice, rim = 0 } = {}) {
    this.position.push(x, this.level + y, z)
    this.colour.push(...colour)
    this.kind.push(kind)
    this.rim.push(rim)
    return this.kind.length - 1
  }

  /** A strip between two rows of points, with its own points, so that it has hard edges. */
  strip(low, high, look) {
    const [a, b] = [low, high].map((row, k) => row.map(([at, y]) => this.point(at, y, look[k])))
    for (let i = 0; i < a.length - 1; i++) this.index.push(a[i], a[i + 1], b[i], a[i + 1], b[i + 1], b[i])
  }

  /** A flat polygon with holes, seen from above. */
  flat(ring, holes, y, look) {
    const flat = [ring, ...holes].map((r) => r.map(([x, z]) => new THREE.Vector2(x, z)))
    const [outer, ...inner] = flat
    if (THREE.ShapeUtils.isClockWise(outer)) outer.reverse()
    for (const hole of inner) if (!THREE.ShapeUtils.isClockWise(hole)) hole.reverse()
    const base = this.kind.length
    for (const { x, y: z } of flat.flat()) this.point([x, z], y, look)
    for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(outer, inner)) this.index.push(base + a, base + c, base + b)
  }

  /** A shape of three.js, moved by `matrix` into the map. Its y also counts from the level. */
  shape(geometry, matrix, look) {
    const base = this.kind.length
    const at = new THREE.Vector3()
    const { position } = geometry.attributes
    for (let i = 0; i < position.count; i++) {
      at.fromBufferAttribute(position, i).applyMatrix4(matrix)
      this.point([at.x, at.z], at.y, look)
    }
    for (const i of geometry.index?.array ?? Array.from({ length: position.count }, (_, k) => k)) this.index.push(base + i)
  }

  geometry() {
    const geometry = new THREE.BufferGeometry().setIndex(this.index)
    const add = (name, list, size) => geometry.setAttribute(name, new THREE.Float32BufferAttribute(list, size))
    add('position', this.position, 3)
    add('color', this.colour, 3)
    add('kind', this.kind, 1)
    add('rim', this.rim, 1)
    geometry.computeVertexNormals()
    geometry.computeBoundingSphere()
    return geometry
  }
}

const circle = ([x, z], r, uneven = () => 0) => Array.from({ length: ROUND }, (_, i) => {
  const a = (i / ROUND) * Math.PI * 2
  return [x + Math.cos(a) * (r + uneven(i)), z + Math.sin(a) * (r + uneven(i))]
})
const closed = (ring) => [...ring, ring[0]]

/** Drilled ice lies as a low ring of wet lumps around the hole. */
function slush(pieces, at, random) {
  const lump = Array.from({ length: ROUND }, () => random())
  const ring = (r, y, more) => closed(circle(at, r, (i) => lump[i] * more)).map((p, i) => [p, RISE + y * (0.45 + lump[i % ROUND])])
  const wet = { rim: -1 }
  pieces.strip(ring(HOLE + 0.012, 0.004, 0), ring(HOLE + 0.05, 0.035, 0.02), [wet, wet])
  pieces.strip(ring(HOLE + 0.05, 0.035, 0.02), ring(HOLE + 0.13, 0.022, 0.06), [wet, wet])
  pieces.strip(ring(HOLE + 0.13, 0.022, 0.06), ring(HOLE + 0.22, -0.02, 0.12), [wet, {}])
}

function floes(pieces, random) {
  for (const [s, d] of EDGE) {
    if (d < 2 || random() < 0.45) continue
    const [r, turn, corners] = [0.25 + random() * 0.75, random() * 6, 5 + Math.floor(random() * 3)]
    const middle = [s + random() - 0.5, d + 1.15 + r + random() * 0.8]
    const ring = Array.from({ length: corners }, (_, i) => {
      const a = turn + (i / corners) * Math.PI * 2
      const far = r * (0.75 + 0.3 * random())
      return toMap(middle[0] + Math.cos(a) * far * 1.25, middle[1] + Math.sin(a) * far * 0.8)
    })
    const top = 0.035 + random() * 0.02
    pieces.flat(ring, [], top, { rim: 0.55 + random() * 0.4 })
    const around = closed(ring)
    pieces.strip(around.map((p) => [p, BELOW]), around.map((p) => [p, top]), [{ rim: 1 }, { rim: 1 }])
    pieces.strip(around.toReversed().map((p) => [p, BELOW]), around.toReversed().map((p) => [p, top]), [{ rim: 1 }, { rim: 1 }])
  }
}

/** The ice with its uneven edge, the holes and loose pieces in the water. */
export function addIce(pieces) {
  const random = rng(88)
  const inner = EDGE.map(([s, d]) => [s, Math.max(UNDER + 0.05, d - RIM)])
  const [[first], [last]] = [EDGE[0], EDGE.at(-1)]
  pieces.flat([[first, UNDER], ...inner, [last, UNDER]].map((p) => toMap(...p)), HOLES.map((at) => circle(at, HOLE)), RISE, {})
  const row = (points, y) => points.map((p) => [toMap(...p), y])
  const crumbled = EDGE.map(([s, d]) => [s, d, RISE - 0.015 - random() * 0.04])
  const outer = crumbled.map(([s, d, y]) => [toMap(s, d), y])
  pieces.strip(outer, row(inner, RISE), [{ rim: 1 }, {}])
  pieces.strip(crumbled.map(([s, d]) => [toMap(s, d + 0.05), BELOW]), outer, [{ rim: 1 }, { rim: 1 }])
  for (const at of HOLES) {
    const wall = closed(circle(at, HOLE))
    pieces.strip(wall.map((p) => [p, RISE]), wall.map((p) => [p, WATER - 0.01]), [{ rim: 1 }, { rim: 1 }])
    pieces.flat(circle(at, HOLE + 0.01), [], WATER, { kind: KIND.water })
    slush(pieces, at, random)
  }
  floes(pieces, random)
}

