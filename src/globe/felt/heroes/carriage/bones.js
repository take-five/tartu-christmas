import * as THREE from 'three'
import { SIZE } from '../../../../carriage/size.js'

const vec = (...p) => new THREE.Vector3(...p)
/** The bones of the horse of the city, so the toy walks with the same steps: name, parent, place and end. Of each pair only the right one is here. x goes to the right, y up and z to the back, as in src/carriage/horse. */
const MIDDLE = [
  ['pelvis', null, [0, 1.446, 0.689], [0, 1.429, 1.307]],
  ['chest', 'pelvis', [0, 1.446, 0.689], [0, 1.34, 0.053]],
  ['neck1', 'chest', [0, 1.34, 0], [0, 1.57, -0.247]],
  ['neck2', 'neck1', [0, 1.57, -0.247], [0, 1.923, -0.494]],
  ['head', 'neck2', [0, 1.923, -0.494], [0, 1.623, -0.848]],
  ['tail1', 'pelvis', [0, 1.429, 1.554], [0, 1.199, 1.678]],
  ['tail2', 'tail1', [0, 1.199, 1.678], [0, 0.864, 1.704]],
  ['tail3', 'tail2', [0, 0.864, 1.704], [0, 0.528, 1.704]],
]
const PAIRS = [
  ['ear', 'head', [0.075, 2.064, -0.521], [0.088, 2.197, -0.592]],
  ['blade', 'chest', [0.115, 1.464, 0.035], [0.203, 1.093, -0.159]],
  ['arm', 'blade', [0.203, 1.093, -0.159], [0.207, 0.917, 0.044]],
  ['forearm', 'arm', [0.207, 0.917, 0.044], [0.225, 0.51, 0.026]],
  ['cannon', 'forearm', [0.225, 0.51, 0.026], [0.225, 0.184, 0.053]],
  ['hoof', 'cannon', [0.225, 0.184, 0.053], [0.225, 0.016, -0.071]],
  ['thigh', 'pelvis', [0.15, 1.305, 1.218], [0.212, 1.022, 1.095]],
  ['shank', 'thigh', [0.212, 1.022, 1.095], [0.207, 0.669, 1.545]],
  ['shin', 'shank', [0.207, 0.669, 1.545], [0.212, 0.21, 1.598]],
  ['heel', 'shin', [0.212, 0.21, 1.598], [0.212, 0.016, 1.483]],
]
const isPair = (name) => PAIRS.some(([pair]) => pair === name)
/** For Rig.js, in the form of readAnimal(). */
export const PONY = [
  ...MIDDLE.map(([name, parent, at, end]) => ({ name, parent, at, end })),
  ...PAIRS.flatMap(([name, parent, at, end]) => [['L', -1], ['R', 1]].map(([side, sign]) => ({
    name: name + side, parent: isPair(parent) ? parent + side : parent, at: [at[0] * sign, at[1], at[2]], end: [end[0] * sign, end[1], end[2]],
  }))),
  { name: 'hands', parent: null, at: [0, 1.72, 2.9], end: [0, 1.72, 2.9] },
]

/** The models of tools/globe/figures look along +z, and their left side is +x. */
const turned = ([x, y, z]) => vec(-x, y, -z)
/** 'forearmL' is 'LForearm' in a model, because the scripts there mirror by the first letter. */
const nameOf = (name) => name.replace(/^(.)(.*?)([LR]?)$/, (_, first, rest, side) => side + first.toUpperCase() + rest)
const [HALF, AXLE] = [SIZE.track / 2, SIZE.wheelbase / 2]

/** The figures of tools/globe/figures: the bones of the Rig that each one uses, the names there, and their places in the model. */
export const PONY_REST = {
  ...Object.fromEntries(PONY.map(({ name, at }) => [nameOf(name), turned(at)])),
  // Both are too far behind the horse for the file. Reins and shafts are straight, so they only need to end at their bone.
  Hands: vec(0, 1.72, -2.05),
  Shafts: vec(0, 0.8, -2.1),
}
export const COACH_REST = {
  Body: vec(0, 0, 0), Axle: vec(0, 0, AXLE), Rug: vec(0, 0.62, -0.42), Key: vec(0, 0.86, -1.24),
  LFront: vec(HALF, SIZE.front, AXLE), RFront: vec(-HALF, SIZE.front, AXLE), LRear: vec(HALF, SIZE.rear, -AXLE), RRear: vec(-HALF, SIZE.rear, -AXLE),
}
const COACH = { Shafts: 'shafts', Body: 'body', Axle: 'axle', Rug: 'lap', LFront: 'wheelFL', RFront: 'wheelFR', LRear: 'wheelRL', RRear: 'wheelRR' }
const OF_HORSE = Object.fromEntries(PONY.map(({ name }) => [nameOf(name), name]))
/** The name of a bone of a model in Rig.js. */
export const rigName = (name) => COACH[name] ?? OF_HORSE[name]
