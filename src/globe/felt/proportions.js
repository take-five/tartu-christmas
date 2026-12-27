import * as THREE from 'three'

const { fromHalfFloat, toHalfFloat } = THREE.DataUtils
const FLOATS = 12
const ARM = /^[LR](Hand|Finger)/
/** People who sit keep the height of their seat, whatever the length of their legs. */
const SITS = /^(sit|dine|sip|bite|ride|drive|reins|fish)/
/** The underside of a real person who sits is this far below the joints of the hips, and that of a soft one, in metres. */
const [SEAT, SOFT_SEAT] = [0.085, 0.13]
/** Felt figures bounce and waddle: the extra rise of the body in a step, its extra move to the side, and its lean, as multiples of the recorded sway. */
const [BOUNCE, SWAY, WADDLE] = [1.5, 0.5, 3.2]
/** The largest lean of a waddle, in radians. */
const MOST = 0.11
/** A hand stays this far from the outside of the coat, in metres. */
const CLEAR = 0.05
/** An arm keeps a small bend, because a straight one has no direction for its elbow. */
const LONGEST = 0.985

/**
 * The sizes of a soft figure, in metres: `hip` and `shoulder` are [to the side, up], `head` is the height of the joint of the head, and `skull` its middle.
 * `arm` is the length of an arm as a share of the recorded one, and `girth` lists [up, half width, half depth] of the coat, for the hands.
 */
export const BUILDS = {
  adult: { hip: [0.115, 0.5], shoulder: [0.215, 0.9], head: 0.985, skull: 1.235, crown: 1.5, arm: 0.76, girth: [[0, 0.3, 0.3], [0.3, 0.34, 0.33], [0.55, 0.315, 0.31], [0.75, 0.27, 0.27], [0.9, 0.2, 0.2], [0.98, 0.2, 0.24], [1.15, 0.28, 0.27], [1.35, 0.27, 0.26], [1.52, 0.1, 0.1]] },
  child: { hip: [0.1, 0.36], shoulder: [0.175, 0.66], head: 0.725, skull: 0.955, crown: 1.2, arm: 0.74, girth: [[0, 0.24, 0.24], [0.2, 0.275, 0.27], [0.4, 0.26, 0.255], [0.55, 0.22, 0.22], [0.67, 0.165, 0.17], [0.74, 0.2, 0.22], [0.88, 0.26, 0.25], [1.05, 0.25, 0.24], [1.22, 0.1, 0.1]] },
  bear: { hip: [0.13, 0.46], shoulder: [0.27, 0.95], head: 1.03, skull: 1.27, crown: 1.52, arm: 0.86, girth: [[0, 0.36, 0.36], [0.3, 0.42, 0.42], [0.55, 0.405, 0.42], [0.8, 0.33, 0.33], [0.95, 0.24, 0.24], [1.04, 0.22, 0.26], [1.2, 0.29, 0.3], [1.4, 0.27, 0.26], [1.55, 0.1, 0.1]] },
}

const between = (rows, at, k = 1) => {
  if (at <= rows[0][0]) return rows[0][k]
  const i = rows.findIndex(([y]) => y >= at)
  if (i < 0) return rows.at(-1)[k]
  const [a, b] = [rows[i - 1], rows[i]]
  return a[k] + ((b[k] - a[k]) * (at - a[0])) / (b[0] - a[0])
}

/** The joints of a soft figure in the pose of the files. All bones keep their directions, so a recorded turn means the same for both. */
export function softRest(names, parents, rest, build) {
  const old = rest.map((m) => new THREE.Vector3().setFromMatrixPosition(m))
  const at = (name) => names.indexOf(name)
  const leg = build.hip[1] / old[at('LThigh')].y
  const [low, high] = [old[at('Pelvis')].y, old[at('LUpperArm')].y]
  const joints = []
  names.forEach((name, i) => {
    const side = Math.sign(old[i].x)
    if (/Thigh$/.test(name)) joints[i] = new THREE.Vector3(side * build.hip[0], build.hip[1], 0)
    else if (/UpperArm$/.test(name)) joints[i] = new THREE.Vector3(side * build.shoulder[0], build.shoulder[1], 0)
    else if (/Clavicle$/.test(name)) joints[i] = new THREE.Vector3(side * build.shoulder[0] * 0.35, build.shoulder[1] + 0.01, 0)
    else if (name === 'Head') joints[i] = new THREE.Vector3(0, build.head, 0)
    else if (name === 'Neck') joints[i] = new THREE.Vector3(0, build.head - 0.04, 0)
    else if (/^(Pelvis|Spine\d?)$/.test(name)) joints[i] = new THREE.Vector3(0, build.hip[1] + ((old[i].y - low) / (high - low)) * (build.shoulder[1] - build.hip[1]), 0)
    else {
      const share = /Calf|Foot|Toe/.test(name) ? leg : /Forearm|Hand/.test(name) ? build.arm : 1
      joints[i] = old[i].clone().sub(old[parents[i]]).multiplyScalar(share).add(joints[parents[i]])
    }
  })
  return { leg, joints, rest: rest.map((m, i) => m.clone().setPosition(joints[i])) }
}

/** The bones above each bone in the order of the files. The thighs hang from the spine there, but the hips carry them. */
export function parentsOf(names, bones) {
  return bones.map((bone, i) => (/Thigh$/.test(names[i]) ? names.indexOf('Pelvis') : bones.indexOf(bone.parent)))
}

/**
 * Gives the recorded poses to a soft figure: { data, clips } like bakeClips(). The legs keep all angles, so the feet do not slide.
 * The hands go to the same places on the new body, for example to the mouth, and never into the coat.
 * `eye` is the height of the recorded eyes. It is a generator, because it takes some tenths of a second.
 */
export function* softPoses({ data, width, height, clips }, { names, parents, rest }, build, eye) {
  const soft = softRest(names, parents, rest, build)
  const old = rest.map((m) => new THREE.Vector3().setFromMatrixPosition(m))
  const count = names.length
  const at = (name) => names.indexOf(name)
  const [pelvis, spine2, neck] = ['Pelvis', 'Spine2', 'Neck'].map(at)
  const arms = ['L', 'R'].map((side) => ({ side: side === 'L' ? 1 : -1, clavicle: at(`${side}Clavicle`), upper: at(`${side}UpperArm`), fore: at(`${side}Forearm`), hand: at(`${side}Hand`), rest: names.flatMap((name, i) => (name[0] === side && ARM.test(name) ? [i] : [])) }))
  const inArm = new Set(arms.flatMap((arm) => [arm.upper, arm.fore, ...arm.rest]))
  const above = new Set(names.flatMap((name, i) => (/^Spine|^Neck|^Head|lip$|Clavicle/.test(name) ? [i] : [])))
  // Heights on the real body, and the same places on the soft one.
  const levels = [[0, 0], [old[at('LThigh')].y, build.hip[1]], [old[arms[0].upper].y, build.shoulder[1]], [eye - 0.07, build.skull - 0.1], [eye, build.skull], [eye + 0.14, build.crown]]
  const wide = build.shoulder[0] / old[arms[0].upper].x
  const out = new Uint16Array(data)
  const turns = names.map(() => new THREE.Matrix3())
  const [was, now] = [0, 1].map(() => names.map(() => new THREE.Vector3()))
  const offset = names.map((_, i) => (i === pelvis ? null : soft.joints[i].clone().sub(soft.joints[parents[i]])))
  const read = (row) => {
    for (let b = 0, k = row * width * 4; b < count; b++, k += FLOATS) {
      const n = Array.from({ length: FLOATS }, (_, j) => fromHalfFloat(data[k + j]))
      turns[b].set(n[0], n[1], n[2], n[4], n[5], n[6], n[8], n[9], n[10])
      was[b].copy(old[b]).applyMatrix3(turns[b]).add(new THREE.Vector3(n[3], n[7], n[11]))
    }
  }
  const [q, a, goal, pole, elbow, way, d1, d2] = Array.from({ length: 8 }, () => new THREE.Vector3())
  const [chest, lean] = [new THREE.Matrix3(), new THREE.Matrix3()]
  const turned = new THREE.Matrix4()
  const swing = (from, to) => new THREE.Matrix3().setFromMatrix4(turned.makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(from.normalize(), to.normalize())))

  const reach = ({ side, clavicle, upper, fore, hand, rest: fingers }) => {
    chest.copy(turns[spine2]).transpose()
    q.copy(was[hand]).sub(was[spine2]).applyMatrix3(chest).add(old[spine2])
    q.set(q.x * wide, between(levels, q.y), q.z * 0.95)
    const [w, d] = [1, 2].map((k) => between(build.girth, q.y, k) + CLEAR)
    const inside = Math.hypot(q.x / w, q.z / d)
    if (inside < 1) {
      // Out to the side for an arm that hangs, and to the front for one that holds something.
      if (inside < 0.05) q.z += d * 0.5
      const by = 1 / Math.hypot(q.x / w, q.z / d)
      q.x *= by
      q.z *= by
    }
    goal.copy(q).sub(soft.joints[spine2]).applyMatrix3(turns[spine2]).add(now[spine2])
    now[upper].copy(offset[upper]).applyMatrix3(turns[clavicle]).add(now[clavicle])
    a.copy(now[upper])
    const [long, short] = [offset[fore].length(), offset[hand].length()]
    way.subVectors(goal, a)
    const far = Math.max(Math.abs(long - short) + 0.02, Math.min(way.length(), (long + short) * LONGEST))
    way.normalize()
    // The recorded direction of the elbow, and out of the way of the coat.
    pole.copy(was[fore]).sub(was[upper]).addScaledVector(q.subVectors(was[hand], was[upper]), -0.5).normalize()
    pole.add(q.set(side * 0.9, -0.35, -0.3).applyMatrix3(turns[spine2]))
    pole.addScaledVector(way, -pole.dot(way)).normalize()
    const along = (long ** 2 - short ** 2 + far ** 2) / (2 * far)
    elbow.copy(a).addScaledVector(way, along).addScaledVector(pole, Math.sqrt(Math.max(0, long ** 2 - along ** 2)))
    goal.copy(a).addScaledVector(way, far)
    d1.copy(offset[fore]).applyMatrix3(turns[upper])
    turns[upper].premultiply(swing(d1, d2.subVectors(elbow, a)))
    d1.copy(offset[hand]).applyMatrix3(turns[fore])
    const bent = swing(d1, d2.subVectors(goal, elbow))
    turns[fore].premultiply(bent)
    now[fore].copy(elbow)
    // The wrist keeps its bend.
    for (const i of fingers) {
      turns[i].premultiply(bent)
      now[i].copy(offset[i]).applyMatrix3(turns[parents[i]]).add(now[parents[i]])
    }
  }

  for (const [name, { row, frames }] of Object.entries(clips)) {
    const isSeat = SITS.test(name)
    const isWalk = name.startsWith('walk')
    let [middle, high] = [0, 0]
    if (isWalk) for (let f = 0; f < frames; f++) {
      read(row + f)
      middle += was[pelvis].x / frames
      high += was[pelvis].y / frames
    }
    for (let f = 0; f <= frames; f++) {
      read(row + f)
      const hips = was[pelvis]
      now[pelvis].set(hips.x * soft.leg, isSeat ? hips.y - SEAT + SOFT_SEAT : hips.y * soft.leg, hips.z * (isSeat ? 1 : soft.leg))
      const side = isWalk ? hips.x - middle : 0
      const [rise, aside] = [isWalk ? (hips.y - high) * BOUNCE : 0, side * SWAY]
      lean.setFromMatrix4(turned.makeRotationZ(Math.max(-MOST, Math.min(MOST, -side * WADDLE))))
      for (let i = 0; i < count; i++) {
        if (i === pelvis || inArm.has(i)) continue
        now[i].copy(offset[i]).applyMatrix3(turns[parents[i]]).add(now[parents[i]])
      }
      // The legs are done now. The body above them bounces, and the coat goes with it.
      if (isWalk) for (const i of [pelvis, ...above]) {
        turns[i].premultiply(lean)
        if (i === pelvis) now[i].add(q.set(aside, rise, 0))
        else now[i].copy(offset[i]).applyMatrix3(turns[parents[i]]).add(now[parents[i]])
      }
      for (const arm of arms) reach(arm)
      for (let b = 0, k = (row + f) * width * 4; b < count; b++, k += FLOATS) {
        const e = turns[b].elements
        q.copy(soft.joints[b]).applyMatrix3(turns[b]).sub(now[b]).negate()
        ;[e[0], e[3], e[6], q.x, e[1], e[4], e[7], q.y, e[2], e[5], e[8], q.z].forEach((v, j) => { out[k + j] = toHalfFloat(v) })
      }
    }
    yield
  }
  return { bake: { data: out, width, height, clips }, rest: soft.rest, joints: soft.joints, leg: soft.leg }
}
