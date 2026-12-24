import { SCALE } from '../snowman/sizes.js'
import { Family } from '../snowman/Family.js'
import { addPhone } from '../wear/held.js'

/** A family builds a snowman in a park. The player only comes across them. The first pose is where each one starts, see snowman/plan.js. */
export const snowmanFamily = {
  name: 'family with a snowman',
  Actors: Family,
  members: [
    { part: 'father', id: 'm9', size: SCALE.father, at: [0, 0], look: { coat: '#40587f', hat: '#3a3a3e', scarf: '#8a7a62', trousers: '#33363f', shoes: '#3d2819', hair: '#4a3324', bag: '#1f2126' } },
    { part: 'mother', id: 'w11', size: SCALE.mother, at: [0, 0], look: { coat: '#96503b', hat: '#d9d2c4', scarf: '#d9d2c4', trousers: '#2b2b30', shoes: '#2c221c', hair: '#8a6a42', bag: '#5a3a22' }, dress: [(outfit, wearer) => addPhone(outfit, wearer)] },
    { part: 'girl', id: 'c4', size: SCALE.girl, at: [0, 0], look: { coat: '#c4587a', hat: '#e0d8cc', scarf: '#c4587a', trousers: '#3b4356', shoes: '#22242a', hair: '#8a6a42', bag: '#2c3a5a' } },
    { part: 'boy', id: 'c8', size: SCALE.boy, at: [0, 0], look: { coat: '#2f6a4a', hat: '#d0a840', scarf: '#d0a840', trousers: '#33363f', shoes: '#22242a', hair: '#7a5434', bag: '#2c3a5a' } },
  ],
  /** Flat snow beside a path and a lamp: beside the square of Barclay de Tolly, in the park behind the market hall, and in Ülejõe park. */
  spots: [
    { at: [72, 122], heading: -1.2 },
    { at: [160, 62], heading: -1.57 },
    { at: [236, -256], heading: 0.9 },
  ],
}
