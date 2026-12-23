import { addBag } from '../wear/loads.js'

const BROWN = { colour: '#8a6a46', trim: '#d9cfba' }
const RED = { colour: '#8c1f26', trim: '#e0d6c2' }
const GREEN = { colour: '#24503c', trim: '#d8c79c' }
const WHITE = { colour: '#d6d2c8', trim: '#a3262a' }
const BLUE = { colour: '#2c3f6b', trim: '#c9cdd2' }
const LARGE = [0.36, 0.38, 0.14]
const MIDDLE = [0.28, 0.32, 0.12]
const SMALL = [0.2, 0.24, 0.1]
const ROLLS = [{ at: [0.02, 0.06], radius: 0.028, length: 0.5, colour: '#a3262a' }, { at: [-0.02, -0.05], radius: 0.026, length: 0.46, colour: '#c9a042' }]

const MEMBERS = [
  { id: 'w2', size: 0.98, back: 0, side: -0.62, look: { coat: '#96503b', scarf: '#d9d2c4', trousers: '#33363f', hair: '#1a1310' },
    bags: [['L', { size: LARGE, ...BROWN, gifts: ROLLS }], ['L', { size: SMALL, ...RED, turn: 0.2, out: 0.13 }], ['R', { size: MIDDLE, ...WHITE, turn: -0.1 }]] },
  { id: 'm1', size: 1, back: 0.25, side: 0.62, look: { coat: '#3a5145', hat: '#4c4840', scarf: '#8a7a62', trousers: '#34425c', hair: '#1a1310' },
    bags: [['L', { size: LARGE, ...GREEN, turn: 0.12 }], ['R', { size: LARGE, ...RED }], ['R', { size: MIDDLE, ...BLUE, turn: -0.15, out: 0.14 }]] },
  { id: 'w4', size: 0.96, back: 1.9, side: -0.1, look: { coat: '#40587f', hat: '#a3262a', scarf: '#a3262a', trousers: '#2b2b30', hair: '#a8834e' },
    bags: [['L', { size: MIDDLE, ...BLUE }], ['R', { size: LARGE, ...BROWN, turn: 0.1 }], ['R', { size: SMALL, ...GREEN, turn: -0.2, out: 0.13 }]] },
]

// Nobody drops a parcel, because there is no recording of a person who bends down and picks something up.
export const shoppers = {
  name: 'shoppers',
  /** They come from the shops of Kaubamaja. */
  isOneWay: true,
  pace: 0.94,
  members: MEMBERS.map(({ bags, look, ...rest }) => ({
    ...rest,
    hold: 'carry',
    look: { hat: '#3a3a3e', shoes: '#2c221c', bag: '#1f2126', ...look },
    dress: [(outfit, wearer) => bags.forEach(([side, bag]) => addBag(outfit, wearer, side, bag))],
  })),
}
