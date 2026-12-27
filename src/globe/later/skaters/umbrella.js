import { FELT, GOLD, WOOD } from '../toy/finish.js'
import { ball, cord, geometryOf, rod } from '../toy/shapes.js'

const RIBS = 8
const RADIUS = 1.3
const HIGH = 0.55
/** The cloth is this far above the hand. */
export const POLE = 1.45

/** One part of the cloth between two ribs. Its edge hangs higher in the middle. `isInside` turns it to the ground. */
function panel(isInside) {
  const [position, index] = [[], []]
  const [across, down] = [4, 5]
  for (let j = 0; j <= down; j++) for (let i = 0; i <= across; i++) {
    const [r, a] = [j / down, ((i / across) * Math.PI * 2) / RIBS]
    const sag = Math.sin((i / across) * Math.PI) * r
    const d = RADIUS * r * (1 - 0.07 * sag)
    position.push(Math.sin(a) * d, HIGH * (1 - r ** 1.9) + 0.09 * sag * r - (isInside ? 0.02 : 0), Math.cos(a) * d)
  }
  for (let j = 0; j < down; j++) for (let i = 0; i < across; i++) {
    const k = j * (across + 1) + i
    const quad = [k, k + across + 1, k + across + 2, k, k + across + 2, k + 1]
    index.push(...(isInside ? quad.toReversed() : quad))
  }
  return geometryOf(position, index)
}

/** The umbrella of the sculpture on Raekoja plats, in felt. The hand holds it at 0. */
export function umbrella(box) {
  for (let k = 0; k < RIBS; k++) {
    const a = (k / RIBS) * Math.PI * 2
    for (const isInside of [false, true]) box.add(FELT, k % 2 ? '#f7ead2' : '#e3a92f', panel(isInside), [0, POLE - HIGH + 0.25, 0], [0, a, 0])
    box.add(WOOD, '#7a4a32', ball(0.05, 7), [Math.sin(a) * RADIUS, POLE - HIGH + 0.24, Math.cos(a) * RADIUS])
  }
  box.add(WOOD, '#7a4a32', rod([0, -0.25, 0], [0, POLE + 0.2, 0], 0.035, 7))
  box.add(GOLD, '#e8b45a', ball(0.07, 9), [0, POLE + 0.32, 0])
  box.add(WOOD, '#7a4a32', cord([[0, -0.22, 0], [0, -0.36, 0], [0.09, -0.44, 0], [0.18, -0.36, 0]], 0.045, 10, 7))
}
