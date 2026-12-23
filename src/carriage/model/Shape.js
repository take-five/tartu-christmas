import * as THREE from 'three'

/** A white place of public/tex/horse.webp, for everything that brings its own colour. */
const WHITE_UV = [1012 / 1024, 1 - 520 / 1024]
/** The gloss of a surface that gives light, and of metal. The numbers between them are paint, cloth and leather. */
export const [GLOWS, METAL] = [0, 1]

const minus = (a, b) => a.map((v, i) => v - b[i])
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const unit = (a) => a.map((v) => v / (Math.hypot(...a) || 1))
const known = new Map()
/** The numbers of a colour as the page writes it, from 0 to 1. The shader makes them linear. */
const rgb = (hex) => {
  if (!known.has(hex)) known.set(hex, [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255))
  return known.get(hex)
}

/**
 * Collects the triangles of the carriage in the layout of the horse, so that one draw call shows both.
 * The axes are x to the right, y up and z backwards. `bone` is the bone of all that comes next.
 */
export class Shape {
  position = []
  normal = []
  colour = []
  joints = []
  index = []
  bone = 0

  corner(p, n, colour, gloss) {
    this.position.push(...p)
    this.normal.push(...n)
    this.colour.push(...rgb(colour), gloss)
    this.joints.push(this.bone)
    return this.joints.length - 1
  }

  /** A flat polygon without hollows. Its corners run against the clock when seen from outside. */
  face(points, colour, gloss = 0.35) {
    const n = unit(cross(minus(points[1], points[0]), minus(points[2], points[0])))
    const ids = points.map((p) => this.corner(p, n, colour, gloss))
    for (let i = 2; i < ids.length; i++) this.index.push(ids[0], ids[i - 1], ids[i])
  }

  box([x0, x1], [y0, y1], [z0, z1], colour, gloss) {
    const p = (i) => [i & 1 ? x1 : x0, i & 2 ? y1 : y0, i & 4 ? z1 : z0]
    for (const f of [[4, 5, 7, 6], [1, 0, 2, 3], [5, 1, 3, 7], [0, 4, 6, 2], [6, 7, 3, 2], [0, 1, 5, 4]]) this.face(f.map(p), colour, gloss)
  }

  /** A soft surface through rows of points. Seen from outside, the rows go up and the points to the right. `colour` can be a function (i, k). */
  sheet(rows, colour, gloss = 0.3) {
    const [n, m] = [rows.length, rows[0].length]
    const at = (i, k) => rows[Math.max(0, Math.min(n - 1, i))][Math.max(0, Math.min(m - 1, k))]
    const ids = rows.map((row, i) => row.map((p, k) => this.corner(p, unit(cross(minus(at(i, k + 1), at(i, k - 1)), minus(at(i + 1, k), at(i - 1, k)))), typeof colour === 'function' ? colour(i, k) : colour, gloss)))
    for (let i = 0; i < n - 1; i++) for (let k = 0; k < m - 1; k++) this.index.push(ids[i][k], ids[i][k + 1], ids[i + 1][k + 1], ids[i][k], ids[i + 1][k + 1], ids[i + 1][k])
  }

  /** A round bar along points. `radius` can be a function of the share of the way. */
  bar(line, radius, colour, gloss = 0.4, sides = 6) {
    const r = typeof radius === 'function' ? radius : () => radius
    const rows = line.map((p, i) => {
      const way = unit(minus(line[Math.min(line.length - 1, i + 1)], line[Math.max(0, i - 1)]))
      const side = unit(cross(way, Math.abs(way[1]) < 0.9 ? [0, 1, 0] : [0, 0, 1]))
      const up = cross(side, way)
      return Array.from({ length: sides + 1 }, (_, k) => {
        const a = (k / sides) * Math.PI * 2
        const n = side.map((v, c) => v * Math.cos(a) + up[c] * Math.sin(a))
        return { n, p: p.map((v, c) => v + n[c] * r(i / (line.length - 1))) }
      })
    })
    const ids = rows.map((row) => row.map(({ p, n }) => this.corner(p, n, colour, gloss)))
    for (let i = 0; i < ids.length - 1; i++) for (let k = 0; k < sides; k++) this.index.push(ids[i][k], ids[i + 1][k + 1], ids[i + 1][k], ids[i][k], ids[i][k + 1], ids[i + 1][k + 1])
  }

  /** A solid from x0 to x1 with an outline [z, y] in the side view. Seen from the right side, the outline runs against the clock with the front on the right. */
  slab(outline, [x0, x1], colour, gloss = 0.35, edge = colour) {
    const middle = [0, 1].map((c) => outline.reduce((sum, p) => sum + p[c], 0) / outline.length)
    const n = outline.length
    for (let i = 0; i < n; i++) {
      const [[az, ay], [bz, by]] = [outline[i], outline[(i + 1) % n]]
      this.face([[x1, ay, az], [x1, by, bz], [x1, middle[1], middle[0]]], colour, gloss)
      this.face([[x0, by, bz], [x0, ay, az], [x0, middle[1], middle[0]]], colour, gloss)
      this.face([[x0, ay, az], [x0, by, bz], [x1, by, bz], [x1, ay, az]], edge, gloss)
    }
  }

  /** The attributes for the graphics chip. `first` is the number of the first bone of the carriage. */
  geometry(first) {
    const n = this.joints.length
    const g = new THREE.BufferGeometry()
    const four = (value) => Uint8Array.from({ length: n * 4 }, (_, i) => value(i >> 2, i & 3))
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.position), 3))
    g.setAttribute('uv', new THREE.BufferAttribute(Float32Array.from({ length: n * 2 }, (_, i) => WHITE_UV[i & 1]), 2))
    g.setAttribute('normal', new THREE.BufferAttribute(Int8Array.from(this.normal, (v) => Math.round(v * 127)), 3, true))
    g.setAttribute('color', new THREE.BufferAttribute(Uint8Array.from(this.colour, (v) => Math.round(v * 255)), 4, true))
    g.setAttribute('skinIndex', new THREE.BufferAttribute(four((i, k) => (k ? 0 : first + this.joints[i])), 4))
    g.setAttribute('skinWeight', new THREE.BufferAttribute(four((i, k) => (k ? 0 : 255)), 4, true))
    g.setIndex(new THREE.BufferAttribute(new Uint16Array(this.index), 1))
    return g
  }
}

/** Points on a curve through some points, each part with `parts` pieces. */
export function curve(points, parts = 4) {
  const line = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), false, 'centripetal')
  return line.getPoints((points.length - 1) * parts).map((p) => p.toArray())
}
