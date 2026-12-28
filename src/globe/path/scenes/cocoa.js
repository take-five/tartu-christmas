import { COCOA, KUUTRI } from '../../festive/streets.js'
import { act, face, goTo } from '../figures.js'
import { CupTower, countAfter } from './CupTower.js'

const { at: [bx, bz], out: [ox, oz], width } = COCOA
const from = (out, along) => [bx + ox * out + KUUTRI[0] * along, bz + oz * out + KUUTRI[1] * along]
/** The places of the fox and of the queue, [x, z]. The fox serves before the counter, because the cups and the cloth would hide it behind that. */
export const SELLER = from(2.05, -1.5)
const [BEFORE, STEP] = [width / 2 + 1.05, 1.85]
export const QUEUE = [0, 1, 2, 3].map((k) => from(BEFORE, k * STEP))
/** Who has a cup goes back to the end on this way, outside the queue. */
export const RETURN = [from(BEFORE + 1.95, 0.9), from(BEFORE + 1.95, 3 * STEP + 0.3), QUEUE[3]]
/** Seconds: to order, to fill the cup, and for a drink. The bear asks for more, again and again. */
const [ORDERS, FILLS, DRINKS, MORE] = [1.1, 1.5, 2.4, 5]
const PACE = 1.35
const BEAR = 0
/** The empty cups stand on the snow beside the bear, where nobody walks. */
const TOWER = from(BEFORE + 1.1, -0.5)
const towards = (p, [x, z]) => Math.atan2(x - p.x, z - p.z)

const person = (id, k, extra) => ({ ids: [id], at: QUEUE[k], to: k ? QUEUE[k - 1] : SELLER, ...extra })

/** A fox sells hot chocolate. A bear drinks one cup after another at the counter, while the small ones wait behind it and the tower of its empty cups grows. Then it goes to the end of the queue and begins again. */
export const cocoa = {
  at: from(BEFORE, 1.5),
  sight: 80,
  cast: [{ ids: ['w3'], at: SELLER, to: QUEUE[0], does: 'serve' }, person('m3', 0, { cups: MORE }), person('c2', 1, { child: true }), person('w9', 2), person('c3', 3, { child: true })],
  prepare({ scene, materials, terrain: { ground } }) {
    const start = () => ({ queue: [0, 1, 2, 3], clock: 0, cups: 0, leaves: null, empty: countAfter() })
    const [state, tower] = [start(), new CupTower(materials.paint)]
    tower.mesh.position.set(TOWER[0], ground(...TOWER), TOWER[1])
    scene.add(tower.mesh)
    return { state, tower, rest: () => { Object.assign(state, start()); tower.mesh.visible = false } }
  },
  play({ figures: [fox, ...guests], isAwake, dt, seconds, walk, wake, state, tower }) {
    const isCalm = matchMedia('(prefers-reduced-motion: reduce)').matches
    tower.show(state.empty, isAwake && !isCalm ? seconds : 0)
    if (!isAwake) return
    const [first, ...others] = state.queue
    const guest = guests[first]
    const isHere = goTo(guest, QUEUE[0], PACE, dt, walk)
    if (isHere) this.serves(guest, fox, state, { dt, wake })
    else act(fox, 'idle', dt)
    others.forEach((k, i) => {
      const p = guests[k]
      if (k === state.leaves?.k) return this.returns(p, state, { dt, walk })
      // The place before it has to be free.
      if (!goTo(p, QUEUE[i + 1], PACE, dt, walk)) return
      face(p, towards(p, QUEUE[i]), dt)
      const waits = state.cups > 0 && first === BEAR
      // They stretch to see what takes so long.
      p.lift = waits && !isCalm && p.group === 'child' ? 0.15 * Math.abs(Math.sin(seconds * 5 + k)) : 0
      act(p, waits && (seconds + k * 1.7) % 5 < 3 ? 'talk' : 'fidget', dt)
    })
  },
  serves(guest, fox, state, { dt, wake }) {
    state.clock += dt
    const { clock } = state
    face(guest, towards(guest, SELLER), dt)
    face(fox, towards(fox, QUEUE[0]), dt)
    const [filled, drunk] = [ORDERS + FILLS, ORDERS + FILLS + DRINKS]
    if (clock - dt < ORDERS && clock >= ORDERS) wake.tell('sound', { name: 'small', x: bx, y: fox.y + 1.2, z: bz, gain: 0.3 })
    act(fox, clock < ORDERS ? 'listen' : clock < filled ? 'serve' : 'idle', dt)
    const isDrinking = clock >= filled && clock < drunk
    // The figure has a cup in its hand while its act is to drink.
    guest.act = isDrinking ? 'drink' : null
    act(guest, isDrinking ? 'drink' : clock < ORDERS ? 'talk' : 'idle', dt)
    if (clock < drunk) return
    state.clock = 0
    state.empty = countAfter(state.empty, state.queue[0] === BEAR)
    if (++state.cups < (guest.cups ?? 1)) return
    const [first, ...others] = state.queue
    Object.assign(state, { queue: [...others, first], cups: 0, leaves: { k: first, leg: 0 } })
  },
  returns(p, state, { dt, walk }) {
    const { leaves } = state
    if (goTo(p, RETURN[leaves.leg], PACE * 1.15, dt, walk) && ++leaves.leg === RETURN.length) state.leaves = null
  },
}
