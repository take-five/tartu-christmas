import * as THREE from 'three'

/**
 * A line on the fur of the near model, from behind the left ear down the neck to the withers: a point, the way out of the fur, the
 * bones that move it, and how far the fingers of a hand bend there, in radians. Between the neck and the shoulders the line is up to
 * 14 mm above the skin, because a hand lies across the hollow. The points were measured on public/dog.bin.gz and change with it.
 */
export const LINE = [
  { p: [-0.027, 0.595, -0.01], n: [-0.45, 0.5, 0.74], bones: { neck2: 0.86, head: 0.08, neck1: 0.06 }, bend: 0.6 },
  { p: [-0.026, 0.567, 0.011], n: [-0.5, 0.48, 0.72], bones: { neck2: 0.75, neck1: 0.25 }, bend: 0.75 },
  { p: [-0.027, 0.5435, 0.0365], n: [-0.34, 0.58, 0.74], bones: { neck1: 0.82, chest: 0.18 }, bend: 0.55 },
  { p: [-0.023, 0.5165, 0.0525], n: [-0.32, 0.7, 0.64], bones: { neck1: 0.78, neck2: 0.11, bladeL: 0.11 }, bend: 0.25 },
  { p: [-0.029, 0.496, 0.079], n: [-0.48, 0.8, 0.36], bones: { neck1: 0.54, bladeL: 0.36, bladeR: 0.1 }, bend: 0.1 },
  { p: [-0.037, 0.475, 0.111], n: [-0.5, 0.85, 0.16], bones: { bladeL: 0.76, chest: 0.11, neck1: 0.13 }, bend: 0 },
]
const [part, end] = [new THREE.Vector3(), new THREE.Vector3()]

/** A point of the line in the world, in the present pose of the dog. */
function put(dog, { p, n, bones }, at, up) {
  at.set(0, 0, 0)
  up.set(0, 0, 0)
  for (const [name, weight] of Object.entries(bones)) {
    at.addScaledVector(dog.point(name, p, part), weight)
    up.addScaledVector(part.set(...n).transformDirection(dog.bones.get(name).matrixWorld), weight)
  }
}

/** The fur at a share of the line from 0 to 1: { at, up, along, bend }. `up` leads out of the fur, and `along` is the way in which the hair lies. */
export function furAt(dog, share) {
  const [fur, next] = [0, 1].map(() => ({ at: new THREE.Vector3(), up: new THREE.Vector3() }))
  const i = Math.min(LINE.length - 2, Math.floor(share * (LINE.length - 1)))
  put(dog, LINE[i], fur.at, fur.up)
  put(dog, LINE[i + 1], next.at, next.up)
  const along = end.copy(next.at).sub(fur.at).normalize().clone()
  const t = share * (LINE.length - 1) - i
  const bend = LINE[i].bend + (LINE[i + 1].bend - LINE[i].bend) * t
  return { at: fur.at.lerp(next.at, t), up: fur.up.lerp(next.up, t).normalize(), along, bend }
}
