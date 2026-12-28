import * as THREE from 'three'
import { place } from '../../../square/layout.js'
import { CLOTH as TABLE, CUPS, TEA, TREES } from '../../festive/hill.js'
import { COCOA } from '../../festive/streets.js'
import { floorUnder, propFrame } from '../../../square/propFrame.js'
import { BAUBLES, BOOTHS, PRESENTS, SLEDS, SPRUCES } from '../../square/plan.js'
import { sender } from '../heroes/sender.js'
import { BENCH, BOOTH, BOOTH_REST, FIR, GIFTS_REST, MUG, SLEDGE_REST, SQUARE_REST, TEAPOT } from './rest.js'
import { Copies } from './Copies.js'
import { SLEDGE_DYES } from './Sledges.js'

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
/** The slot `coat` is the glass of the balls, and `cloth` is the wool of blankets and mugs. */
const SQUARE_DYES = {
  coat: ['#e0ae52', '#b8202e', '#2f56b0', '#7a3496'],
  cloth: ['#e0d6c4', '#a82a34', '#2c6a78', '#3c7048'],
}
/** The boards with goods on the counter and on the shelf: the place along the booth, the height, and the place to its front, in metres. */
const BOARDS = [...[-1.24, -0.42, 0.4, 1.22].map((s) => [s, 1.06, 0.98]), ...[-1.05, 0, 1.05].map((s) => [s, 1.6, -0.93])]
/** Nobody can tell the goods of a booth from further away, in metres. */
const GOODS_SIGHT = 34
/** The same for a bench. */
const BENCH_SIGHT = 90
/** The sledges on the square are for grown figures, so they are larger than those of the children. */
const SLED = 1.55
/** The mugs of the fox stand on the counter: the height, the distance to the front of the booth, and from mug to mug, in metres. */
const ROW = { up: 1.06, front: 0.12, apart: 0.23, size: 1.35 }

/** How high the foot of a fir in a wooden box is over the ground, in metres. */
export const IN_BOX = 0.3

/** The size of the shade below each model, across and deep, in metres of the model. Its edge is soft, so it is wider than the thing. */
const SHADE = { Booth: [2.75, 2.2], Gifts: [1.75, 1.55], Parcels: [1.75, 1.55], Fir: [1.9, 1.9], Bench: [1.25, 0.62], Wood: [0.8, 1.25] }

/** The shade of a fir away from the lamps of the square is smaller and weaker, or it is a black square on the blue snow of the frozen town. */
const IN_STREET = { dark: 0.4, spread: 0.72 }

/** The shades of the copies in `places`. Each one lies on the slope of the ground. `dark` is its strength from 0 to 1, which is the height of the matrix, and `spread` a factor for its size. */
export function shadesOf(places, ground) {
  return Object.entries(places).flatMap(([name, copies]) => (SHADE[name] ? copies : []).map(({ at: [x, , z], turn = 0, size = 1, dark = 1, spread = 1 }) => {
    const [wide, deep] = SHADE[name].map((metres) => metres * size * spread)
    const across = (dx, dz, long) => new THREE.Vector3(dx * long, ground(x + (dx * long) / 2, z + (dz * long) / 2) - ground(x - (dx * long) / 2, z - (dz * long) / 2), dz * long)
    const [right, back] = [across(Math.cos(turn), -Math.sin(turn), wide), across(Math.sin(turn), Math.cos(turn), deep)]
    return new THREE.Matrix4().makeBasis(right, new THREE.Vector3(0, dark, 0), back).setPosition(x, ground(x, z) + 0.03, z)
  }))
}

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

const wool = (i) => [0, 0, 0, i % 4]

/** Glass balls, benches and hot drinks. */
function square({ benches, terrain: { ground } }) {
  const f = propFrame(COCOA.u, COCOA.v, ...COCOA.front)
  const counter = floorUnder(f, COCOA.length / 2, COCOA.width / 2, ground) + ROW.up
  const mugs = Array.from({ length: Math.floor((COCOA.length - 0.3) / ROW.apart) + 1 }, (_, i) => {
    const [x, , z] = f.at(-COCOA.length / 2 + 0.2 + i * ROW.apart, 0, COCOA.width / 2 + ROW.front)
    return { at: [x, counter, z], turn: f.angle + 0.5 * Math.sin(i * 7), size: ROW.size / MUG, look: wool(i + 1), sight: GOODS_SIGHT, close: 0.35 }
  })
  const table = ground(...TEA) + TABLE
  const small = { sight: GOODS_SIGHT, close: 0.35 }
  return {
    Ball: BAUBLES.map(({ u, v, r, look }) => { const [x, z] = place(u, v); return { at: [x, ground(x, z), z], turn: u, size: r, look: [look, 0, 0, 0] } }),
    Bench: benches.map(({ x, z, facing }, i) => ({ at: [x, ground(x, z), z], turn: Math.atan2(...facing), size: 1 / BENCH, look: wool(1 + (i % 3)), sight: BENCH_SIGHT })),
    Mug: [...mugs, ...CUPS.map(([dx, dz], i) => ({ at: [TEA[0] + dx, table, TEA[1] + dz], turn: i * 2, size: 1 / MUG, look: wool(i + 1), ...small }))],
    Teapot: [{ at: [TEA[0], table, TEA[1]], size: 1 / TEAPOT, ...small }],
  }
}

/** Booths, presents, benches, glass balls and small firs of felt, for the encounters of the globe. */
export function things(world) {
  const { ground } = world.city.terrain
  const on = (x, z, up = 0) => [x, ground(x, z) + up, z]
  const piles = PRESENTS.map(({ u, v }, i) => ({ at: on(...place(u, v)), turn: i * 2.4 + 0.5, size: 1.1, look: [1 + (i % 3), 1 + ((i + 1) % 3), 1 + ((i * 2) % 3), 1 + ((i + 2) % 3)] }))
  const firs = [
    ...SPRUCES.map(({ u, v, height }, i) => ({ at: on(...place(u, v), -0.1), turn: i * 1.9, size: height / FIR })),
    ...TREES.map(({ at, height }, i) => ({ at: on(...at, IN_BOX), turn: i * 1.9, size: height / FIR, ...IN_STREET })),
  ]
  const [Gifts, Parcels] = [0, 1].map((k) => piles.filter((_, i) => i % 2 === k))
  const prepare = sender(world)
  const [stalls, others, furniture] = [market(ground), { Gifts, Parcels, Fir: firs }, square(world.city)]
  const sledges = { Wood: SLEDS.map(({ u, v, turn }) => ({ at: on(...place(u, v)), turn: propFrame(u, v, Math.cos(turn), Math.sin(turn)).angle, size: SLED, look: [1, 0, 0, 0] })) }
  return {
    market: new Copies(world, 'booth', { rest: BOOTH_REST, dyes: BOOTH_DYES, places: stalls, shades: shadesOf(stalls, ground), glow: { value: new THREE.Vector3(3.2, 0, 0) }, prepare }),
    gifts: new Copies(world, 'gifts', { rest: GIFTS_REST, dyes: GIFT_DYES, places: others, shades: shadesOf({ ...others, ...furniture, ...sledges }, ground), prepare }),
    furniture: new Copies(world, 'square', { rest: SQUARE_REST, dyes: SQUARE_DYES, places: furniture, prepare }),
    sledges: new Copies(world, 'sledges', { rest: SLEDGE_REST, dyes: SLEDGE_DYES, places: sledges, prepare }),
  }
}
