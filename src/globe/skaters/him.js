import * as THREE from 'three'
import { FELT, GLOSS, WOOD } from '../toy/finish.js'
import { ball, cord, softBox, turned } from '../toy/shapes.js'
import { Doll } from './Doll.js'

const HAIR = '#7a4528'
const COAT = ['#1f6a72', '#3795a0']

/** The tall student. He is all legs and scarf, with a student cap, and the ice is not his friend. */
export function createHim(puppet) {
  const doll = new Doll(puppet, { hip: 0.86, neck: 0.8, shoulder: [0.3, 0.62], arm: 0.42, leg: 0.36, stance: 0.13, head: 0.43, scarf: 1.35 }, { skin: '#f2c49c', sleeve: '#2f8791', mitten: '#d8573a', trousers: '#4a4460', boot: '#7a4a32', iris: '#3f7a4c' })
  const coat = puppet.on(doll.body)
  // A coat like a pear, narrow at the shoulders.
  coat.add(FELT, COAT, turned([[0.02, -0.16], [0.36, -0.17], [0.4, -0.12], [0.385, 0.05], [0.345, 0.3], [0.33, 0.55], [0.27, 0.72], [0.14, 0.82], [0, 0.83]], 20))
  coat.add(FELT, '#e8d9b8', new THREE.TorusGeometry(0.385, 0.045, 7, 22), [0, -0.13, 0], [Math.PI / 2, 0, 0])
  for (let k = 0; k < 3; k++) coat.add(GLOSS, '#e8b45a', ball(0.052, 9), [0.03, 0.12 + k * 0.17, 0.375 - k * 0.018], [0, 0, 0], [1, 1, 0.5])
  for (const side of [-1, 1]) coat.add(FELT, '#19575e', softBox(0.19, 0.06, 0.06, 0.028), [side * 0.2, 0.02, 0.335], [0.05, side * 0.5, side * 0.06])
  scarfOf(doll, puppet, ['#e8612f', '#f7ead2'], 0.13)

  const head = puppet.on(doll.head)
  const [r, y] = [0.43, 0.387]
  // A nose that is red from the cold.
  head.add(WOOD, '#ee9079', ball(0.1, 14), [0, y - r * 0.12, r * 1.07], [0, 0, 0], [0.95, 0.95, 1.25])
  head.add(FELT, HAIR, ball(0.445, 18), [0, y + 0.06, -0.065], [0, 0, 0], [1.03, 0.98, 0.95])
  // Hair stands out below the cap on all sides.
  for (let k = 0; k < 13; k++) {
    const a = Math.PI * (0.02 + (k / 12) * 1.96) + Math.PI / 2
    const isFront = Math.sin(a) > 0.45
    head.add(FELT, HAIR, ball(0.13, 9), [Math.cos(a) * r * 0.93, y + r * (isFront ? 0.72 : 0.32), Math.sin(a) * r * 0.88], [0.4 * Math.sin(a), 0, -Math.cos(a) * 0.5], [0.85, isFront ? 0.75 : 1.6, 0.8])
  }
  head.add(FELT, HAIR, cord([[0.02, y + r * 0.78, r * 0.75], [0.12, y + r * 0.72, r * 1.05], [0.26, y + r * 0.62, r * 0.96]], 0.07, 8, 7))
  // The cap of a student: flat and wide on top, with a band in three colours and a short peak.
  head.place([-0.03, y + r * 0.72, -0.05], 0, (cap) => {
    cap.add(FELT, '#e8b13c', turned([[0.36, 0], [0.37, 0.17], [0.5, 0.26], [0.51, 0.31], [0.44, 0.36], [0, 0.38]], 24), [0, 0, 0], [-0.1, 0, 0.13])
    for (const [h, colour] of [[0.03, '#2f5f9a'], [0.075, '#f7f2e6'], [0.12, '#26262e']]) cap.add(FELT, colour, new THREE.TorusGeometry(0.368, 0.027, 6, 26), [-h * 0.13, h, h * 0.1], [Math.PI / 2 - 0.1, 0.13, 0])
    cap.add(GLOSS, '#22222c', ball(0.3, 16), [0, 0.0, 0.29], [0.28, 0, 0.13], [0.95, 0.09, 0.62])
    cap.add(FELT, '#26262e', ball(0.05, 8), [-0.05, 0.38, -0.03])
  })
  return doll
}

/** Two turns around the neck, a knot, and the tail with a fringe that Scarf moves. */
export function scarfOf(doll, puppet, colours, r) {
  const { neck, scarf: long } = doll.size
  const box = puppet.on(doll.body)
  for (const [k, up] of [[0, -0.05], [1, 0.05]]) {
    box.add(FELT, colours[k], new THREE.TorusGeometry(0.24 - k * 0.02, r * 0.75, 9, 22), [0, neck + up, -0.01], [Math.PI / 2 + (k ? 0.12 : -0.1), k ? 0.08 : -0.06, 0], [1, 1, 0.85])
  }
  box.add(FELT, colours[0], ball(r * 1.05, 10), [0.03, neck - 0.02, -0.27])
  const tail = doll.scarf.along(puppet)
  const stripes = 8
  for (let k = 0; k < stripes; k++) tail.add(FELT, colours[k % 2], softBox(r * 1.9, long / stripes + 0.012, r * 0.62, r * 0.28, [1, 2, 1]), [0, -((k + 0.5) / stripes) * long, 0])
  for (let k = -2; k <= 2; k++) tail.add(FELT, colours[0], softBox(r * 0.24, 0.13, r * 0.24, 0.015), [k * r * 0.38, -long - 0.05, 0])
}
