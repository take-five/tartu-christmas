import { ANGELS, BRIDGE, DEVILS, HILLFOOT, HOUSE, RUUTLI, SQUARE, TOWN, UNIVERSITY } from './districts.js'
import { createClimb, createWave } from './wave.js'

const HIGH = { height: 130, half: 2.8 }
const stage = (district, wave, texts) => ({ id: district.id, district, wave: createWave(wave), beam: HIGH, ...texts })

/**
 * The way of the player through the town, in this order. A new place between two others needs one more line here, its part of path/way.js
 * and its things in places.js.
 * `offer` is the line for the key E at the place, and `lead` tells the player where to go before it.
 * `beam` is the size of the light above the place, in metres.
 */
export const STAGES = [
  // The bridge is 61 m long, and its lamps take about 3 seconds.
  stage(BRIDGE, { start: 0.6, end: 5.2, reach: 140, grows: 1.3, done: 7 }, {
    offer: 'Light the lantern',
    lead: 'Tartu is frozen. Walk to the light and light the lantern',
  }),
  stage(HOUSE, { start: 1, end: 3.8, reach: 80, grows: 1.2, done: 5.5 }, {
    offer: 'Knock on the door',
    lead: 'Follow the bird over the bridge to the house that sleeps',
  }),
  {
    ...stage(SQUARE, { start: 0.5, end: 5.4, reach: 185, grows: 1.12, done: 7.6 }, {
      offer: 'Ring the bell',
      lead: 'Walk across the square to the bell rope before the town hall',
    }),
    tree: createClimb({ start: 4.3, end: 6.2, star: 6.4 }),
  },
  stage(RUUTLI, { start: 0.5, end: 4.6, reach: 110, grows: 1.2, done: 6 }, {
    offer: 'Light the garland',
    lead: 'Follow the bird to the right of the town hall, into Rüütli street',
  }),
  stage(UNIVERSITY, { start: 0.9, end: 5.2, reach: 125, grows: 1.2, done: 6.5 }, {
    offer: 'Wake the owl professor',
    lead: 'Turn left at the corner. The owl of the university sleeps at the end of the street',
  }),
  stage(HILLFOOT, { start: 0.7, end: 5.2, reach: 125, grows: 1.2, done: 6.5 }, {
    offer: 'Start the music',
    lead: 'Follow the bird down the street to the band at the foot of Toome hill',
  }),
  stage(ANGELS, { start: 0.8, end: 5, reach: 120, grows: 1.2, done: 6.5 }, {
    offer: 'Wake the angel',
    lead: 'Walk up the street. An angel sleeps on the bridge',
  }),
  stage(DEVILS, { start: 0.8, end: 5, reach: 170, grows: 1.2, done: 6.5 }, {
    offer: 'Wake the devil',
    lead: 'Follow the angel under the bridge to the devil on the next one',
  }),
  {
    ...stage(TOWN, { start: 1, end: 9.5, reach: 800, grows: 1.7, wide: 3, done: 14 }, {
      offer: 'Ring the great bell',
      lead: 'The last bell hangs in the church ruins. Follow the lanterns',
    }),
    beam: { height: 200, half: 5 },
  },
]
/** What the player reads when the whole town is awake. */
export const AWAKE_LINE = 'All of Tartu is awake. Take off and look at it from above'
