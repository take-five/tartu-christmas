import { addRope } from '../wear/loads.js'

/** Metres between two pairs, from the middle of the rope to a child, and from a teacher to the next pair. */
const [GAP, BESIDE, TEACHER] = [0.95, 0.4, 1.15]
// All six models with a jacket. The height is that of children of four to six years.
const CHILDREN = [
  { id: 'c4', height: 1.13, coat: '#b3262c', hat: '#d0a840' }, { id: 'c6', height: 1.08, coat: '#2f4f9a', hat: '#c0392e' },
  { id: 'c2', height: 1.16, coat: '#2f6a4a', hat: '#3a6ab0' }, { id: 'c1', height: 1.1, coat: '#c4587a', hat: '#e0d8cc' },
  { id: 'c8', height: 1.07, coat: '#c98a24', hat: '#8a4a9a' }, { id: 'c5', height: 1.18, coat: '#3a4a5a', hat: '#c0392e' },
  { id: 'c1', height: 1.05, coat: '#6a3f7a', hat: '#d06a8a' }, { id: 'c2', height: 1.09, coat: '#d05a2a', hat: '#2f7a5a' },
  { id: 'c6', height: 1.14, coat: '#4a8a8a', hat: '#d0a840' }, { id: 'c4', height: 1.09, coat: '#7a2a3a', hat: '#e0d8cc' },
]
const TEACHERS = [{ id: 'w1', size: 0.98, coat: '#40587f', hat: '#7f8b96' }, { id: 'w8', size: 0.97, coat: '#6b3036', hat: '#3a3a3e' }]
const LEGS = ['#33363f', '#3b4356', '#403c38', '#54432f']
const HAIR = '#7a5434'

const pairs = CHILDREN.length / 2
const child = ({ id, height, coat, hat }, i) => {
  const left = i % 2 === 0
  return {
    id, height,
    back: TEACHER + (i >> 1) * GAP,
    side: left ? -BESIDE : BESIDE,
    // The rope is between the two children.
    hold: left ? 'rope-right' : 'rope-left',
    look: { coat, hat, scarf: hat, trousers: LEGS[i % LEGS.length], shoes: '#22242a', hair: HAIR, bag: '#2c3a5a', vest: true, hatBand: i % 3 === 0 },
  }
}
const teacher = ({ id, size, coat, hat }, i) => ({
  id, size, hold: 'carry',
  back: i ? TEACHER * 2 + (pairs - 1) * GAP : 0,
  side: i ? -0.2 : 0.2,
  look: { coat, hat, scarf: '#d9d2c4', trousers: '#33363f', shoes: '#3d2819', hair: HAIR, bag: '#5a3a22', vest: true },
})

export const kindergarten = {
  name: 'kindergarten',
  pace: 0.72,
  /** They leave the tree and do not come back. */
  isOneWay: true,
  /** The kindergartens close at about six, and the parents come before that. */
  until: 17.25,
  /** The children stay beside the rope, so the group keeps its form on a narrow path. */
  isTied: true,
  members: [teacher(TEACHERS[0], 0), ...CHILDREN.map(child), teacher(TEACHERS[1], 1)],
  dress(outfit) {
    const [first, ...rest] = outfit.wearers
    const last = rest.pop()
    // Two people in line hold the ends with the hand on the side of the rope.
    addRope(outfit, { ends: [[first, 'L'], [last, 'R']], pairs: Array.from({ length: pairs }, (_, i) => [[rest[i * 2], 'R'], [rest[i * 2 + 1], 'L']]) })
  },
}
