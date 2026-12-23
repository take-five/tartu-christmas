import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { Caretaker, WHO } from '../../src/caretaker/Caretaker.js'
import { pathGeometry } from '../../src/caretaker/clearedPath.js'
import { PLACES, TO_WALL } from '../../src/caretaker/places.js'
import { cityColliders } from '../../src/city/paths.js'
import { distanceToSegment } from '../../src/geo/polygon.js'
import { shovelAt } from '../../src/people/moves/shovelling.js'
import { clearInCity } from '../../src/people/obstacles.js'
import { createMotion } from '../../src/people/playback.js'
import { rng } from '../../src/random.js'
import { Wearer } from '../../src/scenes/wear/Wearer.js'
import { loadCity } from '../centre.js'
import { loadPeople } from '../support/people.js'

const city = loadCity()
const [character] = await loadPeople(WHO.id)
const free = clearInCity(city, cityColliders(city), 0.35)
const { ground } = city.terrain

for (const place of PLACES) {
  const { name, at: [x, z], heading, out: [nx, nz] } = place
  const [dx, dz] = [Math.sin(heading), Math.cos(heading)]
  test(`the caretaker at ${name} has room beside a wall`, () => {
    for (const d of [0, 0.8, 1.6]) assert.ok(free(x + dx * d, z + dz * d, ground(x, z)))
    assert.ok(Math.abs(dx * nx + dz * nz) < 0.02, 'they look along the wall')
    assert.ok(dz * -nx - dx * -nz > 0.9, 'the wall is on their left')
    const wall = Math.min(...city.buildingLookup.at(x, z, 3).flatMap(({ ring }) => ring.map((p, i) => distanceToSegment(x, z, p, ring[(i + 1) % ring.length]))))
    assert.ok(Math.abs(wall - TO_WALL) < 0.05)
    const { position } = pathGeometry(place, ground).attributes
    for (let i = 0; i < position.count; i++) {
      const toWall = (position.getX(i) - x) * -nx + (position.getZ(i) - z) * -nz
      assert.ok(toWall < TO_WALL, 'no snow is inside the wall')
      assert.ok(Math.abs(position.getY(i) - ground(position.getX(i), position.getZ(i))) < 0.4)
    }
  })
}

test('both hands stay on the shaft, and the blade touches the ground only while it is pushed', () => {
  const person = { character, scale: WHO.scale, width: 1, x: 0, y: 0, z: 0, heading: 0, motion: createMotion('shovel') }
  const wearer = new Wearer(person)
  for (const clip of ['shovel', 'shovelRest']) for (let phase = 0; phase < 1; phase += 0.04) {
    Object.assign(person.motion, { clip, from: clip, time: phase * character.clips[clip].duration })
    wearer.follow()
    const [left, right] = [wearer.grip('L'), wearer.grip('R')]
    const edge = new THREE.Vector3(...shovelAt(clip, phase).edge).applyMatrix4(wearer.place)
    const shaft = new THREE.Line3(edge, left.clone().add(right).multiplyScalar(0.5))
    for (const [hand, at] of Object.entries({ left, right })) {
      const off = shaft.closestPointToPoint(at, false, new THREE.Vector3()).distanceTo(at)
      assert.ok(off < 0.035, `${clip} at ${phase.toFixed(2)}: the ${hand} hand is ${off.toFixed(3)} m beside the shaft`)
    }
    assert.ok(Math.max(left.distanceTo(edge), right.distanceTo(edge)) < 1.45, 'the hands are not behind the end of the shaft')
    assert.ok(edge.x + 0.26 < TO_WALL - 0.12, 'the blade does not reach the wall')
    const trunk = new THREE.Line3(wearer.joint('Pelvis').applyMatrix4(wearer.place), wearer.joint('Neck').applyMatrix4(wearer.place))
    const direction = shaft.end.clone().sub(edge).normalize()
    for (let far = 0.4; far < 1.4; far += 0.1) {
      const at = edge.clone().addScaledVector(direction, far)
      const away = trunk.closestPointToPoint(at, true, new THREE.Vector3()).distanceTo(at)
      assert.ok(away > 0.19, `${clip} at ${phase.toFixed(2)}: the shaft is ${away.toFixed(2)} m from the spine`)
    }
    if (clip === 'shovel' && phase > 0.36 && phase < 0.8) assert.ok(edge.y > 0.1)
    else if (phase < 0.26) assert.ok(edge.y < 0.02)
  }
})

test('the caretaker works, has a rest, and works again', () => {
  const caretaker = new Caretaker({ city, random: rng(6), people: () => null, choice: PLACES[0] })
  caretaker.person = { character, motion: createMotion('shovel') }
  const seen = []
  for (let t = 0; t < 200; t += 0.05) {
    caretaker.work(0.05)
    if (seen.at(-1) !== caretaker.person.motion.clip) seen.push(caretaker.person.motion.clip)
  }
  assert.deepEqual(seen.slice(0, 5), ['shovel', 'shovelRest', 'shovel', 'shovelRest', 'shovel'])
})

test('nobody appears before the people of the city are loaded', () => {
  const caretaker = new Caretaker({ city, random: rng(6), people: () => null, choice: PLACES[0] })
  const [x, z] = PLACES[0].at
  caretaker.update(0.1, { x, z })
  assert.deepEqual([caretaker.people, caretaker.bodies, caretaker.colliders], [[], [], []])
})
