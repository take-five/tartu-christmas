import { heading, place } from '../../square/layout.js'
import { addCamera } from '../wear/held.js'
import { addWrap } from '../wear/overcoat.js'
import { addBouquet, addButtonhole, addFlowerBand, addWeddingDress } from '../wear/wedding.js'

/** They stand on the steps of the rink, because the ice lies around the fountain. The fountain with the kissing students is behind them. */
export const wedding = {
  name: 'wedding',
  members: [
    {
      id: 'w7', size: 0.97, at: [0.4, 0], faces: 0.22, pose: 'idle-wrap',
      look: { wrapped: true, noHat: true, noScarf: true, coat: '#e9e5dd', hat: '#e9e5dd', scarf: '#e9e5dd', trousers: '#e9e5dd', shoes: '#e9e5dd', hair: '#8a6a42', bag: '#222222' },
      dress: [addWeddingDress, addFlowerBand, (outfit, wearer) => addWrap(outfit, wearer, { colour: '#f1eee8', isFur: true, bottom: [1.0, 0.9] }), addBouquet],
    },
    {
      id: 'm11', size: 1, at: [-0.4, 0], faces: -0.3, poses: ['idle_a', 'idle_b'],
      look: { noHat: true, coat: '#23262e', hat: '#23262e', scarf: '#d9d2c4', trousers: '#1d1f26', shoes: '#121113', hair: '#4a3020', bag: '#222222' },
      dress: [addButtonhole],
    },
    {
      id: 'w12', size: 0.98, at: [0.3, 4.5], faces: Math.PI, pose: 'pose-photo', poses: ['pose-photo', 'pose-photo', 'pose-look'],
      look: { coat: '#4f5540', hat: '#3a3a3e', scarf: '#c08a2f', trousers: '#33363f', shoes: '#2c221c', hair: '#2a1c12', bag: '#1f2126' },
      dress: [addCamera],
    },
  ],
  room: [[0, 2.2], [0.1, 3.2]],
  spots: [{ at: place(1.38, 0), heading: heading(1, 0) }],
}
