import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { couple } from '../../src/scenes/groups/couple.js'
import { wedding } from '../../src/scenes/groups/wedding.js'
import { readCharacters } from './characters.js'
import { dress, moments, nearest } from './dressed.js'

const characters = await readCharacters([...couple.members, ...wedding.members.slice(0, 2)].map(({ id }) => id))

/** The first two people of a scene, turned as they stand there. */
function pairOf(group) {
  const made = dress({ ...group, members: group.members.slice(0, 2) }, characters)
  made.people.forEach((p) => { p.heading = p.faces ?? 0 })
  return made
}
/** All poses that a person takes in the scene. */
const posesOf = ({ pose, poses }) => poses ?? [pose]

/** The middles of two closed hands that hold each other are this far apart, in metres. Nearer ones go through each other, and there is a gap between others. */
const HELD = [0.03, 0.06]

function assertHeld(t, made, [i, side], [k, other], clips, [least, most] = HELD) {
  const [a, b] = [made.outfit.wearers[i], made.outfit.wearers[k]]
  const away = Array.from(moments(made, clips), () => a.grip(side).distanceTo(b.grip(other)))
  const text = `${clips}: ${Math.min(...away).toFixed(3)} to ${Math.max(...away).toFixed(3)} m`
  t.diagnostic(text)
  assert.ok(Math.min(...away) > least && Math.max(...away) < most, text)
}

test('the bride and the groom hold hands while they move', (t) => {
  const made = pairOf(wedding)
  for (const his of posesOf(wedding.members[1])) assertHeld(t, made, [0, 'L'], [1, 'R'], [wedding.members[0].pose, his])
})

test('the bride has the flowers in the other hand', () => {
  const made = pairOf(wedding)
  const [bride] = made.outfit.wearers
  for (const _ of moments(made, [wedding.members[0].pose], 4)) {
    const points = made.points()
    assert.ok(nearest(points, made.mesh.geometry.index, bride.grip('R')) < 0.03)
    // The flowers are not between the two people.
    assert.ok(bride.grip('R').distanceTo(bride.grip('L')) > 0.3)
  }
})

test('the couple at the tree holds hands in every pose', (t) => {
  const made = pairOf(couple)
  for (const [his, hers] of [['pose-pair', 'pose-paired'], ['pose-pairGive', 'pose-paired'], ['pose-pairLook', 'pose-pairedLook'], ['pose-pairWave', 'pose-paired']]) assertHeld(t, made, [0, 'L'], [1, 'R'], [his, hers], [0.03, 0.085])
})

test('both people of the couple look at the phone', (t) => {
  const made = pairOf(couple)
  const phone = new THREE.Vector3()
  for (const _ of moments(made, ['pose-pairLook', 'pose-pairedLook'])) {
    const [him] = made.outfit.wearers
    phone.copy(him.grip('R')).y += 0.05
    for (const wearer of made.outfit.wearers) {
      const { eye } = wearer.person.character
      const move = wearer.pose('Head').clone().premultiply(wearer.place)
      const eyes = new THREE.Vector3(0, eye, 0.08).applyMatrix4(move)
      const ahead = new THREE.Vector3(0, 0, 1).transformDirection(move)
      const off = THREE.MathUtils.radToDeg(ahead.angleTo(phone.clone().sub(eyes)))
      // The eyes do the rest of the way.
      assert.ok(off < 25, `${wearer.person.character.id} looks ${off.toFixed(0)} degrees past the phone`)
    }
  }
})
