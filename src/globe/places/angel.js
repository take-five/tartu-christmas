import * as THREE from 'three'
import { FeltPuppet } from '../felt/heroes/FeltPuppet.js'
import { WAY } from '../path/way.js'
import { Line } from '../path/Line.js'
import { ANGEL, DEVIL } from '../wake/districts.js'
import { ANGEL_REST, Joints } from './bones.js'
import { Shine } from './Shine.js'

/** Seconds after the press when it wakes, when it takes off, and when it leaves for the next bridge. */
const [WAKES, RISES, LEAVES] = [0.5, 1.3, 3.6]
/** Metres in a second on the way, and how high it flies above the street. */
const [FAST, HIGH] = [7.5, 4.4]
/** The snow on the railing is this high above the bridge, in metres. */
export const RAILING = 1.4
/** It waits for the player here, [x, z], beside Devil's Bridge. */
const WAITS = [-377.5, 119.5]
const soft = (t) => { const k = Math.max(0, Math.min(1, t)); return k * k * (3 - 2 * k) }

/** Her size, because the player sees her from the street far below. The model is 1.45 m high with its ring. */
const SIZE = 3.2
/** The height of her chest above her feet, in metres. */
export const CHEST = 0.62 * SIZE
/** How far a lid turns until it covers the eye, in radians. */
const SHUT = 1.55

/**
 * `wakes`, `flies` and `rises` go from 0 to 1: how much she is awake, is on her way, and is in the air. `beat` goes from -1 to 1 with the wings.
 * Asleep she lays her head on one side and folds her wings behind her back.
 */
export function poseAngel(joints, { wakes, flies, rises, beat, time }) {
  const sleep = 1 - wakes
  const yawn = Math.sin(Math.PI * wakes)
  const sway = Math.sin(time * 1.7)
  joints.turn('Body', null, [0.03 * sway * wakes, 0, 0])
  joints.turn('Hem', 'Body', [0.42 * flies + 0.07 * rises * Math.sin(time * 2.3), 0, 0.05 * rises * Math.sin(time * 1.9)])
  joints.turn('Neck', 'Body')
  joints.turn('Head', 'Body', [0.34 * sleep - 0.22 * yawn - 0.3 * flies, 0.12 * wakes * Math.sin(time * 0.6), 0.24 * sleep + 0.05 * sway * wakes])
  const lid = Math.max(sleep, time % 3.7 < 0.13 ? 1 : 0)
  const oh = Math.max(0.01, 1.15 * yawn)
  joints.turn('Oh', 'Head', undefined, { size: [oh, oh, oh] })
  joints.turn('Smile', 'Head', undefined, { size: [Math.max(0.02, (0.8 + 0.2 * wakes) * (1 - 1.4 * yawn)), 0.6 + 0.4 * wakes, 1] })
  // She holds the star ahead when she lights the way.
  const lift = new THREE.Vector3(0, 0.14 * flies + 0.05 * yawn - 0.02 * sleep, 0.1 * flies)
  joints.turn('Star', 'Body', [0, 0, 0.05 * sway * wakes], { move: lift.toArray() })
  for (const [side, k] of [['L', 1], ['R', -1]]) {
    joints.turn(`${side}Lid`, 'Head', [SHUT * lid, 0, 0])
    joints.turn(`${side}Brow`, 'Head', undefined, { move: [0, 0.016 * yawn - 0.008 * sleep, 0] })
    joints.arm(side, 'Body', joints.point('Body', joints.rest[`${side}Hand`].clone().add(lift)), new THREE.Vector3(k, -0.9, -0.3))
    joints.turn(`${side}Calf`, 'Body', [0.7 * flies + 0.22 * rises * Math.sin(time * 2.6 + k), 0, 0])
    joints.turn(`${side}Foot`, `${side}Calf`, [0.5 * rises, 0, 0])
    const flap = wakes * (0.1 + (0.18 + 0.3 * rises) * beat)
    joints.turn(`${side}Wing`, 'Body', [0, k * (1.05 * sleep + 0.12 * wakes - 0.25 * flap), k * (flap - 0.55 * sleep)])
    joints.turn(`${side}Tip`, `${side}Wing`, [0, k * 0.35 * sleep, k * (0.75 * flap - 0.75 * sleep)])
  }
}

/** The angel sleeps on the railing of Angel's Bridge. It wakes, flies ahead to Devil's Bridge, and lights the way. */
export function angelsBridge({ city, field, prepare }) {
  const { terrain: { walk } } = city
  const high = walk(...ANGEL, 40)
  const puppet = new FeltPuppet(field, ANGEL_REST, { angel: Object.keys(ANGEL_REST) }, { ball: [0.75, 1.3], spots: 0, prepare, glow: { value: new THREE.Vector3(1.5, 0, 0) } })
  const { group } = puppet
  const joints = new Joints(puppet, ANGEL_REST)
  group.rotation.order = 'YXZ'
  group.scale.setScalar(SIZE)
  const shine = new Shine([0.3, 0.18, 0.07], 4.5)
  const line = new Line([ANGEL, ...WAY.devil.slice(4, -2), WAITS])
  const [ex, ez] = WAY.devil[0]
  const sleeps = new THREE.Vector3(ANGEL[0], high + RAILING, ANGEL[1])
  const at = sleeps.clone()
  /** Metres along the way to the next bridge. */
  let s = 0
  let heading = Math.atan2(ex - ANGEL[0], ez - ANGEL[1])
  let away = 0
  /** How much she is on her way, from 0 to 1. */
  let flying = 0
  const facing = heading
  const angel = {
    high,
    at,
    /** Metres that it moves aside, for a ball that comes. */
    dodge: 0,
    puppet,
    meshes: [group, shine.mesh],
    update({ since, isAwake, time, dt, isCalm, player }) {
      const t = since ?? (isAwake ? 1e3 : 0)
      if (!isAwake) [s, away] = [0, 0]
      else if (since === null && !away) s = line.length
      const up = soft((t - RISES) / 1.6)
      if (isAwake && t > LEAVES) {
        away = 1
        // It does not leave the player far behind.
        const near = line.nearest(player.x, player.z).along
        s = Math.min(line.length, s + FAST * dt * (s - near > 32 ? 0 : 1))
      }
      const [x, z] = line.at(s)
      const flies = soft(s / 6)
      const goal = new THREE.Vector3(x, sleeps.y + up * 1.6, z)
      if (flies) goal.y += (walk(x, z, goal.y - 3) + HIGH - goal.y) * flies
      goal.y += up * 0.25 * Math.sin(time * 1.9)
      if (s === line.length) {
        goal.x += 1.2 * Math.sin(time * 0.7) + angel.dodge * 0.9
        goal.z += 0.8 * Math.cos(time * 0.9)
        goal.y += Math.abs(angel.dodge) * 0.7
      }
      at.lerp(goal, isAwake ? 1 - Math.exp(-dt * 3.2) : 1)
      if (since === null && at.distanceTo(goal) > 30) at.copy(goal)
      const moves = s > 0.5 && s < line.length
      const [nx, nz] = line.at(s + 2)
      const to = moves ? Math.atan2(nx - x, nz - z) : s ? Math.atan2(DEVIL[0] - at.x, DEVIL[1] - at.z) : facing
      heading = isAwake ? heading + Math.atan2(Math.sin(to - heading), Math.cos(to - heading)) * Math.min(1, dt * 3) : facing
      group.position.copy(at)
      const wakes = soft((t - WAKES) / 0.7)
      flying += (Number(moves) - flying) * (isAwake ? Math.min(1, dt * 3) : 1)
      // She leans to one side in her sleep, and ahead in the flight.
      group.rotation.set((1 - wakes) * 0.08 + flying * 0.35, heading, (1 - wakes) * 0.1)
      puppet.show(Math.hypot(player.x - at.x, player.z - at.z) / SIZE)
      // She can wait in a place that sleeps.
      puppet.glow.value.set(0.12 + 0.24 * wakes, 0, wakes)
      if (group.visible) poseAngel(joints, { wakes, flies: flying, rises: isAwake ? up : 0, beat: isCalm ? 0.1 : Math.sin(time * (moves ? 8 : 6)), time })
      shine.put({ x: at.x, y: at.y + CHEST, z: at.z }, walk(at.x, at.z, at.y - 1), wakes * (0.9 + 0.1 * Math.sin(time * 3)))
    },
  }
  return angel
}
