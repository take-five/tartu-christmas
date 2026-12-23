import { heading, place } from '../../square/layout.js'
import { SantaStory } from '../stories/SantaStory.js'
import { addShortHair } from '../wear/headwear.js'
import { addPhone } from '../wear/held.js'
import { addBeard, addSack, addSantaCoat, addSantaHat } from '../wear/santa.js'

const hasHat = (wearer) => wearer.body.some(({ part }) => part === 'hat')
const SANTA = {
  id: 'm3', size: 1.03, width: 1.12, at: [0, 0], pose: 'pose-sack',
  look: { coat: '#c01b22', trousers: '#2a1c1c', shoes: '#141212', hair: '#e8e4dc', hat: '#e8e4dc', scarf: '#a3161c', bag: '#222222', noHat: true },
  dress: [
    (outfit, wearer) => hasHat(wearer) && addShortHair(outfit, wearer, '#f2efe9'),
    (outfit, wearer) => addSantaCoat(outfit, wearer, { waist: wearer.joints.Pelvis.origin.y + 0.13 }),
    addSantaHat,
    addBeard,
    addSack,
  ],
}
const HAIR = '#7a5434'
const child = (id, height, at, faces, coat, hat, { scarf = hat, ...extra } = {}) => ({ id, height, at, faces, look: { coat, hat, scarf, trousers: '#33363f', shoes: '#22242a', hair: HAIR, bag: '#2c3a5a' }, ...extra })
const adult = (id, size, at, faces, coat, hat, scarf, extra) => ({ id, size, at, faces, look: { coat, hat, scarf, trousers: '#33363f', shoes: '#2c221c', hair: '#4a3020', bag: '#1f2126' }, ...extra })

/** The first five are in the picture or take it, see SantaStory. The others wait for their turn. */
export const santa = {
  name: 'Santa',
  isAlways: true,
  members: [
    SANTA,
    // This model has the scarf below its hood, so little strips of it show.
    child('c4', 1.12, [0.52, 0.22], 0.1, '#2f6a8a', '#d0a840', { scarf: '#2f6a8a' }),
    child('c6', 1.26, [0.95, 0.08], 0.2, '#c98a24', '#2f7a5a'),
    adult('w2', 0.98, [0.15, 3.1], Math.PI, '#96503b', '#3a3a3e', '#d9d2c4', { pose: 'pose-photo', dress: [(outfit, wearer) => addPhone(outfit, wearer)] }),
    adult('m6', 1, [-1.7, 4.6], Math.PI * 0.86, '#3a5145', '#2b2d33', '#7f8b96', { poses: ['idle_a', 'idle_b', 'talk_a'] }),
    child('c1', 1.2, [-1.05, 4.75], Math.PI * 0.95, '#6a3f7a', '#e0d8cc', { poses: ['idle_a', 'idle_b'] }),
    adult('w9', 0.97, [1.6, 4.9], -Math.PI * 0.87, '#40587f', '#a3262a', '#a3262a', { poses: ['idle_a', 'idle_b'] }),
    child('c8', 1.02, [1.02, 4.75], -Math.PI * 0.93, '#7a2a3a', '#3a6ab0', { poses: ['idle_a', 'idle_b'] }),
  ],
  /** Others do not walk through the picture. */
  room: [[0, 1.4], [0.5, 2.2]],
  story: (group, world) => new SantaStory(group, world),
  /** He stands at the first one, where the player sees him at the start of the game. */
  spots: [
    { at: place(98.6, 2.7), heading: heading(1, 0) },
    { at: place(12.2, 0), heading: heading(-1, 0) },
  ],
}
