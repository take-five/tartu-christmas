import * as THREE from 'three'
import { rng } from '../random.js'
import { STALL } from './layout.js'
import { WHITE_SNOW, bulbs } from './house.js'
import { ball, cookie, plate, quilt, rod, softBox, turned } from './toy/shapes.js'
import { FELT, GLOSS, GLOW, SNOW, WOOD } from './toy/finish.js'

const HEART = Array.from({ length: 18 }, (_, k) => {
  const a = (k / 18) * Math.PI * 2
  return [Math.sin(a) ** 3, (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) / 16]
})
export const heart = (size, depth, bevel = 0.04) => cookie(HEART.map(([x, y]) => [x * size, y * size]), depth, bevel)

/** What the stalls sell. Each function puts one piece at a place on the counter. */
const GOODS = {
  hearts(box, x, y, z, k) {
    box.add(WOOD, '#a5622f', heart(0.24, 0.12), [x, y + 0.28, z], [-0.35, 0, k % 2 ? 0.15 : -0.12])
    box.add(WOOD, '#fff3e2', new THREE.TorusGeometry(0.12, 0.02, 5, 12), [x, y + 0.3, z + 0.15], [-0.35, 0, 0])
  },
  mugs(box, x, y, z, k) {
    const colour = ['#c8333c', '#e8b04a', '#3f7a9a'][k % 3]
    box.add(GLOSS, colour, turned([[0.15, 0], [0.19, 0.04], [0.19, 0.36], [0.16, 0.38], [0.15, 0.3], [0, 0.3]], 12), [x, y, z])
    box.add(GLOSS, colour, new THREE.TorusGeometry(0.11, 0.035, 6, 10), [x + 0.2, y + 0.19, z])
  },
  mittens(box, x, y, z, k) {
    const colour = ['#c8333c', '#2f7f86', '#e8b04a', '#e9e2d6'][k % 4]
    box.add(FELT, colour, ball(0.2, 10), [x, y + 0.32, z], [-0.2, 0, 0], [0.8, 1.15, 0.45])
    box.add(FELT, colour, ball(0.09, 7), [x + 0.17, y + 0.3, z], [0, 0, -0.5], [0.8, 1.3, 0.8])
    box.add(FELT, '#fff3e2', turned([[0.13, 0], [0.15, 0.03], [0.15, 0.13], [0.12, 0.15]], 9), [x, y, z], [0, 0, 0], [1, 1, 0.6])
  },
  baubles(box, x, y, z, k) {
    box.add(GLOSS, ['#d8343f', '#f2b84a', '#3f7fc4', '#c8437e', '#3f9a78'][k % 5], ball(0.21, 12), [x, y + 0.2, z])
  },
}

/** A stall of the Christmas market with a striped roof. */
export function stall(box, { x, z, turn, stripe, goods, seed }) {
  const random = rng(seed * 17)
  const { width: w, depth: d } = STALL
  const [half, front] = [w / 2, d / 2]
  box.place([x, 0, z], turn, () => {
    for (let k = 0; k < 7; k++) box.add(WOOD, k % 2 ? '#a8693d' : '#b97b4a', plate(w / 7 - 0.03, 1.15, 0.2, 0.06), [(k - 3) * (w / 7), 0.6, front - 0.1], [0, 0, random.range(-0.02, 0.02)])
    for (const side of [-1, 1]) box.add(WOOD, '#a8693d', softBox(0.2, 1.15, d - 0.2, 0.06), [side * (half - 0.08), 0.6, 0])
    box.add(WOOD, '#d9a873', softBox(w + 0.4, 0.17, 0.95, 0.07), [0, 1.24, front - 0.2])
    box.add(WOOD, '#8a5432', softBox(w - 0.1, 2.9, 0.18, 0.06), [0, 1.45, -front + 0.1])
    box.add(GLOW, ['#e8762a', '#ffc06a'], new THREE.PlaneGeometry(w - 0.6, 1.3), [0, 2.05, -front + 0.21])
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) box.add(WOOD, '#8a5432', rod([sx * (half - 0.08), 0, sz * (front - 0.12)], [sx * (half - 0.08), sz > 0 ? 2.75 : 3.2, sz * (front - 0.12)], 0.11))
    // The cloth of the roof, with a hem in tongues.
    const [y0, y1, z0, z1] = [2.7, 3.55, front + 0.65, -front - 0.25]
    const count = 8
    const wide = (w + 0.7) / count
    for (let k = 0; k < count; k++) {
      const left = -(w + 0.7) / 2 + k * wide
      const colour = k % 2 ? '#f6ecdc' : stripe
      box.add(FELT, colour, quilt([[left, y0, z0], [left + wide, y0, z0], [left + wide, y1, z1], [left, y1, z1]], { nu: 3, nv: 5, thick: 0.12 }))
      box.add(FELT, colour, new THREE.CylinderGeometry(wide / 2, wide / 2, 0.09, 12), [left + wide / 2, y0 - 0.12, z0 - 0.02], [Math.PI / 2, 0, 0], [1, 1, 1.15])
    }
    box.add(SNOW, WHITE_SNOW, quilt([[-half - 0.35, y0 + 0.42, z0 - 1], [half + 0.35, y0 + 0.42, z0 - 1], [half + 0.35, y1 + 0.08, z1], [-half - 0.35, y1 + 0.08, z1]], { nu: 14, nv: 5, thick: 0.34, wave: 0.55, seed }))
    for (let row = 0; row < 2; row++) for (let k = 0; k < 8; k++) GOODS[goods](box, (k - 3.5) * 0.47 + random.range(-0.03, 0.03), 1.32, front - 0.42 + row * 0.42, k + row * 3)
    // Large samples hang under the roof.
    for (let k = 0; k < 3; k++) {
      const hx = (k - 1) * 1.25
      box.add(FELT, '#5a2f28', rod([hx, 2.7, front + 0.1], [hx, 2.35, front + 0.1], 0.02, 4))
      GOODS[goods](box, hx, 1.98, front + 0.1, k + 1)
    }
    bulbs(box, [[-half - 0.3, y0 - 0.2, z0 + 0.1], [0, y0 - 0.2, z0 + 0.1], [half + 0.3, y0 - 0.2, z0 + 0.1]], { sag: 0.18, step: 0.4, size: 0.085 })
  }, (p) => { p.x += 0.05 * Math.sin(seed * 2) * p.y })
}
