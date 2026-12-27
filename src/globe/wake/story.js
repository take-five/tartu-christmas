import { lightStringAnchors } from '../../square/square.js'
import { createBeam } from '../beam.js'
import { archFir } from '../festive/arch.js'
import { firMesh } from '../festive/fir.js'
import { bellPlace } from '../house/townHall.js'
import { SUN } from '../light.js'
import { Bell } from './Bell.js'
import { Rope } from './Rope.js'
import { Shutters } from './Shutters.js'
import { Sparks } from './Sparks.js'
import { SQUARE } from './districts.js'
import { createWakeMenu } from './menu.js'
import { showWake, wakeUniforms } from './shader.js'

const TOWN_HALL = 30236407
/** The player can pull the rope from this far, in metres. */
const REACH = 3.6
/** This close they can also have walked past it, and need not look at it. */
const BESIDE = 2
/** The cold light from the window of the room is this much stronger while the town sleeps, because no lamp lights the snow. */
const MOONLIGHT = 1.45
/** The beam over the rope: its height and half its width in metres, and the seconds until it is gone after the pull. */
const [BEAM, FADES] = [{ height: 130, half: 2.8 }, 2.2]
/** Close to the rope the beam is weak, so that it does not hide what the player looks for. In metres. */
const GLARE = [6, 45]
/** Frames behind the cover of the page in which everything is drawn once, so that nothing is compiled during the wave. */
const WARM = 3

/** Wakes the town: the bell rope, the bell, and what flies and opens while the wave runs. */
export function createStory(wake, { scene, city, field, materials, walker, interactions, shadow, life }) {
  const { ground } = city.terrain
  const hall = bellPlace(city.landmarks.find(({ id }) => id === TOWN_HALL), ground, city.magic.bend)
  const rope = new Rope(hall, materials.fabric)
  const bell = new Bell(hall, materials.metal)
  const shutters = new Shutters(ground, materials.wood)
  const sparks = new Sparks({ ground, eaves: lightStringAnchors(city).flat(), points: materials.bulbs.uniforms })
  const beam = createBeam({ at: rope.foot, ...BEAM })
  const fir = firMesh(city.magic.bend.moved(archFir(ground)), field)
  scene.add(fir)
  scene.add(rope.mesh, rope.arm, bell.mesh, shutters.mesh, sparks.mesh, beam)

  const calm = matchMedia('(prefers-reduced-motion: reduce)')
  interactions.add(() => {
    if (!wake.canRing) return []
    const { x, z } = Math.hypot(walker.x - rope.x, walker.z - rope.z) < BESIDE ? walker : rope
    return [{ x, z, reach: REACH, text: 'Ring the bell', act: () => wake.ring() }]
  })
  createWakeMenu(wake)

  /** Seconds since the pull. It goes on after the wave, because the bell still swings. */
  let since = null
  let time = 0
  let left = WARM
  const figures = () => {
    const { people, encounters } = life
    const pair = encounters?.pair ? [encounters.pair.at, encounters.pair.at] : []
    const snowman = encounters?.snowman ? [{ x: encounters.snowman.at[0], y: encounters.snowman.at[1] - 1.5, z: encounters.snowman.at[2] }] : []
    return [...snowman, ...pair, ...(people ? [...people.visitors.people, ...people.pool.people].filter(({ x, z }) => wake.belongs(x, z)) : [])]
  }
  wake.on('ring', () => {
    since = 0
    sparks.dust(figures())
  })
  wake.on('change', () => { since = null })

  return {
    wake,
    rope,
    update(dt) {
      wake.update(dt)
      time += dt
      if (since !== null) since += dt
      showWake(wake)
      fir.follow(walker)
      wakeUniforms.wkCalm.value = calm.matches ? 1 : 0
      const isWaiting = wake.canRing
      bell.update(since ?? 0)
      rope.update(since ?? 0, time, calm.matches)
      shutters.update(isWaiting ? 0 : wake.time ?? Infinity)
      sparks.update(calm.matches ? null : since)
      const gone = isWaiting ? 0 : since === null ? 1 : Math.min(1, since / FADES)
      const flash = calm.matches ? 0 : 1.6 * Math.max(0, 1 - Math.abs((since ?? 9) - 0.7) / 0.5)
      const away = Math.hypot(walker.x - rope.x, walker.z - rope.z)
      beam.material.uniforms.strength.value = (1 - gone) * (0.22 + 0.78 * Math.min(1, Math.max(0, (away - GLARE[0]) / (GLARE[1] - GLARE[0])))) * (0.9 + 0.1 * Math.sin(time * 1.3)) + (gone < 1 ? flash : 0)
      beam.visible = gone < 1
      shadow.light.intensity = SUN.strength * (1 + (MOONLIGHT - 1) * (1 - wake.shareAt(walker.x, walker.z)))
      if (left > 0) for (const mesh of [shutters.mesh, sparks.mesh, beam]) mesh.visible = true
      left--
    },
  }
}
