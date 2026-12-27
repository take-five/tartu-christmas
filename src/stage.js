import { City } from './city/City.js'
import { ChunkLoader } from './town/ChunkLoader.js'
import { joinTown } from './town/wholeCity.js'
import { VIEWS } from './views.js'
import { FOG, createSky } from './weather/sky.js'

/**
 * What main.js needs to know about the world that it opens. This is the city, and src/globe/stage.js has the same fields for the
 * snow globe. `trees` can change the distances from quality.js, `tiles`, `shadow` and `ambient` are more options for those classes, and `life` names what does not move in this world.
 */
export const CITY = {
  views: VIEWS,
  fog: FOG,
  density: ({ fog }) => fog,
  preparePage() {},
  createCity: (map, heights, town) => joinTown(new City(map, heights), town),
  createLoader: (options) => new ChunkLoader(options),
  dress() {},
  createSky,
  trees: (limits) => limits,
  tiles: {},
  shadow: {},
  ambient: {},
  life: {},
}
