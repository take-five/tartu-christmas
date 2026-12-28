import { inside } from '../../geo/polygon.js'
import { lightStringAnchors } from '../../square/square.js'
import { archFir } from '../festive/arch.js'
import { frameFir } from '../festive/bellFrame.js'
import { KAARSILD, bridgeFir } from '../festive/bridge.js'
import { lanternFir } from '../festive/bigLantern.js'
import { firMesh } from '../festive/fir.js'
import { ropeFir } from '../festive/ropePost.js'
import { standsFir } from '../festive/stands.js'
import { sky } from '../glass.js'
import { sender } from '../felt/heroes/sender.js'
import { SUN } from '../light.js'
import { roomSamples, tileSamples } from '../samples.js'
import { Bird } from '../path/Bird.js'
import { Glance } from '../path/Glance.js'
import { Guide } from '../path/Guide.js'
import { GuideLight } from '../path/GuideLight.js'
import { Fish } from '../path/Fish.js'
import { Lead, createLeadLine } from '../path/Lead.js'
import { SkyLanterns } from '../path/SkyLanterns.js'
import { TrailLights } from '../path/TrailLights.js'
import { WAY, postsOn } from '../path/way.js'
import { createPlaces } from '../places/index.js'
import { Shutters } from './Shutters.js'
import { Sparks } from './Sparks.js'
import { GREAT_BELL, LANTERN } from './districts.js'
import { FLIGHTS } from './flights.js'
import { createWakeMenu } from './menu.js'
import { showWake, wakeUniforms } from './shader.js'

/** The player can use the thing of a stage from this far, in metres. They need not look at it, because some things stand beside the way. */
const REACH = 7
/** The cold light from the window of the room is this much stronger while the town sleeps, because no lamp lights the snow. */
const MOONLIGHT = 1.45
/** The things of a stage move for this long after the press, in seconds. */
const MOVES = 60
/** Seconds after the press when the view turns to what happens, and when the bird, the beam and the view go to the next place. The wave still runs then. */
const [SHOWS, LEADS] = [0.15, 4.2]
/** Seconds after the great bell until the lights in the sky begin and are at their strongest, and the share that stays. */
const [DAWNS, SHINES, STAYS] = [1.6, 5.5, 0.7]

/** Wakes the town stage by stage: the things of each place, what leads there, and what flies and opens while a wave runs. */
export function createStory(wake, world) {
  const { scene, city, field, materials, walker, interactions, shadow, life } = world
  const { terrain, terrain: { ground, walk } } = city
  const prepare = sender(world)
  const places = createPlaces({ city, field, materials, wake, prepare })
  const feet = Object.fromEntries(Object.entries(places).map(([id, { foot }]) => [id, foot]))
  const firs = [city.magic.bend.moved(archFir(ground)), ropeFir(ground), lanternFir(ground), standsFir(ground), frameFir(ground), bridgeFir({ ring: city.landmarks.find(({ id }) => id === KAARSILD).ring, ground })].map((matrices) => firMesh(matrices, field))
  const shutters = new Shutters(ground, materials.wood)
  const points = materials.bulbs.uniforms
  const eaves = lightStringAnchors(city).flat()
  const sparks = Object.fromEntries(wake.stages.map(({ id, district: { from }, wave, tree }) => {
    const arrives = (x, z) => wave.timeAt(Math.hypot(x - from[0], z - from[1]))
    const eye = [from[0], walk(...from, 50), from[1]]
    return [id, new Sparks((put) => FLIGHTS[id]?.(put, { ground, walk, arrives, eaves, tree }), { arrives, eye, points })]
  }))
  const guideLight = new GuideLight(feet)
  const trail = new TrailLights(postsOn(terrain), feet)
  const guide = new Guide(WAY, walk, (x, z) => city.buildingLookup.at(x, z).some(({ ring }) => inside(ring, x, z)))
  const bird = new Bird()
  const glance = new Glance(walker)
  const fish = new Fish(terrain, [202, -72])
  const lanterns = new SkyLanterns(terrain, GREAT_BELL, points)
  scene.add(...tileSamples(materials), ...roomSamples(field), ...firs, ...Object.values(places).flatMap(({ meshes }) => meshes), ...Object.values(sparks).map(({ mesh }) => mesh), shutters.mesh, guideLight.mesh, trail.mesh, bird.mesh, fish.mesh, lanterns.mesh)

  const calm = matchMedia('(prefers-reduced-motion: reduce)')
  interactions.add(() => {
    const { turn } = wake
    if (!turn) return []
    const { x, z } = feet[turn.id]
    if (Math.hypot(walker.x - x, walker.z - z) > REACH) return []
    return [{ x: walker.x, z: walker.z, reach: REACH, text: turn.offer, act: () => wake.ring() }]
  })
  createWakeMenu(wake)
  const lead = new Lead()
  const showLead = createLeadLine(lead)

  /** The stage of the last press and the seconds since then. They go on after the wave, because a bell still swings. */
  let pressed = null
  let since = null
  let time = 0
  const [bridge, square, ruins] = ['bridge', 'square', 'ruins'].map((id) => wake.stages.find((stage) => stage.id === id))
  /** Seconds since the last stage, for the sky. A visitor who comes later finds it as it stays. */
  let sung = wake.has(ruins) ? 1e3 : null
  let glow = wake.has(bridge) ? 1 : 0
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
    glance.stop()
    lead.tell()
  })
  const isPassed = ([x, z]) => wake.isAwake(x, z)

  /** The view turns to what the press did, and then to the lights of the way, so that nobody has to look around. A player who moves turns alone. */
  const turnView = (before) => {
    const passes = (t) => before < t && since >= t
    if (calm.matches || since === null) return
    if (passes(SHOWS)) glance.to(places[pressed.id].look)
    // A move since the press has stopped the first turn, and then there is no second one.
    if (passes(LEADS) && wake.next && Math.hypot(walker.speed.x, walker.speed.z) < 0.3) {
      const [x, z] = guide.ahead(wake.next.id, walker, 12)
      glance.to([x, walker.y + 0.6, z])
    }
  }

  /** The river and the sky, which stay as they are after their wave. */
  const show = (dt) => {
    glow = Math.max(0, Math.min(1, glow + (wake.has(bridge) && isPassed(LANTERN) ? dt / 2.5 : -dt)))
    fish.update(time, glow, walker)
    sung = wake.has(ruins) ? (sung ?? 0) + dt : null
    lanterns.update(sung !== null && sung > 3 ? sung - 3 : null)
    const rise = sung === null ? 0 : Math.min(1, Math.max(0, (sung - DAWNS) / (SHINES - DAWNS)))
    sky.aurora.value = rise * (STAYS + (1 - STAYS) * Math.max(0, 1 - Math.max(0, sung - 30) / 30))
    sky.skyTime.value = calm.matches ? 0 : time
  }

  return {
    wake,
    places: feet,
    /** The figures of the places as encounters, because the cover of the page waits for those. */
    puppets: Object.fromEntries(Object.entries(places).filter(([, { puppet }]) => puppet).map(([id, { puppet }]) => [id, { prepare: () => puppet.ready, hide() {}, update() {} }])),
    lead,
    guide,
    update(dt) {
      wake.update(dt)
      time += dt
      const before = since ?? 0
      if (since !== null && (since += dt) > MOVES) [pressed, since] = [null, null]
      turnView(before)
      glance.update(dt)
      /** The place to which everything leads now. In the first seconds of a wave the player looks at what happens. */
      const next = wake.time !== null && wake.time < LEADS ? null : wake.next
      showWake(wake)
      for (const fir of firs) fir.follow(walker)
      wakeUniforms.wkCalm.value = calm.matches ? 1 : 0
      for (const stage of wake.stages) {
        const own = pressed === stage ? since : null
        places[stage.id].update({ since: own, isAwake: wake.has(stage), time, dt, isCalm: calm.matches, player: walker })
        sparks[stage.id].update(calm.matches ? null : own)
      }
      shutters.update(!wake.has(square) ? 0 : wake.stage === square && wake.time !== null ? wake.time : Infinity)
      guideLight.update(dt, next, since, time, walker, calm.matches)
      trail.update(dt, next, wake.isAllAwake && wake.time === null, time, calm.matches)
      guide.update(dt, next, walker)
      bird.update(dt, guide, time, calm.matches)
      show(dt)
      const at = next && feet[next.id]
      lead.update(dt, { turn: next, away: at ? Math.hypot(walker.x - at.x, walker.z - at.z) : Infinity, isFlying: walker.free, isBusy: wake.time !== null && !next })
      showLead()
      shadow.light.intensity = SUN.strength * (1 + (MOONLIGHT - 1) * (1 - wake.shareAt(walker.x, walker.z)))
    },
  }
}
