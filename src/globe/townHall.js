import * as THREE from 'three'
import { TOWN_HALL } from './layout.js'
import { WHITE, WHITE_SNOW, bulbs, chimney, crooked, door, hipRoof, toyWindow } from './house.js'
import { ball, bulb, cookie, plate, quilt, rod, softBox, turned } from './toy/shapes.js'
import { BULB, FELT, GLOSS, GLOW, GOLD, SNOW, TILES, WOOD } from './toy/finish.js'

const PINK = ['#e59a94', '#f8cabb']
const RED = '#b0584a'
const ROOF = '#a14a35'
const SLATE = '#33404f'
const GOLDEN = ['#ffc05a']
const [BASE, SECOND, EAVE] = [0.7, 4.9, 12]
const RIDGE = EAVE + 5
/** The middle of the front stands out from the wall and has a gable above it. */
const MIDDLE = { width: 10.5, out: 0.7 }

/** The pink town hall with its clock tower. Its forms are larger and rounder than those of the real one. */
export function townHall(box) {
  const { x, z, width: w, depth: d, turn } = TOWN_HALL
  const front = d / 2
  box.place([x, 0, z], turn, () => {
    box.add(WOOD, '#8f8a94', softBox(w + 0.5, 1, d + 0.5, 0.18, [4, 1, 1]), [0, 0.3, 0])
    box.add(WOOD, RED, softBox(w, SECOND, d, 0.3, [8, 3, 3]), [0, SECOND / 2, 0])
    box.add(WOOD, PINK, softBox(w - 0.2, EAVE - SECOND, d - 0.2, 0.3, [8, 4, 3]), [0, (EAVE + SECOND) / 2, 0])
    box.add(WOOD, RED, softBox(MIDDLE.width, SECOND, 2, 0.25, [3, 3, 1]), [0, SECOND / 2, front - 1 + MIDDLE.out])
    box.add(WOOD, PINK, softBox(MIDDLE.width, EAVE - SECOND + 0.2, 2, 0.25, [3, 4, 1]), [0, (EAVE + SECOND) / 2, front - 1 + MIDDLE.out])
    for (const [y, h, more] of [[SECOND, 0.5, 0.5], [EAVE, 0.7, 0.9]]) {
      box.add(WOOD, WHITE, softBox(w + more, h, d + more, 0.2, [4, 1, 1]), [0, y, 0])
      box.add(WOOD, WHITE, softBox(MIDDLE.width + more, h, 2 + more / 2, 0.2, [3, 1, 1]), [0, y, front - 1 + MIDDLE.out + more / 4])
    }
    columns(box, w, front)
    windows(box, w, d, front)
    hipRoof(box, EAVE + 0.35, w, d, RIDGE - EAVE, w * 0.55, ROOF, 77)
    pediment(box, front + MIDDLE.out)
    entrance(box, front + MIDDLE.out)
    for (const side of [-1, 1]) chimney(box, side * 9.2, RIDGE - 2.4, -1.4, 2.9)
    bulbs(box, [[-w / 2 - 0.3, EAVE - 0.5, front + 0.5], [-MIDDLE.width / 2, EAVE - 0.5, front + 0.5]], { sag: 0, step: 0.5, colours: GOLDEN })
    bulbs(box, [[MIDDLE.width / 2, EAVE - 0.5, front + 0.5], [w / 2 + 0.3, EAVE - 0.5, front + 0.5]], { sag: 0, step: 0.5, colours: GOLDEN })
    tower(box)
  }, crooked(40, 0.9))
}

function columns(box, w, front) {
  const height = EAVE - SECOND
  const at = [[-w / 2 + 0.6, 0], [w / 2 - 0.6, 0], [-MIDDLE.width / 2 - 0.7, 0], [MIDDLE.width / 2 + 0.7, 0], [-MIDDLE.width / 2 + 0.55, 1], [MIDDLE.width / 2 - 0.55, 1], [-1.75, 1], [1.75, 1]]
  for (const [x, isOut] of at) {
    const z = front + (isOut ? MIDDLE.out : 0)
    box.add(WOOD, WHITE, plate(0.85, height - 0.6, 0.45, 0.18, [1, 4, 1]), [x, (EAVE + SECOND) / 2, z])
    for (const y of [SECOND + 0.55, EAVE - 0.6]) box.add(WOOD, WHITE, plate(1.15, 0.4, 0.65, 0.14), [x, y, z])
    // Blocks of red stone below each column.
    for (let k = 0; k < 4; k++) box.add(WOOD, k % 2 ? '#c06a58' : '#9c4a40', plate(1.35, 0.92, 0.4, 0.13), [x, 1.3 + k * 0.96, z])
  }
}

function windows(box, w, d, front) {
  const side = [-1, 1].flatMap((s) => [0, 1, 2].map((k) => s * (MIDDLE.width / 2 + 2 + k * 2.35)))
  for (const [xs, z] of [[side, front], [[-3.35, 0, 3.35], front + MIDDLE.out]]) for (const x of xs) {
    if (x) toyWindow(box, x, 1.5, z, 1.2, 2.2, { isLit: true })
    toyWindow(box, x, SECOND + 0.85, z, 1.15, 1.75, { isLit: Math.abs(x) < 9 })
    toyWindow(box, x, SECOND + 4.05, z, 1.15, 2, { isLit: x !== side[1] && x !== side[4] })
    // A small roof above each window of the second floor.
    box.add(WOOD, WHITE, cookie([[-0.9, 0], [0.9, 0], [0, 0.45]], 0.35, 0.07), [x, SECOND + 2.9, z])
  }
  for (const turn of [-1, 1]) box.place([(turn * w) / 2, 0, 0], (turn * Math.PI) / 2, () => {
    for (const x of [-3, 0, 3]) for (const [y, h] of [[1.5, 2.2], [SECOND + 0.85, 1.75], [SECOND + 4.05, 2]]) toyWindow(box, x, y, 0, 1.15, h, { isLit: (x + y) % 2 < 1, hasSill: false })
  })
  box.place([0, 0, -d / 2], Math.PI, () => {
    for (const x of [-10, -5, 0, 5, 10]) for (const y of [1.5, SECOND + 0.85, SECOND + 4.05]) toyWindow(box, x, y, 0, 1.15, 1.8, { isLit: x === 5, isPlain: true })
  })
}

/** The gable with the white shell and its round window. */
function pediment(box, front) {
  const [half, y, high] = [MIDDLE.width / 2 + 0.6, EAVE + 0.3, 4]
  box.add(WOOD, PINK, cookie([[-half, 0], [half, 0], [0, high]], 4.5, 0.1), [0, y, front - 4.3])
  for (const side of [-1, 1]) {
    const angle = Math.atan2(high, half)
    const long = Math.hypot(high, half) + 0.5
    const [cx, cy] = [(side * half) / 2 + side * 0.1, y + high / 2 + 0.1]
    box.add(WOOD, WHITE, softBox(long, 0.45, 5, 0.16, [3, 1, 1]), [cx, cy, front - 1.95], [0, 0, -side * angle])
    const corners = [[side * (half + 0.3), y + 0.1, front + 0.5], [side * (half + 0.3), y + 0.1, front - 4.4], [0, y + high + 0.38, front - 4.4], [0, y + high + 0.38, front + 0.5]]
    if (side < 0) corners.splice(0, 4, corners[1], corners[0], corners[3], corners[2])
    box.add(TILES, ROOF, quilt(corners, { nu: 4, nv: 3, thick: 0.05 }))
    box.add(SNOW, WHITE_SNOW, quilt(corners, { nu: 12, nv: 5, thick: 0.4, wave: 0.1, seed: 5 + side }))
    bulbs(box, [[side * half, y + 0.25, front + 0.62], [0, y + high + 0.1, front + 0.62]], { sag: 0, step: 0.5, colours: GOLDEN })
  }
  const middle = y + 1.55
  for (let k = 0; k < 9; k++) {
    const a = Math.PI * (0.06 + (k / 8) * 0.88)
    box.add(WOOD, WHITE, rod([Math.cos(a) * 0.5, middle + Math.sin(a) * 0.35, front + 0.22], [Math.cos(a) * 1.75, middle + Math.sin(a) * 1.2, front + 0.22], 0.2, 6))
  }
  box.add(WOOD, WHITE, turned([[0, 0], [0.95, 0], [0.95, 0.2], [0.75, 0.3], [0, 0.3]], 20), [0, middle, front + 0.12], [Math.PI / 2, 0, 0], [1.15, 1, 0.9])
  box.add(GLOW, '#ffc062', new THREE.CircleGeometry(0.66, 20), [0, middle, front + 0.45], [0, 0, 0], [1.15, 0.9, 1])
}

function entrance(box, front) {
  for (let k = 0; k < 4; k++) {
    box.add(WOOD, k % 2 ? '#a79c98' : '#b8aca6', softBox(5.6 - k * 0.7, 0.24, 2.6 - k * 0.5, 0.09), [0, 0.12 + k * 0.2, front + 1.1 - k * 0.25])
  }
  box.place([0, 0.55, 0], 0, () => door(box, 0, front, '#6f2a28', { w: 2, h: 3.1 }))
  for (const side of [-1, 1]) {
    // Small trees in pots beside the steps.
    box.add(WOOD, '#3f62a3', turned([[0.38, 0], [0.55, 0.75], [0.62, 0.8], [0.55, 0.88], [0, 0.88]], 12), [side * 3.5, 0, front + 1.6])
    for (const [y, r] of [[0.85, 0.85], [1.5, 0.65], [2.05, 0.42]]) box.add(FELT, ['#1f4f38', '#3f8a5c'], new THREE.ConeGeometry(r, 1.1, 10), [side * 3.5, y + 0.5, front + 1.6])
    for (let k = 0; k < 9; k++) box.add(BULB, GOLDEN[0], bulb(0.08), [side * 3.5 + Math.cos(k * 2.4) * (0.75 - k * 0.07), 1.05 + k * 0.17, front + 1.6 + Math.sin(k * 2.4) * (0.75 - k * 0.07)])
    flag(box, side * 6.9, front - 0.3, side)
  }
}

/** A blue, black and white flag that hangs from a slanted pole and is folded a little by the wind. */
function flag(box, x, front, side) {
  box.add(GOLD, '#caa45a', rod([x, SECOND + 0.2, front], [x, SECOND + 2, front + 2.2], 0.06))
  ;['#3f7fd0', '#20232c', '#f4f6fa'].forEach((colour, k) => box.place([x, SECOND + 0.72 - k * 0.55, front + 1.25], 0, () => {
    box.add(FELT, colour, softBox(0.08, 0.56, 1.75, 0.03, [1, 1, 6]))
  }, (p) => {
    p.x += side * 0.13 * Math.sin(p.z * 3.4 + k * 0.5)
    p.y += p.z * 0.82
  }))
}

function tower(box) {
  const y = RIDGE - 1.2
  const half = 2.3
  box.add(WOOD, SLATE, softBox(half * 2, 6.4, half * 2, 0.45, [2, 3, 2]), [0, y + 3.2, 0.4])
  box.place([0, y, 0.4], 0, () => {
    for (const at of [1.6, 6.3]) box.add(WOOD, WHITE, softBox(half * 2 + 0.7, 0.5, half * 2 + 0.7, 0.2), [0, at, 0])
    for (const [cx, cz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      box.add(WOOD, SLATE, softBox(0.85, 3.4, 0.85, 0.2), [cx * 1.65, 8.1, cz * 1.65])
      box.add(GOLD, '#e0a94a', ball(0.32, 10), [cx * 2.3, 6.9, cz * 2.3])
      bulbs(box, [[cx * 2.36, 2, cz * 2.36], [cx * 2.36, 6, cz * 2.36]], { sag: 0, step: 0.5, colours: GOLDEN })
    }
    // Warm light in the open room of the bell.
    box.add(GLOW, ['#ff8a2c', '#ffcf7a'], new THREE.CylinderGeometry(0.95, 0.95, 3.2, 10, 1, true), [0, 8.1, 0])
    box.add(GOLD, '#f0b850', turned([[0.95, 0], [0.8, 0.25], [0.6, 0.7], [0.45, 1.15], [0.1, 1.3]], 14), [0, 7.5, 1.35])
    for (let k = 0; k < 4; k++) box.place([0, 0, 0], (k * Math.PI) / 2, () => clock(box, half))
    box.add(WOOD, SLATE, turned([[2.45, 9.7], [2.75, 10], [2.7, 10.35], [2.25, 10.8], [2.05, 11.5], [2.2, 12.2], [2, 13.1], [1.3, 14], [0.7, 14.5], [0.55, 15], [0.8, 15.4], [0.75, 15.9], [0.35, 16.4], [0.12, 17.3], [0, 18.4]], 16))
    // Snow lies on the shoulders of the dome.
    box.add(SNOW, WHITE_SNOW, turned([[2.72, 10.25], [2.86, 10.45], [2.5, 10.85], [2.12, 11]], 16))
    box.add(SNOW, WHITE_SNOW, turned([[1.75, 13.35], [1.82, 13.55], [1.3, 14.2], [0.72, 14.6]], 16))
    box.add(GOLD, '#f2bd55', ball(0.42, 14), [0, 18.2, 0])
    box.add(GOLD, '#f2bd55', rod([0, 18, 0], [0, 20.6, 0], 0.06))
    box.add(GOLD, '#f2bd55', cookie([[0, 0], [1.3, 0.12], [1.05, 0.4], [1.3, 0.7], [0, 0.8]], 0.1, 0.03), [0, 19.6, -0.05])
    for (let k = 0; k < 4; k++) {
      const a = (k + 0.5) * (Math.PI / 2)
      const at = (r, h) => [Math.sin(a) * r, h, Math.cos(a) * r]
      bulbs(box, [at(2.4, 10.8), at(2.2, 11.5), at(2.32, 12.2), at(2.1, 13.1), at(1.4, 14), at(0.8, 14.5)], { sag: 0, step: 0.5, colours: GOLDEN })
    }
  })
}

/** The dial of one side. The time is ten to five, dusk in December. */
function clock(box, out) {
  const [y, z] = [4, out + 0.02]
  box.add(GOLD, '#e0a94a', new THREE.TorusGeometry(1.55, 0.2, 8, 28), [0, y, z + 0.1])
  box.add(GLOW, ['#ffc672', '#ffe7b6'], new THREE.CircleGeometry(1.5, 28), [0, y, z + 0.1])
  for (let h = 0; h < 12; h++) {
    const a = (h / 12) * Math.PI * 2
    box.add(WOOD, '#3a2620', softBox(0.13, h % 3 ? 0.22 : 0.42, 0.08, 0.03), [Math.sin(a) * 1.22, y + Math.cos(a) * 1.22, z + 0.14], [0, 0, -a])
  }
  for (const [turn, long, wide] of [[-Math.PI / 3, 1.05, 0.13], [Math.PI * 0.805, 0.72, 0.19]]) {
    box.add(WOOD, '#3a2620', softBox(wide, long, 0.08, 0.05), [Math.sin(turn) * long * 0.45, y + Math.cos(turn) * long * 0.45, z + 0.2], [0, 0, -turn])
  }
  box.add(GLOSS, '#8a2f2c', ball(0.16, 10), [0, y, z + 0.2])
}
