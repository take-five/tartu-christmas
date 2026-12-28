import { ANGELS, BRIDGE, DEVILS, HILLFOOT, HOUSE, RUINS, RUUTLI, SQUARE, TOWN, UNIVERSITY } from './districts.js'
import { createClimb, createWave } from './wave.js'

const HIGH = { height: 130, half: 2.8 }
const stage = (district, wave, texts) => ({ id: district.id, district, wave: createWave(wave), beam: HIGH, ...texts })

/**
 * The places that the player wakes, in the order of the way through the town. They can wake in any order. A new place between two others needs one more line here, its part of path/way.js
 * and its things in places.js.
 * `offer` is the line for the key E at the place. `lead` tells a player who comes from the place before it where to go, and `elsewhere` tells
 * it to all others, so it names the place and gives no direction.
 * `beam` is the size of the light above the place, in metres.
 */
export const STAGES = [
  // The bridge is 61 m long, and its lamps take about 3 seconds.
  stage(BRIDGE, { start: 0.6, end: 5.2, reach: 140, grows: 1.3, done: 7 }, {
    offer: 'Light the lantern',
    lead: 'Tartu is frozen. Walk to the light and light the lantern',
    elsewhere: 'The lantern on Kaarsild, the bridge with the arch, is still dark. Walk to the light',
  }),
  stage(HOUSE, { start: 1, end: 3.8, reach: 80, grows: 1.2, done: 5.5 }, {
    offer: 'Knock on the door',
    lead: 'Follow the bird over the bridge to the house that sleeps',
    elsewhere: 'The Leaning House still sleeps, at the end of the square near the river. Walk to the light',
  }),
  {
    ...stage(SQUARE, { start: 0.5, end: 6.7, reach: 240, grows: 1.12, done: 7.8 }, {
      offer: 'Ring the bell',
      lead: 'Walk across the square to the bell rope before the town hall',
      elsewhere: 'The square still sleeps. The bell rope hangs before the town hall. Walk to the light',
    }),
    tree: createClimb({ start: 4.3, end: 6.2, star: 6.4 }),
  },
  stage(RUUTLI, { start: 0.5, end: 6.1, reach: 206, grows: 1.2, done: 7.4 }, {
    offer: 'Light the garland',
    lead: 'Follow the bird to the right of the town hall, into Rüütli street',
    elsewhere: 'The garland in Rüütli street is still dark. Walk to the light',
  }),
  stage(UNIVERSITY, { start: 0.9, end: 7.5, reach: 312, grows: 1.2, done: 8.8 }, {
    offer: 'Wake the owl professor',
    lead: 'Turn left at the corner. The owl of the university sleeps at the end of the street',
    elsewhere: 'The owl professor still sleeps before the university. Walk to the light',
  }),
  stage(HILLFOOT, { start: 0.7, end: 5.2, reach: 125, grows: 1.2, done: 6.5 }, {
    offer: 'Start the music',
    lead: 'Follow the bird down the street to the band at the foot of Toome hill',
    elsewhere: 'The band at the foot of Toome hill still waits. Walk to the light',
  }),
  stage(ANGELS, { start: 0.8, end: 5, reach: 120, grows: 1.2, done: 6.5 }, {
    offer: 'Wake the angel',
    lead: 'Walk up the street. An angel sleeps on the bridge',
    elsewhere: "The angel still sleeps on Angel's Bridge. Walk to the light",
  }),
  stage(DEVILS, { start: 0.8, end: 5, reach: 170, grows: 1.2, done: 6.5 }, {
    offer: 'Wake the devil',
    lead: 'Follow the angel under the bridge to the devil on the next one',
    elsewhere: "The devil still sleeps on Devil's Bridge. Walk to the light",
  }),
  {
    ...stage(RUINS, { start: 0.8, end: 5, reach: 110, grows: 1.2, done: 7 }, {
      offer: 'Ring the great bell',
      lead: 'The great bell hangs in the church ruins. Follow the lanterns',
      elsewhere: 'The great bell in the church ruins on Toome hill is still silent. Walk to the light',
    }),
    beam: { height: 200, half: 5 },
  },
]
/** The wave over the whole town, which follows when the last place is awake. It starts at the great bell, which is at `place`. */
export const FINALE = { id: 'town', place: 'ruins', district: TOWN, wave: createWave({ start: 1, end: 10.5, reach: 960, grows: 1.7, wide: 3, done: 14 }) }
/** What the player reads when it starts by itself. */
export const FINALE_LINE = 'Every place is awake, and the great bell rings by itself'
/** What the player reads when the whole town is awake. */
export const AWAKE_LINE = 'All of Tartu is awake. Take off and look at it from above'
