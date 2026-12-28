import test from 'node:test'
import assert from 'node:assert/strict'
import { FinaleTurn } from '../../../src/globe/path/FinaleTurn.js'
import { Touches } from '../../../src/globe/path/Touches.js'
import { finaleViews } from '../../../src/globe/path/finaleView.js'
import { heightOver } from '../../../src/globe/path/skyline.js'
import { WAY } from '../../../src/globe/path/way.js'
import { GREAT_BELL } from '../../../src/globe/wake/districts.js'
import { globe } from '../globe.js'

const STEP = 1 / 30
const VIEWS = [{ yaw: 1, pitch: -0.1 }, { yaw: 1.6, pitch: 0.7 }]

function createPlayer(views = VIEWS, isCalm = false) {
  const page = new EventTarget()
  const walker = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0.4, held: new Set(), push: null, seat: null, speed: { x: 0, z: 0 } }
  let time = 100
  const turn = new FinaleTurn(walker, { touches: new Touches(page, () => time), viewsFrom: () => views, isCalm: () => isCalm })
  const send = (type, what) => page.dispatchEvent(Object.assign(new Event(type), what))
  /** Returns the largest change of the view in one step, in radians. */
  const run = (seconds, each = () => {}) => {
    let most = 0
    for (let t = 0; t < seconds; t += STEP) {
      time += STEP
      each()
      const { yaw, pitch } = walker
      turn.update(STEP)
      most = Math.max(most, Math.hypot(walker.yaw - yaw, walker.pitch - pitch))
    }
    return most
  }
  return { walker, turn, send, run }
}

test('the view turns slowly to the dancers and then up to the lights, and the player stays where they are', () => {
  const { walker, turn, run } = createPlayer()
  turn.begin(4)
  assert.equal(run(3.9), 0)
  assert.ok(run(2.7) < 1 * STEP, 'the view is too fast')
  assert.ok(Math.hypot(walker.yaw - 1, walker.pitch + 0.1) < 0.02, `${walker.yaw}, ${walker.pitch}`)
  run(5)
  assert.ok(Math.hypot(walker.yaw - 1.6, walker.pitch - 0.7) < 1e-6)
  assert.deepEqual([walker.x, walker.z, turn.isTurning], [0, 0, false])
  assert.equal(run(5), 0, 'there is only one turn')
})

test('there is no turn with reduced motion', () => {
  const { turn, run } = createPlayer(VIEWS, true)
  turn.begin(0)
  assert.equal(run(9), 0)
})

test('the view takes the short way round', () => {
  const { walker, turn, run } = createPlayer([{ yaw: 3, pitch: 0 }])
  walker.yaw = -3
  turn.begin(0)
  run(9)
  assert.ok(Math.abs(walker.yaw - (3 - 2 * Math.PI)) < 1e-6)
})

for (const [name, touch] of Object.entries({
  'a key': ({ send }) => send('keydown', { code: 'KeyM' }),
  'a click or a finger': ({ send }) => send('pointerdown'),
  'the mouse': ({ send }) => { for (let k = 0; k < 5; k++) send('pointermove', { movementX: 4, movementY: 1 }) },
  'a walk': ({ walker }) => walker.held.add('KeyW'),
  'the stick of a touch screen': ({ walker }) => { walker.push = [0, 1] },
  'a jump to another place': ({ walker }) => { walker.x = 40 },
})) {
  test(`${name} ends the turn at once, and the view stays there`, () => {
    const player = createPlayer()
    player.turn.begin(0)
    player.run(1.2)
    assert.equal(player.turn.isTurning, true)
    touch(player)
    assert.equal(player.run(8), 0)
    assert.equal(player.turn.isTurning, false)
  })
}

test('the press of E, a key that repeats itself and a mouse that trembles do not end the turn', () => {
  const { walker, turn, send, run } = createPlayer()
  send('keydown', { code: 'KeyE' })
  turn.begin(4)
  run(12, () => {
    send('keydown', { code: 'KeyE', repeat: true })
    send('pointermove', { movementX: 0.3, movementY: 0 })
  })
  assert.ok(Math.abs(walker.yaw - 1.6) < 1e-6)
})

test('the turn waits for a player who still walks, and does not come for one who walks on', () => {
  const { walker, turn, run } = createPlayer()
  walker.held.add('KeyW')
  turn.begin(2)
  assert.equal(run(4), 0)
  walker.held.clear()
  run(1)
  assert.equal(turn.isTurning, true)
  turn.begin(2)
  walker.held.add('KeyW')
  run(7)
  walker.held.clear()
  assert.equal(run(9), 0)
})

const playerAt = ([x, z], from = 50) => ({ x, y: globe().terrain.walk(x, z, from) + 1.68, z })

test('beside the great bell the view goes to the dancers and then up', () => {
  const player = playerAt(WAY.ruins.at(-1))
  const [dancers, lights, ...others] = finaleViews(globe(), player)
  assert.equal(others.length, 0)
  const far = Math.hypot(GREAT_BELL[0] - player.x, GREAT_BELL[1] - player.z)
  assert.ok(Math.hypot(player.x - Math.sin(dancers.yaw) * far - GREAT_BELL[0], player.z - Math.cos(dancers.yaw) * far - GREAT_BELL[1]) < 0.01)
  assert.ok(dancers.pitch < 0 && lights.pitch > 0.5)
})

test('from the other places the view goes over the houses to the sky, on the side of the hill', () => {
  for (const id of ['bridge', 'house', 'square', 'music', 'angel', 'devil']) {
    const player = playerAt(WAY[id].at(-1), id === 'devil' ? 26 : 50)
    const views = finaleViews(globe(), player)
    assert.equal(views.length, 1, id)
    const [{ yaw, pitch }] = views
    const hill = Math.atan2(player.x - GREAT_BELL[0], player.z - GREAT_BELL[1])
    assert.ok(Math.cos(yaw - hill) > -1e-6, `${id} looks away from the hill`)
    assert.ok(heightOver(globe(), player, yaw) < pitch, `a wall is in the middle of the view from ${id}`)
  }
})

test('there is no turn between high houses, and from above the town the view stays near the horizon', () => {
  assert.deepEqual(finaleViews(globe(), playerAt(WAY.ruutli.at(-1))), [])
  const [{ pitch }] = finaleViews(globe(), { x: 0, y: 60, z: 0 })
  assert.ok(pitch < 0.4)
})
