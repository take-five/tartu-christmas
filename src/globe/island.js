import * as THREE from 'three'
import { closestOnSegment, inside } from '../geo/polygon.js'
import { rng } from '../random.js'
import { COLLIDERS, HOUSES, ISLAND, LANTERNS, LEANING_HOUSE, PATHS, PRESENTS, RING_PATH, RINK, STALL, STALLS, TOWN_HALL, TREE, footprint, groundAt } from './layout.js'
import { ball, rod, turned } from './toy/shapes.js'
import { FELT, SNOW, WOOD } from './toy/finish.js'
import { WHITE_SNOW } from './house.js'

const [AROUND, RINGS] = [120, 40]
/** The painted map covers a square with this half side. */
const HALF = 66
const PIXELS = 1024

/** How far a place is from the middle of a path, as a share of its half width. Below 1 it is on the path. */
export function onPath(x, z) {
  const r = Math.hypot(x - RINK.x, z - RINK.z)
  const middle = (RING_PATH.from + RING_PATH.to) / 2
  let least = Math.abs(r - middle) / ((RING_PATH.to - RING_PATH.from) / 2)
  for (const path of PATHS) for (let k = 1; k < path.length; k++) {
    const [a, b] = [path[k - 1], path[k]]
    const [cx, cz] = closestOnSegment(x, z, a, b)
    const t = Math.hypot(cx - a[0], cz - a[1]) / Math.hypot(b[0] - a[0], b[1] - a[1])
    least = Math.min(least, Math.hypot(x - cx, z - cz) / (a[2] + (b[2] - a[2]) * t))
  }
  return least
}

/** The snow from the rink to the glass. The middle is open, because the ice is there. */
export function snowGround(box) {
  const [position, uv, index] = [[], [], []]
  for (let i = 0; i <= AROUND; i++) {
    const a = (i / AROUND) * Math.PI * 2
    const [dx, dz] = [Math.cos(a), Math.sin(a)]
    // From the middle of the rink to the edge of the island in this direction.
    const along = -(RINK.x * dx + RINK.z * dz)
    const far = along + Math.sqrt(along ** 2 - RINK.x ** 2 - RINK.z ** 2 + ISLAND ** 2)
    for (let j = 0; j <= RINGS; j++) {
      const r = RINK.radius + (far - RINK.radius) * (j / RINGS) ** 1.15
      const [x, z] = [RINK.x + dx * r, RINK.z + dz * r]
      const path = onPath(x, z)
      position.push(x, groundAt(x, z) - 0.07 * Math.max(0, 1 - Math.max(0, path - 0.7) * 2), z)
      uv.push((x + HALF) / (HALF * 2), 1 - (z + HALF) / (HALF * 2))
    }
  }
  for (let i = 0; i < AROUND; i++) for (let j = 0; j < RINGS; j++) {
    const k = i * (RINGS + 1) + j
    index.push(k, k + RINGS + 2, k + 1, k, k + RINGS + 1, k + RINGS + 2)
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  geometry.setIndex(index)
  geometry.computeVertexNormals()
  box.add(SNOW, '#d3def4', geometry)
}

/** Soft shade around the foot of everything, paths and footprints. It replaces shadows from the sky. */
export function paintGround() {
  const canvas = Object.assign(document.createElement('canvas'), { width: PIXELS, height: PIXELS })
  const c = canvas.getContext('2d')
  const k = PIXELS / (HALF * 2)
  c.setTransform(k, 0, 0, k, PIXELS / 2, PIXELS / 2)
  c.fillStyle = '#ffffff'
  c.fillRect(-HALF, -HALF, HALF * 2, HALF * 2)
  c.lineJoin = c.lineCap = 'round'
  // The path is cold and dark between the stones.
  for (const [colour, more] of [['#8f9dc412', 1.6], ['#8a98c022', 1.1], ['#8593bc38', 0.6], ['#7f8cb440', 0.1]]) {
    c.strokeStyle = colour
    for (const path of PATHS) for (let i = 1; i < path.length; i++) {
      c.lineWidth = (path[i][2] + path[i - 1][2]) + more * 1.5
      c.beginPath()
      c.moveTo(...path[i - 1])
      c.lineTo(...path[i])
      c.stroke()
    }
    c.lineWidth = RING_PATH.to - RING_PATH.from + more * 1.5
    c.beginPath()
    c.arc(RINK.x, RINK.z, (RING_PATH.from + RING_PATH.to) / 2, 0, Math.PI * 2)
    c.stroke()
  }
  const rings = [TOWN_HALL, LEANING_HOUSE, ...HOUSES].map((h) => footprint(h)).concat(STALLS.map((s) => footprint({ ...s, ...STALL })))
  for (let more = 3; more >= 0; more -= 0.3) {
    c.fillStyle = c.strokeStyle = '#3b4a7816'
    c.lineWidth = more * 2
    for (const ring of rings) {
      c.beginPath()
      ring.forEach((p) => c.lineTo(...p))
      c.closePath()
      c.fill()
      if (more) c.stroke()
    }
    for (const [x, z, r] of [[TREE.x, TREE.z, TREE.radius + more * 0.8], ...PRESENTS.map(([x, z, r]) => [x, z, r + more * 0.35]), ...LANTERNS.map(([x, z]) => [x, z, 0.35 + more * 0.3])]) {
      c.beginPath()
      c.arc(x, z, r, 0, Math.PI * 2)
      c.fill()
    }
  }
  steps(c, [[-8, 30], [-14, 28], [-20, 26], [-24, 22]])
  steps(c, [[7, 24], [12, 11], [18, 4], [26, 2]])
  steps(c, [[-15, 1], [-24, -2], [-26, -10]])
  steps(c, [[6, 38], [18, 33], [28, 30]])
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 4
  return texture
}

/** Footprints of somebody who walked here before. */
function steps(c, points) {
  c.fillStyle = '#6f80b088'
  const curve = new THREE.CatmullRomCurve3(points.map(([x, z]) => new THREE.Vector3(x, 0, z)))
  const count = Math.round(curve.getLength() / 0.75)
  for (let k = 0; k <= count; k++) {
    const [p, t] = [curve.getPointAt(k / count), curve.getTangentAt(k / count)]
    const side = k % 2 ? 0.2 : -0.2
    c.beginPath()
    c.ellipse(p.x - t.z * side, p.z + t.x * side, 0.26, 0.13, Math.atan2(t.z, t.x), 0, Math.PI * 2)
    c.fill()
  }
}

/** Round stones that look out of the snow. */
export function pavement(box) {
  const random = rng(12)
  const step = 0.98
  for (let row = -50 / step; row < 52 / step; row++) for (let i = -20; i < 24; i++) {
    const [x, z] = [(i + (row % 2 ? 0.5 : 0)) * step + random.range(-0.12, 0.12), row * step * 0.87 + random.range(-0.12, 0.12)]
    const share = onPath(x, z)
    if (share > 1 - random() * 0.3 || random() < 0.1 || Math.hypot(x, z) > 52) continue
    const size = random.range(0.4, 0.52)
    const stone = turned([[1, -0.15], [0.96, 0.14], [0.7, 0.32], [0, 0.38]], 7)
    box.add(WOOD, random.pick(['#9394a8', '#a5a2b2', '#8589a0', '#a5979c', '#a08584']), stone, [x, groundAt(x, z) - 0.07, z], [random.range(-0.07, 0.07), random() * 6, random.range(-0.07, 0.07)], [size, 0.34, size * random.range(0.85, 1.05)])
  }
}

/** A small felt tree. */
export function fir(box, x, z, high, seed) {
  const random = rng(seed)
  const lean = random.range(-0.08, 0.08)
  const green = random.pick([['#1c4a3c', '#33725a'], ['#23543a', '#4b8a58'], ['#214a55', '#3d7a80']])
  box.place([x, groundAt(x, z) - 0.1, z], random() * 6, () => {
    box.add(WOOD, '#6b4632', rod([0, 0, 0], [0, high * 0.2, 0], high * 0.045, 6))
    for (let k = 0; k < 3; k++) {
      const [r, y, h] = [high * (0.33 - k * 0.085), high * (0.14 + k * 0.25), high * (0.42 - k * 0.04)]
      box.add(FELT, green, turned([[0, 0.06 * h], [r * 0.8, 0], [r, 0.03 * h], [r * 0.92, 0.12 * h], [r * 0.45, 0.6 * h], [0, h]], 9), [0, y, 0], [0, k, 0])
      box.add(SNOW, WHITE_SNOW, turned([[r * 0.72, 0.36 * h], [r * 0.7, 0.44 * h], [0, 1.06 * h]], 9), [0, y - 0.01 * h, 0], [0.05, k, 0.04])
    }
  }, (p) => { p.x += lean * p.y })
}

/** Trees and heaps of snow along the glass. They hide the end of the island. */
export function forest(box) {
  const random = rng(31)
  for (let k = 0; k < 40; k++) {
    const a = (k / 40) * Math.PI * 2 + random.range(-0.03, 0.03)
    const r = k % 2 ? random.range(54.6, 56) : random.range(57, 59)
    const [x, z] = [Math.sin(a) * r, Math.cos(a) * r]
    if (COLLIDERS.some((c) => c.ring && inside(c.ring, x, z))) continue
    fir(box, x, z, random.range(3.6, 7.6), k + 100)
  }
  for (let k = 0; k < 26; k++) {
    const a = random() * Math.PI * 2
    const r = random.range(53.8, 56)
    const [x, z] = [Math.sin(a) * r, Math.cos(a) * r]
    box.add(SNOW, WHITE_SNOW, ball(1, 12), [x, groundAt(x, z) - 0.2, z], [0, a, 0], [random.range(1.4, 2.6), random.range(0.6, 1.1), random.range(1.2, 1.8)])
  }
}
