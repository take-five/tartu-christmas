import { CASE, MusicianStory } from '../stories/MusicianStory.js'
import { addViolin, addViolinCase } from '../wear/violin.js'

/** A violinist on Küüni street with an open case for coins. */
export const musician = {
  name: 'musician',
  members: [
    {
      id: 'm9', size: 1, at: [0, 0], pose: 'pose-violinRest',
      look: { coat: '#4a3a2c', hat: '#6b2f2a', scarf: '#8a7a62', trousers: '#2b2d33', shoes: '#1b1715', hair: '#3d2a1c', bag: '#1f2126', noScarf: true },
      dress: [addViolin, addViolinCase],
    },
  ],
  room: [CASE],
  story: (group, world) => new MusicianStory(group, world),
  spots: [
    { at: [66.9, 85.8], heading: -0.84 },
    { at: [90.9, 112.6], heading: -0.84 },
    { at: [137, 164.2], heading: -0.85 },
  ],
}
