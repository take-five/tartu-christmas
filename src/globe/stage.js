import { pageCity } from './city.js'
import { tilesFrom } from './circle.js'
import { createGlass } from './glass.js'
import { HAZE, STRENGTH, SUN, layFog } from './light.js'
import { createIceSheet, dressMaterials } from './look.js'
import { preparePage } from './page.js'
import { GLOBE_VIEWS } from './views.js'

/** Tiles within this distance have all details, in metres. */
const DETAIL = 56

/** The centre of Tartu in a snow globe. The fields are explained in src/stage.js. */
export const GLOBE = {
  views: GLOBE_VIEWS,
  fog: HAZE,
  // Thin enough to see the ruins from the river.
  density: () => 0.001,
  preparePage() {
    preparePage()
    layFog()
  },
  createCity: pageCity,
  createLoader: () => null,
  dress(materials, field) {
    dressMaterials(materials)
    materials.water = createIceSheet(field, materials)
  },
  createSky: createGlass,
  // All trees of the hill are loaded at once here, so those far away have fewer triangles.
  trees: (limits) => ({ ...limits, flat: Math.min(limits.flat, 75), sparse: Math.min(limits.sparse, 190) }),
  tiles: { tilesFrom: (x, z, detail = DETAIL) => tilesFrom(x, z, detail), builder: { isGlobe: true } },
  shadow: SUN,
  // The park of the city is outside the glass.
  ambient: { places: { park: [205, -170] }, strength: STRENGTH },
  life: { traffic: true },
}
