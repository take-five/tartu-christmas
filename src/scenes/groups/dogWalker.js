import { PettingStory } from '../stories/PettingStory.js'
import { addLead } from '../wear/lead.js'
import { addMitten } from '../wear/mitten.js'

/** Somebody walks an Estonian Hound, and the player can pet it. */
export const dogWalker = {
  name: 'person with a dog',
  pace: 0.85,
  // The dog comes last, because it has no clothes.
  members: [
    { id: 'm7', size: 0.98, back: 0.8, side: 0.42, hold: 'lead', look: { coat: '#4a5a3a', hat: '#b98a2e', scarf: '#b98a2e', trousers: '#2f3440', shoes: '#3a2a1e', hair: '#5a4028', bag: '#1f2126' } },
    { animal: 'dog', back: 0, side: -0.36 },
  ],
  story: (group, world) => new PettingStory(group, world),
  dress(outfit, [, dog]) {
    addLead(outfit, outfit.wearers[0], 'L', dog.animal)
    addMitten(outfit, () => dog.hand)
  },
}
