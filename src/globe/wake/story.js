import { lightStringAnchors } from '../../square/square.js'
import { archFir } from '../festive/arch.js'
import { frameFir } from '../festive/bellFrame.js'
import { KAARSILD, bridgeFir } from '../festive/bridge.js'
import { lanternFir } from '../festive/bigLantern.js'
import { firMesh } from '../festive/fir.js'
import { ropeFir } from '../festive/ropePost.js'
import { SUN } from '../light.js'
import { Beacon } from '../path/Beacon.js'
import { Lead, createLeadLine } from '../path/Lead.js'
import { TrailLights } from '../path/TrailLights.js'
import { TRAILS, postsOn } from '../path/trails.js'
import { Shutters } from './Shutters.js'
import { Sparks } from './Sparks.js'
import { FLIGHTS } from './flights.js'
import { createWakeMenu } from './menu.js'
import { createPlaces } from './places.js'
import { showWake, wakeUniforms } from './shader.js'

/** The player can use the thing of a stage from this far, in metres. */
const REACH = 7
/** This close they can also have walked past it, and need not look at it. */
const BESIDE = 2.5
/** The cold light from the window of the room is this much stronger while the town sleeps, because no lamp lights the snow. */
const MOONLIGHT = 1.45
/** Frames behind the cover of the page in which everything is drawn once, so that nothing is compiled during a wave. */
const WARM = 3
/** The bells of a stage move for this long after the press, in seconds. */
const MOVES = 60

/** Wakes the town stage by stage: the things of each place, the light that leads there, and what flies and opens while a wave runs. */
export function createStory(wake, { scene, city, field, materials, walker, interactions, shadow, life }) {
  const { terrain, terrain: { ground, walk } } = city
  const places = createPlaces({ city, materials })
  const feet = Object.fromEntries(Object.entries(places).map(([id, { foot }]) => [id, foot]))
  const firs = [city.magic.bend.moved(archFir(ground)), ropeFir(ground), lanternFir(ground), frameFir(ground), bridgeFir({ ring: city.landmarks.find(({ id }) => id === KAARSILD).ring, ground })].map((matrices) => firMesh(matrices, field))
  const shutters = new Shutters(ground, materials.wood)
  const points = materials.bulbs.uniforms
  const eaves = lightStringAnchors(city).flat()
  const sparks = Object.fromEntries(wake.stages.map(({ id, district: { from }, wave, tree }) => {
    const arrives = (x, z) => wave.timeAt(Math.hypot(x - from[0], z - from[1]))
    const eye = [from[0], walk(...from, 50), from[1]]
    return [id, new Sparks((put) => FLIGHTS[id]?.(put, { ground, walk, arrives, eaves, tree }), { arrives, eye, points })]
  }))
  const posts = postsOn(terrain)
  const beacon = new Beacon(feet)
  // The ways share the lanterns of the square, so the first way is the beginning of the second one, back to front.
  const trails = new TrailLights({ river: posts.slice(0, TRAILS.river.length).toReversed(), rest: posts }, feet)
  const flying = [...Object.values(sparks).map(({ mesh }) => mesh), shutters.mesh, beacon.mesh, ...Object.values(trails.meshes)]
  scene.add(...firs, ...Object.values(places).flatMap(({ meshes }) => meshes), trails.group, ...flying.filter(({ parent }) => !parent))

  const calm = matchMedia('(prefers-reduced-motion: reduce)')
  interactions.add(() => {
    const { turn } = wake
    if (!turn) return []
    const at = feet[turn.id]
    const { x, z } = Math.hypot(walker.x - at.x, walker.z - at.z) < BESIDE ? walker : at
    return [{ x, z, reach: REACH, text: turn.offer, act: () => wake.ring() }]
  })
  createWakeMenu(wake)
  const lead = new Lead()
  const showLead = createLeadLine(lead)

  /** The stage of the last press and the seconds since then. They go on after the wave, because a bell still swings. */
  let pressed = null
  let since = null
  let time = 0
  let left = WARM
  const [first] = wake.stages
  const figures = () => {
    const { people, encounters } = life
    const pair = encounters?.pair ? [encounters.pair.at, encounters.pair.at] : []
    const snowman = encounters?.snowman ? [{ x: encounters.snowman.at[0], y: encounters.snowman.at[1] - 1.5, z: encounters.snowman.at[2] }] : []
    const others = people ? [...people.guests.people, ...people.visitors.people, ...people.pool.people] : []
    return [...snowman, ...pair, ...others].filter(({ x, z }) => wake.wakes(x, z))
  }
  wake.on('ring', (stage) => {
    [pressed, since] = [stage, 0]
    sparks[stage.id].dust(figures())
  })
  wake.on('change', () => {
    [pressed, since] = [null, null]
    lead.tell()
  })
  return {
    wake,
    places: feet,
    lead,
    update(dt) {
      wake.update(dt)
      time += dt
      if (since !== null && (since += dt) > MOVES) [pressed, since] = [null, null]
      const { turn } = wake
      showWake(wake)
      for (const fir of firs) fir.follow(walker)
      wakeUniforms.wkCalm.value = calm.matches ? 1 : 0
      for (const { id } of wake.stages) {
        const own = pressed?.id === id ? since : null
        places[id].update(own ?? 0, time, calm.matches)
        sparks[id].update(calm.matches ? null : own)
      }
      shutters.update(!wake.has(first) ? 0 : wake.stage === first && wake.time !== null ? wake.time : Infinity)
      beacon.update(dt, turn, since, time, walker, calm.matches)
      trails.update(dt, turn, !wake.has(first), time, calm.matches)
      const at = turn && feet[turn.id]
      lead.update(dt, { turn, away: at ? Math.hypot(walker.x - at.x, walker.z - at.z) : Infinity, isFlying: walker.free, isBusy: wake.time !== null })
      showLead()
      shadow.light.intensity = SUN.strength * (1 + (MOONLIGHT - 1) * (1 - wake.shareAt(walker.x, walker.z)))
      if (left > 0) for (const mesh of flying) mesh.visible = true
      left--
    },
  }
}
