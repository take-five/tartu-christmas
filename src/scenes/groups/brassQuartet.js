import { BrassStory } from '../stories/BrassStory.js'
import { addTrombone, addTrumpet } from '../wear/brass.js'
import { TOWN_HALL_STEPS } from './places.js'

/** Metres ahead of the spot, which is on the ground before the steps: the third step and the landing. The bells of the trumpets are above the shoulders of the trombone players. */
const [FRONT, BACK] = [-1.35, -2.63]
/** The instruments have many triangles, so the players get the simpler models already from these distances in metres. */
const STEPS = [6, 22]
const SCARF = '#8e1f26'
const [BLACK, NAVY, GREY] = ['#2e3036', '#33436b', '#6a6d74']
const DRESS = { trumpet: [addTrumpet], trombone: [addTrombone] }

/** `side` is in metres to the right as the quartet looks. */
const player = (id, plays, side, ahead, coat, hat, extra) => ({
  id, plays, size: 1, at: [side, ahead], faces: side * 0.12, pose: `pose-${plays}Rest`, steps: STEPS,
  look: { coat, hat, scarf: SCARF, trousers: '#2b2d35', shoes: '#1b1715', hair: '#4a3020', bag: '#1f2126', ...extra },
  dress: DRESS[plays],
})

/** Two trumpets and two trombones, as in the recording. They leave both sides of the steps free, because people walk up to the door there. */
export const brassQuartet = {
  name: 'brass quartet',
  piece: 'roseBrass',
  members: [
    player('w6', 'trumpet', -0.42, BACK, NAVY, SCARF, { hair: '#7a5434' }),
    player('m10', 'trumpet', 0.42, BACK, BLACK, '#5a5d66', { hair: '#a8834e' }),
    // The tube of a trombone passes the neck where a scarf would be.
    player('m2', 'trombone', -0.8, FRONT, GREY, '#232a3d', { hair: '#c9c6c0', noScarf: true }),
    player('w9', 'trombone', 0.8, FRONT, BLACK, SCARF, { hair: '#a8834e', noScarf: true }),
  ],
  story: (group, world) => new BrassStory(group, world),
  spots: [TOWN_HALL_STEPS],
}
