import { heading, place } from '../../square/layout.js'
import { PhoneStory } from '../stories/PhoneStory.js'
import { addPhone } from '../wear/held.js'

/** The man stands on the right of the woman and has the phone. PhoneStory moves both. */
export const couple = {
  name: 'couple',
  members: [
    {
      id: 'm10', size: 1, at: [0.31, 0], pose: 'pose-pair',
      look: { coat: '#40587f', hat: '#3a3a3e', scarf: '#8a7a62', trousers: '#33363f', shoes: '#2c221c', hair: '#8a6a42', bag: '#1f2126' },
      dress: [(outfit, wearer) => addPhone(outfit, wearer, { isAway: () => wearer.person.isPhoneAway })],
    },
    {
      id: 'w10', size: 0.98, at: [-0.31, 0], pose: 'pose-paired',
      look: { coat: '#8c2f3a', hat: '#d9d2c4', scarf: '#d9d2c4', trousers: '#2b2b30', shoes: '#2c221c', hair: '#8a4a26', bag: '#5a3a22' },
    },
  ],
  room: [[0, 1.3], [0, 2.2]],
  story: (group, world) => new PhoneStory(group, world),
  spots: [
    // The pavilion with the garlands is behind them, and a lamp lights their faces.
    { at: place(18, -15.2), heading: heading(-0.38, -0.92) },
    { at: place(17.6, 15), heading: heading(-0.8, 0.6) },
  ],
}
