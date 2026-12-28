import { loadBuses } from './bus/buses.js'
import { loadCarriage } from './carriage/loadCarriage.js'
import { loadEncounters } from './encounters/loadEncounters.js'
import { loadPeople } from './people/people.js'
import { loadScenes } from './scenes/loadScenes.js'
import { loadTraffic } from './traffic/loadTraffic.js'
import { loadVehicles } from './vehicles/vehicles.js'

/**
 * Loads everything that moves: { people, buses, vehicles, scenes, carriage, encounters }. Each part is null until it is there, and `arrival` tells
 * when the last one has come. The city also works when a part is missing. `lit` resolves when the lamps give light, because
 * the shaders depend on it. `world.interactions` collects what the player can do, see src/interactions/Interactions.js,
 * and `world.photos` takes pictures. `without` { traffic, folk, groups, crowd } leaves out everything that drives.
 * `folk` loads other figures instead of the real people, `groups` are their street scenes, `crowd` has options for the crowd of the square, `more` their encounters, `animals` changes the dog, and `carriage` is another look for the horse carriage.
 * `world.isStill(x, z)` tells where nothing moves.
 */
export function loadLife({ goTo, square, materials, without = {}, ...world }) {
  const life = { people: null, buses: null, vehicles: null, scenes: null, carriage: null, encounters: null }
  const part = (missing, loading) => loading.catch((error) => {
    console.warn(`The town has no ${missing}:`, error)
    return null
  })
  const crowd = () => life.people?.walking ?? []
  const load = async () => {
    const encounters = world.lit.then(() => { life.encounters = loadEncounters({ ...world, square, materials, people: () => life.people, more: without.more }) })
    const people = part('people', loadPeople({ ...world, square, folk: without.folk, crowd: without.crowd })).then((loaded) => { life.people = loaded })
    let roads
    if (!without.traffic) {
      roads = await part('traffic', loadTraffic(world.quality))
      life.buses = await part('buses', loadBuses({ ...world, goTo, people: crowd, cars: () => (life.vehicles ? roads.traffic.cars : []), ...roads }))
      life.vehicles = await part('cars', loadVehicles({ ...world, ...roads, buses: () => life.buses, crowd, claims: () => life.people?.claims ?? [] }))
    }
    await Promise.all([people, encounters])
    if (!life.people) return
    if (life.vehicles) life.people.watch(roads)
    // `tartu.scenes.start('students', [x, z])` starts a scene at once. The names are in src/scenes/groups/groups.js.
    life.scenes = await part('street scenes', loadScenes({ ...world, groups: without.groups, animals: without.animals, people: life.people, traffic: life.vehicles?.traffic }))
    life.carriage = await part('horse carriage', loadCarriage({ ...world, square, look: without.carriage, people: life.people, traffic: life.vehicles?.traffic, buses: () => life.buses?.fleet.buses ?? [] }))
  }
  life.arrival = load()
  return life
}
