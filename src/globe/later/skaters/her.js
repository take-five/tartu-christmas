import * as THREE from 'three'
import { FELT, GLOSS, WOOD } from '../toy/finish.js'
import { ball, cord, turned } from '../toy/shapes.js'
import { Doll } from './Doll.js'
import { scarfOf } from './him.js'

const HAIR = '#c9702c'

/** The small student. She is round like a bell, with braids, and she skates like the wind. */
export function createHer(puppet) {
  const doll = new Doll(puppet, { hip: 0.6, neck: 0.66, shoulder: [0.24, 0.5], arm: 0.32, leg: 0.25, stance: 0.12, head: 0.45, scarf: 0.95 }, { skin: '#f8d2b0', sleeve: '#cf3650', mitten: '#f2e6cf', trousers: '#5b3a55', boot: '#f0e2ca', iris: '#3a6fa8', blush: '#f08478' })
  const coat = puppet.on(doll.body)
  coat.add(FELT, ['#b32242', '#e2506a'], turned([[0.02, -0.12], [0.3, -0.13], [0.52, -0.26], [0.56, -0.2], [0.5, -0.02], [0.37, 0.18], [0.27, 0.36], [0.27, 0.5], [0.2, 0.62], [0, 0.68]], 24))
  // White fur along the hem and the front.
  for (let k = 0; k < 20; k++) {
    const a = (k / 20) * Math.PI * 2
    coat.add(FELT, '#fff6e8', ball(0.1, 7), [Math.sin(a) * 0.535, -0.22 + (k % 2) * 0.015, Math.cos(a) * 0.535], [0, 0, 0], [1, 0.85, 1])
  }
  for (let k = 0; k < 3; k++) coat.add(GLOSS, '#f3c35e', ball(0.05, 9), [0, 0.06 + k * 0.15, [0.44, 0.335, 0.285][k]], [0, 0, 0], [1, 1, 0.6])
  scarfOf(doll, puppet, ['#f0b63c', '#f6d98a'], 0.115)

  const head = puppet.on(doll.head)
  const [r, y] = [0.45, 0.405]
  head.add(WOOD, '#f09a86', ball(0.065, 12), [0, y - r * 0.1, r * 1.03])
  // A parting in the middle, and two braids that stand out.
  for (const side of [-1, 1]) {
    head.add(FELT, HAIR, ball(0.3, 14), [side * 0.19, y + r * 0.62, r * 0.42], [0.5, side * 0.5, side * -0.45], [1, 0.42, 0.85])
    head.add(FELT, HAIR, ball(0.2, 12), [side * r * 0.9, y + r * 0.08, 0.02], [0, 0, side * 0.1], [0.5, 1.35, 0.95])
    for (let k = 0; k < 5; k++) head.add(FELT, HAIR, ball(0.115 - k * 0.008, 10), [side * (r * 1.02 + 0.03 + k * 0.095), y - r * 0.3 - k * 0.085 + k * k * 0.013, -0.03], [0, 0, side * 0.7], [0.9, 1.05, 0.9])
    head.add(FELT, '#3fa394', new THREE.TorusGeometry(0.07, 0.035, 6, 12), [side * (r * 1.02 + 0.48), y - r * 0.3 - 0.215, -0.03], [0, side * 1.1, 0])
    head.add(FELT, HAIR, ball(0.09, 9), [side * (r * 1.02 + 0.57), y - r * 0.3 - 0.2, -0.03], [0, 0, side * 1.1], [0.8, 1.4, 0.8])
    // Freckles.
    for (const [fx, fy] of [[0.13, -0.2], [0.19, -0.26], [0.23, -0.18]]) head.add(WOOD, '#d98a5e', ball(0.016, 6), [side * fx, y + r * fy * 1.1 - 0.01, r * 0.98 - fx * 0.3], [0, 0, 0], [1, 1, 0.5])
  }
  head.add(FELT, HAIR, ball(0.47, 18), [0, y + 0.03, -0.075], [0, 0, 0], [1.03, 1, 0.95])
  // A knitted cap in ribs, with a large pompom.
  head.place([0, y + r * 0.5, -0.07], 0, (cap) => {
    const ribs = 18
    for (let k = 0; k < ribs; k++) {
      const a = (k / ribs) * Math.PI * 2
      cap.add(FELT, k % 2 ? '#4fb8a6' : '#3fa394', cord([[0.44, 0, 0], [0.43, 0.16, 0], [0.33, 0.33, 0], [0.16, 0.43, 0], [0, 0.46, 0]].map(([d, h]) => [Math.sin(a) * d, h, Math.cos(a) * d]), 0.075, 7, 5), [0, 0, 0], [-0.16, 0, -0.08])
    }
    cap.add(FELT, '#f7ecd8', new THREE.TorusGeometry(0.47, 0.1, 9, 28), [0, 0.02, 0.01], [Math.PI / 2 - 0.16, 0.08, 0])
    cap.add(FELT, '#fffaf0', ball(0.17, 12), [0.05, 0.55, -0.1])
    for (let k = 0; k < 14; k++) {
      const [a, h] = [k * 2.4, 1 - (k / 13) * 2]
      const d = Math.sqrt(1 - h * h) * 0.14
      cap.add(FELT, '#fffaf0', ball(0.075, 6), [0.05 + Math.cos(a) * d, 0.55 + h * 0.14, -0.1 + Math.sin(a) * d])
    }
  })
  return doll
}
