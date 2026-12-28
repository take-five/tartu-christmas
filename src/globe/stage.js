import { BoxCulling, standing } from './BoxCulling.js'
import { pageCity } from './city.js'
import { tilesFrom } from './circle.js'
import { FarParts } from './FarParts.js'
import { loadFolk } from './felt/loadFolk.js'
import { heroes } from './felt/heroes/heroes.js'
import { toyCarriage } from './felt/heroes/carriage/toyCarriage.js'
import { sewAnimal } from './felt/livestock.js'
import { things } from './felt/things/place.js'
import { FELT_SCENES } from './felt/scenes.js'
import { feltShops } from './felt/shopPictures.js'
import { DULL } from './dullLight.js'
import { createGlass } from './glass.js'
import { QUIET } from './magic/magic.js'
import { HAZE, STRENGTH, SUN, layFog } from './light.js'
import { createIceSheet, dressMaterials } from './look.js'
import { preparePage } from './page.js'
import { Gathering } from './path/Gathering.js'
import { Otters } from './path/Otters.js'
import { VISITORS } from './square/visitors.js'
import { globeSounds } from './sound/globeSounds.js'
import { wayScenes } from './path/scenes/index.js'
import { GLOBE_VIEWS, startOf } from './views.js'
import { createChoice } from '../ui/choice.js'
import { Wake } from './wake/Wake.js'
import { createStory } from './wake/story.js'
import { showAll, showWake, wakeField } from './wake/shader.js'
import { place } from '../square/layout.js'

/** Tiles within this distance have all details, in metres. */
const DETAIL = 56

const wake = new Wake(createChoice('tartu-globe-awake'))
let story = null

/** The centre of Tartu in a snow globe. The fields are explained in src/stage.js. */
export const GLOBE = {
  // A visitor who comes back stands at the last place that they woke.
  views: [startOf(wake), ...GLOBE_VIEWS],
  fog: HAZE,
  // Thin enough to see the ruins from the river.
  density: () => 0.001,
  preparePage() {
    preparePage()
    layFog()
  },
  createCity: pageCity,
  createLoader: () => null,
  light(field, { terrain }) {
    wakeField(field, terrain.ground)
    field.dull = DULL
    showWake(wake)
  },
  dress(materials, field) {
    dressMaterials(materials, field)
    feltShops(materials.tex)
    materials.water = createIceSheet(field, materials)
  },
  createSky: createGlass,
  // All trees of the hill are loaded at once here, so those far away have fewer triangles.
  trees: (limits) => ({ ...limits, flat: Math.min(limits.flat, 75), sparse: Math.min(limits.sparse, 190) }),
  tiles: { tilesFrom: (x, z, detail = DETAIL) => tilesFrom(x, z, detail), builder: { isGlobe: true }, quiet: QUIET, farParts: new FarParts() },
  shadow: SUN,
  // The park of the city is outside the glass.
  ambient: {
    places: { park: [205, -170], asleep: place(-4, 3) },
    strength: { ...STRENGTH, asleep: STRENGTH.square },
    // The light of the lamps on the square comes when the wave has passed the player.
    nameOf: (zone, x, z) => (wake.isAwake(x, z) ? zone : 'asleep'),
    // The pictures of the frozen and of the lit town are both there from the start.
    prepare(zone) {
      if (zone) showAll(zone === 'asleep' ? 'asleep' : 'awake')
      else showWake(wake)
    },
  },
  life: { traffic: true, folk: loadFolk, groups: FELT_SCENES, crowd: VISITORS, more: (world) => ({ ...heroes(world, wake), ...story.puppets, otters: new Otters(world, wake), gathering: new Gathering(world, wake), ...wayScenes(world, wake), ...things(world) }), animals: sewAnimal, carriage: toyCarriage },
  sounds: globeSounds(wake),
  isStill: (x, z) => !wake.isAwake(x, z),
  createStory(world) {
    new BoxCulling(world.scene, standing(world.scene, world.materials))
    return (story = createStory(wake, world))
  },
  preparesAll: true,
  // A thing that comes after the start stops the page at its first draw, so the globe waits longer than the city.
  longestWait: 60_000,
}
