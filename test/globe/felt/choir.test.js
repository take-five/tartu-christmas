import assert from 'node:assert/strict'
import { test } from 'node:test'
import { choir } from '../../../src/globe/felt/choir/choir.js'
import { SINGERS } from '../../../src/globe/felt/choir/gestures.js'
import { rng } from '../../../src/random.js'
import { createMembers } from '../../../src/scenes/members.js'
import { StandingGroup, stay } from '../../../src/scenes/StandingGroup.js'
import { Wearer } from '../../../src/scenes/wear/Wearer.js'
import { readCharacters } from '../../scenes/characters.js'
import { dress, nearest } from '../../scenes/dressed.js'

const MEN = ['m1', 'm4', 'm10']
// The figures play the clips of real people, so real bodies show whether the hands are in the right places.
const characters = await readCharacters([...MEN, ...choir.members.map(({ id }) => id)], SINGERS)

/** The hands of a person who looks along +z. `share` is the moment of the clip. */
function posed(id, pose, share) {
  const [person] = createMembers({ members: [{ id, size: 1, look: {}, pose }] }, characters, rng(1))
  person.motion.time = share * person.character.clips[pose].duration
  const wearer = new Wearer(person)
  wearer.follow()
  return { L: wearer.grip('L'), R: wearer.grip('R'), eye: person.character.eye }
}
const show = (v) => v.toArray().map((c) => c.toFixed(3)).join()

/** The choir on flat ground, which looks along +z. */
function setUp() {
  const scene = new StandingGroup({ ...choir, members: createMembers(choir, characters, rng(3)) }, stay({ at: [0, 0], heading: 0 }, rng(4), 400), { walk: () => 0, random: rng(5), world: {} })
  const pass = (seconds, each = () => {}) => {
    for (let t = 0; t < seconds; t += 1 / 30) {
      scene.update(1 / 30, { player: { x: 0, z: 8 } })
      each()
    }
  }
  return { scene, pass, concert: scene.story.concert }
}

test('a singer holds the two sides of an open folder before the chest', () => {
  for (const id of MEN) for (const pose of ['pose-sing', 'pose-singUp']) for (const share of [0, 0.3, 0.7]) {
    const { L, R, eye } = posed(id, pose, share)
    assert.ok(Math.abs(L.distanceTo(R) - (0.4 * eye) / 1.65) < 0.03, `${id}: ${L.distanceTo(R)}`)
    for (const p of [L, R]) assert.ok(p.y > eye * 0.7 && p.y < eye * 0.8 && p.z > 0.28, show(p))
  }
})

test('both hands of the conductor are lowest at the start of a beat', () => {
  for (const id of MEN) {
    const heights = [0, 0.25, 0.5, 0.75].map((share) => posed(id, 'pose-conduct', share)).map(({ L, R }) => {
      assert.ok(Math.abs(L.y - R.y) < 0.05)
      return L.y
    })
    assert.ok(heights[0] < heights[1] - 0.05 && heights[1] < heights[2] && heights[3] > heights[0] + 0.05, heights.join())
  }
})

test('every singer holds an open folder with both hands', () => {
  const singers = choir.members.slice(1)
  const { outfit, mesh, step, points } = dress({ ...choir, members: singers.map((m) => ({ ...m, pose: 'pose-sing' })) }, characters)
  for (let i = 0; i < 40; i++) {
    step()
    if (i % 5) continue
    const all = points()
    for (const [who] of singers.entries()) for (const side of ['L', 'R']) {
      const away = nearest(all, mesh.geometry.index, outfit.wearers[who].grip(side))
      assert.ok(away < 0.03, `singer ${who}, hand ${side}: ${away.toFixed(3)} m`)
    }
  }
})

test('the choir sings with the conductor, and rests after the song', () => {
  const { scene, pass, concert } = setUp()
  const [conductor, ...singers] = scene.members
  assert.ok(scene.members.length >= 10 && scene.members.length <= 14)
  while (concert.at === null) pass(0.1)
  pass(3)
  assert.equal(conductor.motion.clip, 'pose-conduct')
  assert.ok(Math.abs(Math.abs(conductor.heading) - Math.PI) < 0.1)
  const together = []
  pass(20, () => {
    for (const p of singers) assert.match(p.motion.clip, /^pose-sing(Up)?$/)
    together.push(new Set(singers.map(({ motion }) => `${motion.clip} ${motion.time.toFixed(1)}`)).size)
  })
  assert.ok(Math.min(...together) > singers.length / 2, 'too many singers move in the same way')
  pass(concert.seconds)
  assert.equal(concert.at, null)
  pass(1)
  for (const p of singers) assert.equal(p.motion.clip, 'pose-singRest')
  assert.notEqual(conductor.motion.clip, 'pose-conduct')
})
