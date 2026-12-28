import * as THREE from 'three'
import { BRUSH } from '../../../tractor/model.js'
import { FeltPuppet } from './FeltPuppet.js'

const vec = (...p) => new THREE.Vector3(...p)

export const RADIUS = { rear: 0.52, front: 0.3, brush: 0.29 }
/** The places of the bones in the model of tools/globe/figures/tractor.py. The brush stands across by `BRUSH.yaw` of src/tractor/model.js. */
export const REST = {
  Body: vec(0, 0, 0), Rear: vec(0, RADIUS.rear, -0.7), LFront: vec(0.45, RADIUS.front, 0.7), RFront: vec(-0.45, RADIUS.front, 0.7),
  Brush: vec(0, RADIUS.brush, 1.64), Key: vec(0, 1.12, -1.02), Puff: vec(-0.13, 1.4, 0.76),
}

/** The direction of the stick of the brush. */
const STICK = vec(Math.cos(BRUSH.yaw), 0, -Math.sin(BRUSH.yaw))
/** Metres between two clicks of the key, and the part of a turn of each one. At full speed it clicks 6 times in a second, as in its sound. */
const [CLICK, TEETH] = [1.25 / 6, 24]
/** The key moves in this share of the time between two clicks and then waits. */
const MOVES = 0.45
/** The tail of the otter would go through the seat and hide the key. Everybody on a seat has none, see people/look.js. The bit of an apron chooses its hat. */
const DRIVER = { id: 'm8', scale: 1, look: { coat: '#2f6f8a', hat: '#a3262a', scarf: '#a3262a', trousers: '#33363f', shoes: '#5a3c24', hair: '#4a3a2a', bag: '#1f2126', apron: true } }
const { floor, min, max, sin, cos, PI, hypot } = Math

/** The angle of the key after so many metres, in radians. */
export function keyAt(driven) {
  const clicks = driven / CLICK
  const t = min(1, (clicks - floor(clicks)) / MOVES)
  return ((floor(clicks) + t * t * (3 - 2 * t)) / TEETH) * PI * 2
}

/** The tractor of the city as a wind-up toy, for Tractor.js. The fields are explained in src/tractor/realTractor.js. */
export function toyTractor(prepare) {
  const glow = { value: new THREE.Vector3(1, 1, 0) }
  let puppet
  const turned = (name, ...angles) => puppet.set(name, new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...angles)).setPosition(REST[name]))
  return {
    radius: RADIUS,
    driver: DRIVER,
    async build({ field }) {
      puppet = new FeltPuppet(field, REST, { tractor: Object.keys(REST) }, { ball: [0.8, 2.4], spots: 0, glow, prepare })
      await puppet.ready
      return [puppet.group]
    },
    show({ spin, steer, beam }, { driven, away, camera }) {
      const { x, y, z } = spin.value
      turned('Rear', x, 0, 0)
      for (const name of ['LFront', 'RFront']) turned(name, y, steer.value, 0, 'YXZ')
      // The model has the brush across already, so it turns around its own stick.
      puppet.set('Brush', new THREE.Matrix4().makeRotationAxis(STICK, z).setPosition(REST.Brush))
      const angle = keyAt(driven)
      turned('Key', 0, 0, angle)
      // Each click pushes the smoke up a little.
      const push = sin(PI * ((driven / CLICK) % 1))
      puppet.set('Puff', new THREE.Matrix4().makeScale(1 + 0.06 * push, 1 + 0.12 * push, 1 + 0.06 * push).setPosition(REST.Puff.clone().add(vec(0, 0.02 * push, 0))))
      // The mirror in the orange lamp turns, so each viewer sees it stronger and weaker.
      const { elements: m } = puppet.group.matrixWorld
      const [dx, dz] = [camera.position.x - m[12], camera.position.z - m[14]]
      const seen = 0.5 + (0.5 * (dx * sin(beam.value) + dz * cos(beam.value))) / max(0.01, hypot(dx, dz))
      glow.value.set(1.6, 0.5 + 2.6 * seen ** 3, 0)
      puppet.show(away)
    },
  }
}
