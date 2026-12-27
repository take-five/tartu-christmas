import { CASE, MusicianStory } from '../stories/MusicianStory.js'
import { addViolin, addViolinCase } from '../wear/violin.js'

/** A violinist on Küüni street with an open case for coins. */
export const musician = {
  name: 'musician',
  piece: 'bourree',
  members: [
    {
      id: 'm9', size: 1, at: [0, 0], pose: 'pose-violinRest',
      look: { coat: '#8c7350', hat: '#7d2f2a', scarf: '#8a7a62', trousers: '#3b3f4a', shoes: '#2c221c', hair: '#3d2a1c', bag: '#1f2126', noScarf: true },
      dress: [addViolin, addViolinCase],
    },
  ],
  room: [CASE],
  story: (group, world) => new MusicianStory(group, world),
  /** Two places before the shop windows, and one on the side of the park. The tractor passes them with room to spare. */
  spots: [
    { at: [115.7, 158.9], heading: 2.29 },
    { at: [139.4, 186], heading: 2.29 },
    { at: [86.9, 108.2], heading: -0.84 },
  ],
}
