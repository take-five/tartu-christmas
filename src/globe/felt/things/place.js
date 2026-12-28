import * as THREE from 'three'
import { place } from '../../../square/layout.js'
import { TREES } from '../../festive/hill.js'
import { COCOA } from '../../festive/streets.js'
import { floorUnder, propFrame } from '../../../square/propFrame.js'
import { BOOTHS, PRESENTS, SPRUCES } from '../../square/plan.js'
import { sender } from '../heroes/sender.js'
import { BOOTH, BOOTH_REST, FIR, GIFTS_REST } from './rest.js'
import { Copies } from './Copies.js'

/** The first colour of a slot is the one of the paper in the picture. */
const PAPER = '#ece4da'
export const GIFT_DYES = {
  coat: [PAPER, '#b3262f', '#2c6e9a', '#2f7a4c'],
  hat: [PAPER, '#2f7f78', '#d88a2a', '#7a4a9c'],
  fur: [PAPER, '#c8586e', '#d9a53a', '#3d63a8'],
  cloth: [PAPER, '#4f8f5c', '#b03540', '#d07a9a'],
}
const CLOTH = '#d8d0c6'
const BOOTH_DYES = {
  coat: ['#a98f6b', '#8a4636', '#46706a', '#5d6487'],
  hat: [CLOTH, '#96222a', '#2a6a44', '#b3802c'],
  cloth: [CLOTH, '#9c2a31', '#275f6c', '#b07a28'],
}
/** The boards with goods on the counter and on the shelf: the place along the booth, the height, and the place to its front, in metres. */
const BOARDS = [...[-1.24, -0.42, 0.4, 1.22].map((s) => [s, 1.06, 0.98]), ...[-1.05, 0, 1.05].map((s) => [s, 1.6, -0.93])]
/** Nobody can tell the goods of a booth from further away, in metres. */
const GOODS_SIGHT = 45

/** How high the foot of a fir in a wooden box is over the ground, in metres. */
export const IN_BOX = 0.3

function market(ground) {
  const places = Object.fromEntries(Object.keys(BOOTH_REST).map((name) => [name, []]))
  for (const { u, v, front, length, width, look, goods } of [...BOOTHS, COCOA]) {
    const f = propFrame(u, v, ...front)
    const y = floorUnder(f, length / 2, width / 2, ground)
    places.Booth.push({ at: [f.x, y, f.z], turn: f.angle, size: 1 / BOOTH, look })
    BOARDS.forEach(([s, up, d], i) => {
      const [x, , z] = f.at(s, 0, d)
      places[goods[i % goods.length]].push({ at: [x, y + up, z], turn: f.angle + 0.12 * Math.sin(i * 5 + u), look, size: 1.22, sight: GOODS_SIGHT, close: 0.6 })
    })
  }
  return places
}

/** Booths, presents and small firs of felt, for the encounters of the globe. */
export function things(world) {
  const { ground } = world.city.terrain
  const on = (x, z, up = 0) => [x, ground(x, z) + up, z]
  const piles = PRESENTS.map(({ u, v }, i) => ({ at: on(...place(u, v)), turn: i * 2.4 + 0.5, size: 1.1, look: [1 + (i % 3), 1 + ((i + 1) % 3), 1 + ((i * 2) % 3), 1 + ((i + 2) % 3)] }))
  const firs = [
    ...SPRUCES.map(({ u, v, height }, i) => ({ at: on(...place(u, v), -0.1), turn: i * 1.9, size: height / FIR })),
    ...TREES.map(({ at, height }, i) => ({ at: on(...at, IN_BOX), turn: i * 1.9, size: height / FIR })),
  ]
  const [Gifts, Parcels] = [0, 1].map((k) => piles.filter((_, i) => i % 2 === k))
  const prepare = sender(world)
  return {
    market: new Copies(world, 'booth', { rest: BOOTH_REST, dyes: BOOTH_DYES, places: market(ground), glow: { value: new THREE.Vector3(3.2, 0, 0) }, prepare }),
    gifts: new Copies(world, 'gifts', { rest: GIFTS_REST, dyes: GIFT_DYES, places: { Gifts, Parcels, Fir: firs }, prepare }),
  }
}
