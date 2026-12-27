import * as THREE from 'three'
import { FOUNTAIN, RINK } from './layout.js'
import { WHITE, WHITE_SNOW, bulbs } from './house.js'
import { ball, rod, softBox, turned } from './toy/shapes.js'
import { FELT, GLOSS, SNOW, WOOD } from './toy/finish.js'
import { heart } from './stall.js'

/** The fountain without its two students. Only their shoes left marks in the snow on the block. */
export function fountain(box) {
  box.place([FOUNTAIN.x, 0, FOUNTAIN.z], 0, () => {
    const stone = ['#7b7f93', '#a9a6b0']
    box.add(WOOD, stone, turned([[2.9, 0], [3, 0.15], [2.75, 0.3], [2.6, 0.75], [2.85, 0.9], [2.85, 1.08], [2.5, 1.12], [2.35, 0.85], [0, 0.85]], 32))
    // The water froze in the middle of a wave.
    box.add(GLOSS, '#8fc3e0', turned([[2.4, 0.86], [1.8, 0.93], [1.3, 0.88], [0.8, 1.05], [0, 1.05]], 28))
    box.add(WOOD, stone, turned([[1.05, 0.8], [0.85, 1], [0.7, 1.6], [0.95, 1.8], [1.1, 1.95], [1.1, 2.1], [0, 2.12]], 20))
    for (let k = 0; k < 9; k++) {
      const a = (k / 9) * Math.PI * 2
      const long = 0.5 + 0.35 * Math.sin(k * 2.7) ** 2
      box.add(GLOSS, '#b9dcf0', new THREE.ConeGeometry(0.11, long, 6), [Math.cos(a) * 1.05, 1.95 - long / 2, Math.sin(a) * 1.05], [Math.PI, 0, 0])
    }
    box.add(SNOW, WHITE_SNOW, new THREE.TorusGeometry(2.68, 0.19, 7, 36), [0, 1.1, 0], [Math.PI / 2, 0, 0], [1, 1, 0.8])
    box.add(SNOW, WHITE_SNOW, turned([[1.12, 0], [1.14, 0.12], [0.9, 0.24], [0, 0.26]], 18), [0, 2.08, 0])
    for (const [x, z, turn] of [[-0.42, 0.1, 1.3], [-0.42, -0.22, 1.4], [0.35, 0.12, -1.4], [0.35, -0.16, -1.3]]) box.add(FELT, '#5d6f9e', ball(0.17, 9), [x, 2.335, z], [0, turn, 0], [0.6, 0.12, 1.15])
    sign(box)
  })
}

/** A small sign tells where they are: a heart and an arrow to the ice. It reads the same from both sides. */
function sign(box) {
  for (const turn of [0.35, 0.35 + Math.PI]) box.place([0.1, 2.25, 0], turn, () => {
    box.add(WOOD, '#7a4e36', rod([0, 0, 0], [0, 1.1, 0], 0.06))
    box.add(WOOD, '#e8c48a', softBox(1.5, 0.85, 0.12, 0.06), [0, 1.35, 0.03], [0, 0, 0.09])
    box.add(WOOD, '#c8333c', heart(0.24, 0.06, 0.02), [-0.38, 1.33, 0.1], [0, 0, 0.09])
    // An arrow to the ice.
    for (const from of [[0.3, 1.68], [0.1, 1.38], [0.52, 1.36]]) box.add(WOOD, '#33404f', rod([...from, 0.11], [0.3, 1.14, 0.11], 0.05, 6))
    box.add(SNOW, WHITE_SNOW, softBox(1.4, 0.16, 0.24, 0.08), [-0.03, 1.83, 0.03], [0, 0, 0.09])
  })
}

/** The low wall of the rink, with posts and bulbs. */
export function boards(box) {
  const parts = 32
  const { radius } = RINK
  box.place([RINK.x, 0, RINK.z], 0, () => {
    for (let k = 0; k < parts; k++) {
      const a = (k / parts) * Math.PI * 2
      const wide = (2 * Math.PI * radius) / parts
      box.place([Math.sin(a) * radius, 0, Math.cos(a) * radius], a, () => {
        box.add(WOOD, k % 2 ? '#b8433c' : WHITE, softBox(wide * 1.01, 0.62, 0.24, 0.09), [0, 0.26, 0], [0, 0, k % 3 ? 0.012 : -0.015])
      })
    }
    box.add(SNOW, WHITE_SNOW, new THREE.TorusGeometry(radius, 0.21, 6, 72), [0, 0.58, 0], [Math.PI / 2, 0, 0], [1, 1, 0.62])
    const posts = Array.from({ length: 9 }, (_, k) => [Math.sin((k / 8) * Math.PI * 2 + 0.2) * (radius + 0.32), 0, Math.cos((k / 8) * Math.PI * 2 + 0.2) * (radius + 0.32)])
    for (const [x, , z] of posts.slice(1)) {
      // Posts like sugar canes.
      for (let k = 0; k < 13; k++) box.add(GLOSS, k % 2 ? '#f6ecdc' : '#cf3a40', turned([[0.13, 0], [0.145, 0.03], [0.145, 0.24], [0.13, 0.27]], 9), [x, k * 0.265, z])
      box.add(SNOW, WHITE_SNOW, ball(0.24, 10), [x, 3.5, z], [0, 0, 0], [1, 0.75, 1])
    }
    bulbs(box, posts.map(([x, , z]) => [x, 3.35, z]), { step: 0.75, sag: 0.6, size: 0.11, isNear: true })
  })
}
