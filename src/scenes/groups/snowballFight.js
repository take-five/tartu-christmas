import { SnowballStory } from '../stories/SnowballStory.js'
import { addSnowballs } from '../wear/snow.js'

const child = (id, height, at, coat, hat, trousers, scarf = hat) => ({
  id, height, at,
  faces: at[0] < 0 ? -Math.PI / 2 : Math.PI / 2,
  look: { coat, hat, scarf, trousers, shoes: '#22242a', hair: '#7a5434', bag: '#2c3a5a' },
})

/** Two teams of schoolchildren on Toome hill. The first two are one team. */
export const snowballFight = {
  name: 'snowball fight',
  members: [
    child('c6', 1.34, [-2.6, 1.1], '#c8452e', '#2f4f9a', '#2f3440'),
    child('c1', 1.27, [-2.2, -1.5], '#3a7a8a', '#e0d8cc', '#3b4356'),
    child('c2', 1.38, [2.5, 1.4], '#d09a2c', '#2f6a4a', '#33363f'),
    child('c4', 1.3, [2.7, -1.2], '#7a3f8a', '#d06a8a', '#2b2f3a', '#7a3f8a'),
  ],
  dress(outfit, members) {
    members.forEach((member, i) => addSnowballs(outfit, outfit.wearers[i], member))
  },
  /** Others do not walk through the fight. */
  room: [[0, 0], [-1.2, 0], [1.2, 0]],
  story: (group, world) => new SnowballStory(group, world),
  /** Flat open snow near a path and a lamp: north of the cathedral, in the middle of the hill, and before the anatomical theatre. */
  spots: [
    { at: [-375, -53], heading: 0 },
    { at: [-342, -11], heading: 0.4 },
    { at: [-267, 103], heading: 1.2 },
  ],
}
