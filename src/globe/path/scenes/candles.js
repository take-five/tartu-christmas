import { addCandle } from '../../../scenes/wear/lights.js'
import { CANDLES } from '../../festive/streets.js'
import { Shine } from '../../places/Shine.js'
import { Snowballs } from '../Snowballs.js'
import { act, face } from '../figures.js'

const { from: [fx, fz], way: [wx, wz], out: [ox, oz] } = CANDLES
/** Metres between two of the row. */
const STEP = 1.5
/** The bear at the end is the one that sneezes. */
const WHO = [['w11'], ['c1'], ['m9'], ['c3'], ['w2'], ['m12']]
export const ROW = WHO.map((_, k) => [fx + wx * k * STEP, fz + wz * k * STEP])
const LAST = WHO.length - 1
/** They look to the street, to the next one and to the one before. Each turn stops halfway, so the player sees the faces. */
const [OUT, ON, BACK] = [Math.atan2(ox, oz), Math.atan2(wx + ox * 0.6, wz + oz * 0.6), Math.atan2(ox * 0.6 - wx, oz * 0.6 - wz)]
/** Seconds: from one candle to the next one, all are bright, the nose tickles, all look at the bear, and it is dark. */
const [PASSES, GLOWS, TICKLES, STARES, DARK] = [1.5, 2.2, 2.6, 3.2, 1.2]
/** The flame is this much larger than a real one, because the player has to see it from the street. */
const FLAME = 3.4
/** Seconds from the sneeze until the flame of one more place is out. */
const BLOWS = 0.09
/** The breath bends the others back by this angle at first. */
const BENDS = 0.8

/** The times of one round: the light of each candle from 0 to 1, and what the row does. It has no state, so a test can ask for each moment. */
export function roundAt(seconds) {
  const lit = LAST * PASSES
  const sneeze = lit + GLOWS + TICKLES
  const t = seconds % (sneeze + STARES + DARK)
  const lights = WHO.map((_, k) => Math.min(1, Math.max(0, (t - k * PASSES) / 0.35)) * (t < sneeze + (LAST - k) * BLOWS ? 1 : 0))
  const stage = t < lit ? 'passes' : t < lit + GLOWS ? 'glows' : t < sneeze ? 'tickles' : t < sneeze + STARES ? 'stares' : 'dark'
  return { lights, stage, giver: Math.floor(t / PASSES), tickle: (t - lit - GLOWS) / TICKLES, after: t - sneeze }
}

/** A flame goes along a row of candles. The bear at the end has a tickle in its nose, and it blows out all of them with one sneeze. */
export const candles = {
  at: [fx + wx * STEP * 2.5 + ox * 2, fz + wz * STEP * 2.5 + oz * 2],
  sight: 80,
  cast: WHO.map((ids, k) => ({ ids, ...(ids[0][0] === 'c' && { child: true }), at: ROW[k], to: [ROW[k][0] + ox * 5, ROW[k][1] + oz * 5], does: 'idle-candle' })),
  dress(outfit) {
    outfit.wearers.forEach((wearer) => addCandle(outfit, wearer, () => FLAME * (wearer.person.flame ?? 0)))
  },
  prepare({ scene, materials }) {
    const shines = WHO.map(() => new Shine([1, 0.6, 0.22], 0.62))
    const balls = new Snowballs(materials.paint, { large: 1.1 })
    scene.add(...shines.map(({ mesh }) => mesh), balls.mesh)
    const rest = () => {
      for (const { mesh } of shines) mesh.visible = false
      if (balls.flights.length) balls.rest()
    }
    return { shines, balls, state: { stage: null, giver: -1 }, rest }
  },
  play({ figures, seconds, isAwake, dt, wake, shines, balls, state }) {
    const now = roundAt(seconds)
    const { lights, stage, giver, tickle, after } = now
    const bear = figures[LAST]
    const tell = (name, { x, y, z }, gain, rate) => wake.tell('sound', { name, x, y: y + 1.2, z, gain, rate })
    if (isAwake) {
      if (stage === 'passes' && giver !== state.giver) tell('small', figures[giver], 0.35, 1 + giver * 0.12)
      if (stage !== state.stage && stage === 'tickles') tell('yawn', bear, 0.7, 1.5)
      if (stage !== state.stage && stage === 'stares') {
        tell('puff', bear, 1, 0.8)
        tell('swish', bear, 1, 0.8)
        this.blows(bear, balls)
      }
    }
    Object.assign(state, { stage, giver })
    const isCalm = matchMedia('(prefers-reduced-motion: reduce)').matches
    figures.forEach((p, k) => {
      p.flame = isAwake ? lights[k] : 0
      p.light = p.flame > 0.5 ? 'candle' : null
      const flicker = 0.42 + 0.05 * Math.sin(seconds * 9 + k * 2)
      shines[k].put({ x: p.x + ox * 0.45, y: p.y + 0.62 * p.character.height * p.scale, z: p.z + oz * 0.45 }, p.y, p.flame * flicker)
      if (!isAwake) return act(p, 'idle-candle', 1e-4)
      const gives = stage === 'passes' && k === giver
      const takes = stage === 'passes' && k === giver + 1
      const looks = (stage === 'tickles' || stage === 'stares') && k !== LAST
      face(p, gives || looks ? ON : takes || (k === LAST && stage !== 'dark' && stage !== 'passes') ? BACK : OUT, dt)
      // The giver bows to the candle of the next one.
      const blown = after - (LAST - k) * BLOWS
      p.pitch = gives ? 0.12 : stage === 'stares' && k !== LAST && blown > 0 ? -BENDS * (isCalm ? 0.3 : 1) * Math.min(1, blown / 0.15) * Math.exp(-blown * 0.9) : 0
      p.lift = stage === 'stares' && k !== LAST && !isCalm && after < 0.6 ? 0.22 * Math.sin((after / 0.6) * Math.PI) : 0
      act(p, stage === 'stares' && after > 1.1 && k !== LAST ? 'talk' : 'idle-candle', dt)
    })
    if (!isAwake) return
    if (stage === 'tickles') bear.pitch = -0.42 * Math.max(0, tickle) - (isCalm ? 0 : 0.05 * Math.max(0, Math.sin(tickle * 19)))
    else if (stage === 'stares') bear.pitch = 0.5 * Math.exp(-after * 2.2)
    balls.update(dt)
  },
  /** Some snow flies along the row, so the breath can be seen. */
  blows({ x, y, z }, balls) {
    for (let k = 0; k < 14; k++) {
      const [far, aside, start] = [2 + k * 0.55, 0.5 + ((k * 5) % 4) * 0.22, 0.5 + ((k * 5) % 7) * 0.24]
      balls.throw({ x: x - wx * start + ox * 0.3, y: y + 1.35, z: z - wz * start + oz * 0.3 }, { x: x - wx * far + ox * aside, y: y + 0.1, z: z - wz * far + oz * aside }, () => y, () => false)
    }
  },
}
