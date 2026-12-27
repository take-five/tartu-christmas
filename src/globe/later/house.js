import { rng } from '../../random.js'
import { arch, ball, bulb, cookie, plate, quilt, rod, softBox, turned } from './toy/shapes.js'
import { BULB, FELT, GLOW, GOLD, SNOW, TILES, WOOD } from './toy/finish.js'
import * as THREE from 'three'

export const WHITE = '#f3e9da'
export const WHITE_SNOW = '#dfe8f8'
const LIT = ['#ff9a35', '#ffd98a']
const UNLIT = ['#26345c', '#5a76ad']
const FLOOR = 3.1
const BULBS = ['#ffb03a', '#ff4a38', '#ffd98a', '#4aa8ff', '#58d070']

/** A window with a thick frame, a cross, a sill and snow on it. The middle of its lower edge is at `x`, `y` on a wall at `z`. */
export function toyWindow(box, x, y, z, w, h, { isLit = true, trim = WHITE, shutters = null, isPlain = false, hasSill = true } = {}) {
  box.add(WOOD, trim, plate(w + 0.42, h + 0.42, 0.22, 0.09), [x, y + h / 2, z + 0.03])
  box.add(GLOW, isLit ? LIT : UNLIT, new THREE.PlaneGeometry(w, h, 1, 2), [x, y + h / 2, z + 0.15])
  if (isPlain) return
  box.add(WOOD, trim, new THREE.BoxGeometry(0.11, h, 0.09), [x, y + h / 2, z + 0.17])
  box.add(WOOD, trim, new THREE.BoxGeometry(w, 0.11, 0.09), [x, y + h * 0.6, z + 0.17])
  if (!hasSill) return
  box.add(WOOD, trim, plate(w + 0.7, 0.18, 0.42, 0.08), [x, y - 0.2, z + 0.16])
  box.add(SNOW, WHITE_SNOW, plate(w + 0.62, 0.2, 0.38, 0.1), [x, y - 0.04, z + 0.19])
  if (shutters) for (const side of [-1, 1]) box.add(WOOD, shutters, plate(w * 0.46, h + 0.2, 0.13, 0.05), [x + side * (w * 0.74 + 0.16), y + h / 2, z + 0.12], [0, 0, side * 0.025])
}

/** Coloured bulbs on a cord that hangs between points. */
export function bulbs(box, points, { step = 0.7, sag = 0.35, size = 0.1, colours = BULBS, isNear = false } = {}) {
  for (let k = 1; k < points.length; k++) {
    const [a, b] = [points[k - 1], points[k]]
    const length = Math.hypot(...a.map((v, i) => v - b[i]))
    const at = (t) => a.map((v, i) => v + (b[i] - v) * t - (i === 1 ? Math.sin(t * Math.PI) * sag : 0))
    const count = Math.max(1, Math.round(length / step))
    if (sag) for (let i = 0; i < 5; i++) box.add(FELT, '#23402f', rod(at(i / 5), at((i + 1) / 5), 0.025, 4))
    for (let i = 0; i < count; i++) box.add(BULB, colours[(i + k) % colours.length], isNear ? ball(size, 9) : bulb(size), at((i + 0.5) / count))
  }
}

export function wreath(box, x, y, z, r) {
  box.add(FELT, '#2f6b45', new THREE.TorusGeometry(r, r * 0.3, 7, 14), [x, y, z])
  for (let k = 0; k < 6; k++) box.add(BULB, k % 2 ? '#ff4a38' : '#ffc46a', bulb(r * 0.14), [x + Math.cos(k * 1.05) * r, y + Math.sin(k * 1.05) * r, z + r * 0.28])
  for (const side of [-1, 1]) box.add(FELT, '#c8333c', softBox(r * 0.55, r * 0.34, r * 0.2, r * 0.1), [x + side * r * 0.26, y - r, z + r * 0.3], [0, 0, side * 0.5])
}

export function door(box, x, z, colour, { w = 1.7, h = 2.7, trim = WHITE } = {}) {
  box.add(WOOD, trim, cookie(arch(w + 0.7, h + 0.4), 0.3, 0.08), [x, 0.2, z - 0.06])
  box.add(WOOD, colour, cookie(arch(w, h), 0.2, 0.05), [x, 0.25, z + 0.16])
  for (const side of [-1, 1]) box.add(WOOD, colour, plate(w * 0.34, h * 0.3, 0.1, 0.04), [x + side * w * 0.23, h * 0.31, z + 0.38])
  box.add(GOLD, '#e0a94a', new THREE.SphereGeometry(0.09, 8, 6), [x + w * 0.32, 1.35, z + 0.44])
  wreath(box, x, h * 0.68, z + 0.42, 0.36)
  box.add(WOOD, '#b9a893', softBox(w + 1.2, 0.3, 1.1, 0.12), [x, 0.12, z + 0.5])
}

export function chimney(box, x, y, z, high = 1.7) {
  box.add(WOOD, '#b0654f', softBox(0.95, high, 0.95, 0.12), [x, y + high / 2, z], [0, 0, 0.05])
  box.add(WOOD, '#8d4c3c', softBox(1.2, 0.28, 1.2, 0.1), [x - 0.04, y + high, z], [0, 0, 0.05])
  box.add(SNOW, WHITE_SNOW, turned([[0.6, 0], [0.66, 0.16], [0.5, 0.36], [0.2, 0.47], [0, 0.5]], 10), [x - 0.05, y + high + 0.12, z])
}

/** A roof with four slopes above a wide `w` and deep `d` wall. `ridge` is the length of the top. */
export function hipRoof(box, y, w, d, high, ridge, colour, seed) {
  const [a, b, r] = [w / 2 + 0.5, d / 2 + 0.5, ridge / 2]
  const sides = [
    [[-a, y, b], [a, y, b], [r, y + high, 0], [-r, y + high, 0]],
    [[a, y, -b], [-a, y, -b], [-r, y + high, 0], [r, y + high, 0]],
    [[a, y, b], [a, y, -b], [r, y + high, 0], [r, y + high, 0]],
    [[-a, y, -b], [-a, y, b], [-r, y + high, 0], [-r, y + high, 0]],
  ]
  sides.forEach((corners, k) => {
    box.add(TILES, colour, quilt(corners, { nu: 6, nv: 3, thick: 0.02 }))
    snowOn(box, corners, seed + k, k < 2 ? 14 : 9)
  })
  for (const [x, z] of [[-1, 1], [1, 1], [1, -1], [-1, -1]]) box.add(SNOW, WHITE_SNOW, rod([x * a * 0.72 + x * r * 0.28, y + high * 0.28, z * b * 0.72], [x * r, y + high, 0], 0.24, 6))
  box.add(SNOW, WHITE_SNOW, rod([-r, y + high, 0], [r, y + high, 0], 0.3, 7))
}

/** Snow covers the upper part of a slope, and the lower rows of the tiles stay free. */
function snowOn(box, corners, seed, nu) {
  const [bl, br, tr, tl] = corners
  const up = (from, to) => from.map((v, i) => v + (to[i] - v) * 0.36)
  box.add(SNOW, WHITE_SNOW, quilt([up(bl, tl), up(br, tr), tr, tl], { nu, nv: 5, thick: 0.34, wave: 1.1, seed }))
}

function gableRoof(box, y, w, d, high, colour, seed) {
  const over = 0.5
  // The gable looks to the street.
  box.add(WOOD, box.wall, cookie([[-w / 2, 0], [w / 2, 0], [0.35, high - 0.3], [-0.35, high - 0.3]], d, 0.05), [0, y - 0.05, -d / 2])
  for (const side of [-1, 1]) {
    const [x0, x1] = [side * (w / 2 + over), 0]
    const [y0, y1] = [y - (over * high) / (w / 2), y + high]
    const corners = [[x0, y0, d / 2 + over], [x0, y0, -d / 2 - over], [x1, y1, -d / 2 - over], [x1, y1, d / 2 + over]]
    if (side < 0) corners.splice(0, 4, corners[1], corners[0], corners[3], corners[2])
    const slope = Math.hypot(x0, y1 - y0)
    box.add(WOOD, colour, softBox(slope, 0.28, d + over * 2, 0.12), [x0 / 2, (y0 + y1) / 2, 0], [0, 0, -side * Math.atan2(y1 - y0, Math.abs(x0))])
    box.add(TILES, colour, quilt(corners.map(([a, b, c]) => [a + side * 0.09, b + 0.16, c]), { nu: 6, nv: 3, thick: 0.02 }))
    snowOn(box, corners.map(([a, b, c]) => [a + side * 0.12, b + 0.2, c]), seed + side, 13)
  }
  box.add(SNOW, WHITE_SNOW, rod([0, y + high + 0.24, -d / 2 - 0.4], [0, y + high + 0.24, d / 2 + 0.4], 0.32, 8))
}

/** Walls that become a little wider towards the top and lean a little, like cut with a knife. */
export const crooked = (height, lean) => (p) => {
  const t = p.y / height
  p.x = p.x * (1 + 0.06 * t * t) + lean * t * t
  p.z *= 1 + 0.03 * t * t
}

/** One of the toy houses along the square. See HOUSES in layout.js. */
export function house(box, { x, z, width: w, depth: d, turn, floors, colour, roof, shape, door: doorColour, seed, passage }) {
  const random = rng(seed)
  const height = 0.7 + floors * FLOOR
  box.wall = colour
  box.place([x, 0, z], turn, () => {
    box.add(WOOD, colour, softBox(w, height, d, 0.3, [4, 5, 3]), [0, height / 2, 0])
    box.add(WOOD, '#8d8a92', softBox(w + 0.24, 0.9, d + 0.24, 0.14), [0, 0.35, 0])
    box.add(WOOD, WHITE, softBox(w + 0.5, 0.42, d + 0.5, 0.16), [0, height - 0.05, 0])
    for (let k = 1; k < floors; k++) box.add(WOOD, WHITE, softBox(w + 0.2, 0.2, d + 0.2, 0.09), [0, 0.55 + k * FLOOR, 0])
    for (const sx of [-1, 1]) box.add(WOOD, WHITE, plate(0.55, height - 0.9, 0.3, 0.1, [1, 4, 1]), [sx * (w / 2 - 0.3), height / 2 + 0.3, d / 2 + 0.03])
    const count = Math.floor((w - 1) / 2.3)
    const middle = Math.floor(count / 2)
    const at = (i) => (i - (count - 1) / 2) * ((w - 1.2) / count)
    const shutters = floors < 3 && !passage ? doorColour : null
    for (let floor = 0; floor < floors; floor++) for (let i = 0; i < count; i++) {
      const y = 1.35 + floor * FLOOR
      const look = { isLit: random() < 0.72, shutters: count < 4 ? shutters : null }
      if (floor || i !== middle) toyWindow(box, at(i), y, d / 2, 1.05, 1.5, look)
      toyWindow(box, at(i), y, -d / 2 - 0.18, 1.05, 1.5, { isLit: random() < 0.4, isPlain: true })
    }
    for (const side of [-1, 1]) box.place([(side * w) / 2, 0, 0], (side * Math.PI) / 2, () => {
      for (let floor = 0; floor < floors; floor++) for (const wx of [-d / 4, d / 4]) toyWindow(box, wx, 1.35 + floor * FLOOR, 0, 1, 1.4, { isLit: random() < 0.6, hasSill: false })
    })
    door(box, at(middle), d / 2, doorColour, passage ? { w: 2.1, h: 2.8 } : {})
    const high = shape === 'hip' ? 3.4 : w * 0.52
    if (shape === 'hip') {
      hipRoof(box, height + 0.1, w, d, high, w * 0.42, roof, seed)
      for (const dx of count > 3 ? [-1.7, 1.7] : [0]) dormer(box, dx, height + 1.15, d / 2 - 1.1, colour, roof)
    } else {
      gableRoof(box, height + 0.1, w, d, high, roof, seed)
      toyWindow(box, 0, height + 0.95, d / 2 + 0.02, 1, 1.2, { isLit: true })
    }
    chimney(box, w * 0.24, height + high * 0.5, -d * 0.12, high * 0.42 + 1)
    bulbs(box, [-w / 2, 0, w / 2].map((bx) => [bx, height - 0.35, d / 2 + 0.42]), { sag: 0.4 })
  }, crooked(height, random.range(-0.45, 0.45)))
}

function dormer(box, x, y, z, colour, roof) {
  box.add(WOOD, colour, softBox(1.5, 1.6, 2, 0.12), [x, y + 0.5, z])
  toyWindow(box, x, y + 0.1, z + 1, 0.75, 0.9, { isPlain: true })
  for (const side of [-1, 1]) {
    box.add(TILES, roof, softBox(1.25, 0.18, 2.4, 0.08), [x + side * 0.46, y + 1.55, z + 0.05], [0, 0, -side * 0.7])
    box.add(SNOW, WHITE_SNOW, softBox(1.1, 0.26, 2.3, 0.12), [x + side * 0.4, y + 1.75, z + 0.02], [0, 0, -side * 0.7])
  }
}
