import { heading, place } from '../../square/layout.js'
import { addFlag, addPhone } from '../wear/held.js'

const LISTENS = ['idle_a', 'idle_b']
const PICTURES = ['pose-photo', 'idle_a', 'pose-photo', 'pose-look']

/** They look at the guide, who has the town hall behind. `at` is [to the side of the guide, in front of the guide] in metres. */
const TOURISTS = [
  { id: 'w6', size: 0.97, at: [-1.25, 2.05], look: { coat: '#a3482f', hat: '#d9d2c4', scarf: '#d9d2c4', trousers: '#2b2b30', shoes: '#2c221c', hair: '#4a3324', bag: '#5a3a22' } },
  { id: 'm5', size: 1, at: [-0.45, 2.5], pictures: true, look: { coat: '#3f5a4a', hat: '#2b2d33', scarf: '#c08a2f', trousers: '#33363f', shoes: '#2c221c', hair: '#3a2a1c', bag: '#1f2126', carried: 'pack' } },
  { id: 'w3', size: 0.98, at: [0.4, 2.1], pictures: true, look: { coat: '#57636b', hat: '#a3262a', scarf: '#a3262a', trousers: '#2b2b30', shoes: '#2c221c', hair: '#6b4a2c', bag: '#1f2126' } },
  { id: 'm8', size: 0.99, at: [1.3, 2.45], look: { coat: '#5a4a3a', hat: '#40587f', scarf: '#40587f', trousers: '#2b2b30', shoes: '#1b1715', hair: '#6b665f', bag: '#1f2126' } },
  { id: 'w4', size: 0.96, at: [0.95, 3.35], pictures: true, look: { coat: '#40405f', hat: '#d9d2c4', scarf: '#7f8b96', trousers: '#33363f', shoes: '#2c221c', hair: '#2a1c12', bag: '#5a3a22' } },
]

export const tour = {
  name: 'tour',
  members: [
    {
      id: 'm12', size: 1, at: [0, 0], pose: 'pose-flagTalk', poses: ['pose-flagTalk', 'pose-flagTalk', 'pose-flag'],
      look: { coat: '#b0791f', hat: '#2b2d33', scarf: '#2b2d33', trousers: '#2b2b30', shoes: '#1b1715', hair: '#4a3020', bag: '#1f2126' },
      dress: [addFlag],
    },
    ...TOURISTS.map(({ pictures, ...who }) => ({
      ...who,
      faces: Math.atan2(who.at[0], -who.at[1]),
      poses: pictures ? PICTURES : LISTENS,
      dress: pictures ? [(outfit, wearer) => addPhone(outfit, wearer)] : [],
    })),
  ],
  room: [[0, 1.1]],
  spots: [{ at: place(-34.3, -8), heading: heading(1, 0) }],
}
