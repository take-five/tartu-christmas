import * as THREE from 'three'
import { soft } from './Part.js'
import { BONES } from './shape.js'
import { BASE, MIDDLE } from './sizes.js'
import { THINGS, WAYS, ballsAt, jointsAt } from './plan.js'

const clamp = (v) => Math.max(0, Math.min(1, v))
const [turnY, turnX] = [new THREE.Matrix4(), new THREE.Matrix4()]
const HIDDEN = new THREE.Matrix4().makeScale(0, 0, 0)

/** The angle that a ball has turned on its way, in radians. It grows on the way, so it turns less and less for each metre. */
function turned(ball, { rolls, full }, s) {
  const more = (full - rolls) / WAYS[ball].length
  return Math.log((rolls + more * s) / rolls) / more
}

/** Things come from the front of the snowman, or out of the snow. */
const STARTS = {
  stones: { ahead: 0.06 }, carrot: { ahead: 0.08 }, buttons: { ahead: 0.06 },
  scarf: { wide: 0.7 },
  twigs: { wide: 0.55 },
}

/** Sets the matrix of each part of the snowman at a time of the plan. The space is the one of its geometry. `ground([right, ahead])` is the height there. */
export function poseSnowman(time, matrices, ground = () => 0) {
  const of = (bone) => matrices[BONES.indexOf(bone)]
  const balls = ballsAt(time)
  for (const [name, sizes] of [['base', BASE], ['middle', MIDDLE], ['head', null]]) {
    const { at, y, radius, s, turned: held = 0 } = balls[name]
    const way = sizes && WAYS[name].at(s).way
    turnY.makeRotationY(held + (way ? Math.atan2(-way[0], way[1]) : 0))
    turnX.makeRotationX(sizes ? turned(name, sizes, s) : 0)
    of(name).copy(turnY).multiply(turnX).scale(new THREE.Vector3(radius, radius, radius)).setPosition(-at[0], y + ground(at), at[1])
  }
  for (const [i, name] of ['lowerJoint', 'upperJoint'].entries()) {
    const full = jointsAt(time)[i]
    const wide = 0.72 + 0.28 * soft(full)
    of(name).copy(full ? turnX.makeScale(wide, 1, wide) : HIDDEN)
  }
  for (const [name, { from, to }] of Object.entries(THINGS)) {
    const share = soft(clamp((time - from) / (to - from)))
    const { ahead = 0, wide = 1 } = STARTS[name]
    const size = wide + (1 - wide) * share
    of(name).copy(time > from ? turnX.makeScale(size, 1, name === 'twigs' ? 1 : size).setPosition(0, 0, ahead * (1 - share)) : HIDDEN)
  }
}
