import { place } from '../../../square/layout.js'
import { TREES } from '../../festive/hill.js'
import { PRESENTS, SPRUCES } from '../../square/plan.js'
import { sender } from '../heroes/sender.js'
import { FIR, GIFTS_REST } from './rest.js'
import { Copies } from './Copies.js'

/** The first colour of a slot is the one of the paper in the picture. */
const PAPER = '#ece4da'
const GIFT_DYES = {
  coat: [PAPER, '#b3262f', '#2c6e9a', '#2f7a4c'],
  hat: [PAPER, '#2f7f78', '#d88a2a', '#7a4a9c'],
  fur: [PAPER, '#c8586e', '#d9a53a', '#3d63a8'],
  cloth: [PAPER, '#4f8f5c', '#b03540', '#d07a9a'],
}
/** How high the foot of a fir in a wooden box is over the ground, in metres. */
export const IN_BOX = 0.3

/** Presents and small firs of felt, for the encounters of the globe. */
export function things(world) {
  const { ground } = world.city.terrain
  const on = (x, z, up = 0) => [x, ground(x, z) + up, z]
  const piles = PRESENTS.map(({ u, v }, i) => ({ at: on(...place(u, v)), turn: i * 2.4 + 0.5, size: 1.1, look: [1 + (i % 3), 1 + ((i + 1) % 3), 1 + ((i * 2) % 3), 1 + ((i + 2) % 3)] }))
  const firs = [
    ...SPRUCES.map(({ u, v, height }, i) => ({ at: on(...place(u, v), -0.1), turn: i * 1.9, size: height / FIR })),
    ...TREES.map(({ at, height }, i) => ({ at: on(...at, IN_BOX), turn: i * 1.9, size: height / FIR })),
  ]
  const [Gifts, Parcels] = [0, 1].map((k) => piles.filter((_, i) => i % 2 === k))
  return { gifts: new Copies(world, 'gifts', { rest: GIFTS_REST, dyes: GIFT_DYES, places: { Gifts, Parcels, Fir: firs }, prepare: sender(world) }) }
}
