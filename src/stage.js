import { City } from './city/City.js'
import { ChunkLoader } from './town/ChunkLoader.js'
import { joinTown } from './town/wholeCity.js'
import { VIEWS } from './views.js'
import { FOG, createSky } from './weather/sky.js'

/**
 * What main.js needs to know about the world that it opens. This is the city, and src/globe/stage.js has the same fields for the
 * snow globe. `trees` can change the distances from quality.js, `tiles`, `shadow` and `ambient` are more options for those classes, and `life` names what does not move in this world.
 * `light` can change the light field before the materials are made. `isStill(x, z)` tells where people and things do not move, and where nobody makes a sound.
 * `sounds` can have `createParts(parts, city)` in the place of src/sound/cityParts.js, `prepare(context)` for the sounds that they need, and `leftOut`, names of recordings that nobody plays.
 * The page waits `longestWait` milliseconds for people and vehicles after the city is there.
 * With `preparesAll`, everything is drawn once behind the cover of the page. The city has too many different things for that.
 * `createStory` adds what happens only in this world, with update(dt).
 */
export const CITY = {
  views: VIEWS,
  fog: FOG,
  density: ({ fog }) => fog,
  preparePage() {},
  createCity: (map, heights, town) => joinTown(new City(map, heights), town),
  createLoader: (options) => new ChunkLoader(options),
  light() {},
  dress() {},
  createSky,
  trees: (limits) => limits,
  tiles: {},
  shadow: {},
  ambient: {},
  life: {},
  sounds: {},
  isStill: () => false,
  createStory: () => null,
  preparesAll: false,
  longestWait: 10_000,
}
