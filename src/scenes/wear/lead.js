import * as THREE from 'three'

/** The owner takes up the rest of the lead, so it hangs down by at most this much and does not touch the back of the dog. In metres. */
const [LENGTH, SAG] = [1.25, 0.1]
/** The lead does not touch the snow, in metres. */
const CLEAR = 0.06

/** The lead of a dog, from the hand `side` of its owner to the collar. It hangs lower when the dog comes nearer. `dog` is a Dog. */
export function addLead(outfit, wearer, side, dog, colour = '#7a1d22') {
  const [hand, low, ring] = [outfit.bone(), outfit.bone(), outfit.bone()]
  const [along, around] = [13, 6]
  outfit.sheet(along, around + 1, (i, k) => {
    const t = i / (along - 1)
    const a = (k / around) * Math.PI * 2
    return { p: [Math.cos(a) * 0.0065, Math.sin(a) * 0.0065, 0], bones: [[hand, (1 - t) ** 2], [low, 2 * t * (1 - t)], [ring, t * t]], colour }
  })
  outfit.shape(new THREE.TorusGeometry(0.036, 0.008, 6, 12).rotateY(Math.PI / 2), { bones: [[hand, 1]], colour })
  const end = new THREE.Vector3()
  outfit.each(() => {
    const start = wearer.grip(side)
    dog.collar(end)
    const slack = Math.sqrt(Math.max(0, LENGTH ** 2 - start.distanceToSquared(end)))
    const middle = (start.y + end.y) / 2
    // The lowest point of the curve is half way between its ends and this one.
    const y = Math.max(middle - Math.min(slack, SAG * 2), 2 * (dog.floor + CLEAR) - middle)
    outfit.matrixOf(hand).makeTranslation(start)
    outfit.matrixOf(ring).makeTranslation(end)
    outfit.matrixOf(low).makeTranslation((start.x + end.x) / 2, y, (start.z + end.z) / 2)
  })
}
