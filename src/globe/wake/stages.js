import { RIVER, SQUARE, TOWN } from './districts.js'
import { createClimb, createWave } from './wave.js'

/**
 * The way of the player through the town, in this order. A new place between two others needs one more line here and its things in story.js.
 * `offer` is the line for the key E at the place, and `lead` tells the player where to go before it.
 * `beam` is the size of the light above the place, in metres.
 */
export const STAGES = [
  {
    id: SQUARE.id,
    district: SQUARE,
    wave: createWave({ start: 0.5, end: 5.4, reach: 185, grows: 1.12, done: 7.6 }),
    tree: createClimb({ start: 4.3, end: 6.2, star: 6.4 }),
    beam: { height: 130, half: 2.8 },
    offer: 'Ring the bell',
    lead: 'Tartu is frozen. Walk to the light before the town hall and ring the bell',
  },
  {
    id: RIVER.id,
    district: RIVER,
    // The bridge is 61 m long, and its lamps take about 2 seconds.
    wave: createWave({ start: 0.7, end: 6.2, reach: 210, grows: 1.7, done: 8 }),
    beam: { height: 150, half: 4 },
    offer: 'Light the lantern',
    lead: 'The light on Kaarsild is waiting, at the river end of the square. Follow the small lanterns',
  },
  {
    id: TOWN.id,
    district: TOWN,
    wave: createWave({ start: 1, end: 9.5, reach: 800, grows: 1.7, wide: 3, done: 14 }),
    // It has to be seen from the river, 640 m away.
    beam: { height: 300, half: 10 },
    offer: 'Ring the great bell',
    lead: 'The great bell is waiting in the ruins on Toome hill, behind the town hall. Follow the small lanterns',
  },
]
/** What the player reads when the whole town is awake. */
export const AWAKE_LINE = 'All of Tartu is awake. Take off and look at it from above'
