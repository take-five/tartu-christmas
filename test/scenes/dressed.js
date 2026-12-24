import * as THREE from 'three'
import { advance } from '../../src/people/playback.js'
import { rng } from '../../src/random.js'
import { createMembers, dressMembers } from '../../src/scenes/members.js'
import { Outfit } from '../../src/scenes/wear/Outfit.js'

/** The people of a group in their clothes at their places, without the animals. The scene looks along +z. `characters` are the loaded ones by their id. */
export function dress(group, characters) {
  const members = createMembers(group, characters, rng(3))
  const people = members.filter(({ animal }) => !animal)
  const { pace = 0 } = group
  people.forEach((p) => Object.assign(p, { x: p.side ?? -p.at[0], z: p.at?.[1] ?? -p.back, heading: 0, speed: pace }))
  const outfit = new Outfit(people)
  for (const _ of dressMembers(outfit, group, members));
  const mesh = outfit.mesh(new THREE.MeshBasicMaterial())
  const step = (dt = 1 / 30) => {
    for (const p of people) {
      p.z += pace * dt
      advance(p.motion, p.character.clips, dt, (pace * dt) / p.scale)
    }
    outfit.update(dt)
    mesh.skeleton.update()
  }
  const points = () => Array.from({ length: mesh.geometry.attributes.position.count }, (_, i) => mesh.getVertexPosition(i, new THREE.Vector3()))
  step()
  return { people, outfit, mesh, step, points }
}

/** Metres from a place to the surface of the nearest triangle. */
export function nearest(points, { array: index }, p) {
  const triangle = new THREE.Triangle()
  const closest = new THREE.Vector3()
  let best = Infinity
  for (let i = 0; i < index.length; i += 3) {
    triangle.set(points[index[i]], points[index[i + 1]], points[index[i + 2]])
    if (triangle.a.distanceTo(p) - 0.6 < best) best = Math.min(best, triangle.closestPointToPoint(p, closest).distanceTo(p))
  }
  return best
}

const skinned = new THREE.Vector3()

/** The place of a point of the body in the world, in the present pose. */
export const posed = (wearer, { p, bones }) => bones.reduce((at, [name, w]) => at.addScaledVector(skinned.copy(p).applyMatrix4(wearer.pose(name)), w), new THREE.Vector3()).applyMatrix4(wearer.place)

/** Shows moments of whole clips, one after the other, for people who stand. `clips` has one for each person, and nothing keeps the present one. */
export function* moments({ people, outfit, mesh }, clips, count = 12) {
  for (let k = 0; k < count; k++) {
    people.forEach(({ motion, character }, i) => {
      const clip = clips[i] ?? motion.clip
      // People do not move in the same rhythm.
      const time = character.clips[clip].duration * ((k / count + i * 0.37) % 1)
      Object.assign(motion, { clip, from: clip, time, fromTime: time, fade: 1 })
    })
    outfit.update(1 / 30)
    mesh.skeleton.update()
    yield k
  }
}
