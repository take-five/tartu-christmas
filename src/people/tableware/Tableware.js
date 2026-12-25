import * as THREE from 'three'
import { rgb } from '../../geo/MeshBuilder.js'
import { lit } from '../../light/LightField.js'
import { Gear } from '../gear/Gear.js'
import { boneMatrix, placeOf } from '../gear/bone.js'
import { BITE, FORK_REST, SIP, forkAt } from '../moves/dining.js'
import { FORK_IN_HAND, GRIP, PLACES, VESSEL, handFrame } from './holding.js'
import { KINDS, SERVED, thingsGeometry } from './things.js'

/** The most things on all tables near the player. */
const MOST = 160
/** The layer of things indoors, see rooms/Rooms.js. */
const INDOORS = 1
/** Seconds in which a thing goes from its place on the table into the hand. The hand holds still then. */
const MEETS = 0.25
/** The food is on the fork from the cake to the mouth, in seconds of the clip. */
const FULL = [1.85, 3.15]
const WHITE = [1, 1, 1]
const colours = new Map(Object.values(SERVED).map(({ colour }) => [colour, colour ? rgb(colour) : WHITE]))

export const FORK = (() => {
  const { tip, turn } = forkAt(new THREE.Vector3(PLACES.plate[0] + FORK_REST.tip[0], FORK_REST.tip[1], PLACES.plate[1] + FORK_REST.tip[2]), FORK_REST.way)
  return new THREE.Matrix4().compose(tip, turn, new THREE.Vector3(1, 1, 1))
})()
const onTable = ([x, z], y = 0) => new THREE.Matrix4().makeTranslation(x, y, z)
export const [CUP, SAUCER, DISH] = [onTable(PLACES.vessel, VESSEL.foot), onTable(PLACES.vessel), onTable(PLACES.plate)]

/** The matrices of the held things from the rest pose of a skeleton, for the bone of the right hand. */
const grips = new WeakMap()
function gripsOf(skeleton) {
  if (!grips.has(skeleton)) {
    const { names, rest } = skeleton
    const frame = handFrame(new Map(names.map((name, i) => [name, rest[i]])))
    grips.set(skeleton, { hand: names.indexOf('RHand'), sip: frame.clone().multiply(GRIP), bite: frame.multiply(FORK_IN_HAND) })
  }
  return grips.get(skeleton)
}

/** How much a thing is in the hand and not on the table, from 0 to 1. */
export function heldShare({ clip, time, fade }, name, { held: [from, to] }) {
  if (clip !== name || fade < 1) return 0
  return Math.min(1, Math.max(0, Math.min(time - from, to - time) / MEETS))
}

const [table, body, bone, goal] = Array.from({ length: 4 }, () => new THREE.Matrix4())
const [a, b] = [0, 1].map(() => ({ at: new THREE.Vector3(), turn: new THREE.Quaternion(), size: new THREE.Vector3() }))

/** The place of the cup or the fork of somebody at a table, in the world. `rest` is its place on the table. */
export function thingAt(person, name, move, rest, target) {
  placeOf({ ...person, y: person.meal.top, lift: 0 }, table)
  target.multiplyMatrices(table, rest)
  const share = heldShare(person.motion, name, move)
  if (!share) return target
  const grip = gripsOf(person.character.skeleton)
  goal.multiplyMatrices(placeOf(person, body), boneMatrix(person, grip.hand, bone)).multiply(grip[name])
  target.decompose(a.at, a.turn, a.size)
  goal.decompose(b.at, b.turn, b.size)
  return target.compose(a.at.lerp(b.at, share), a.turn.slerp(b.turn, share), a.size)
}

/** The light of a room, as in people/material.js, because its lamps are not in the light field. */
const material = (field) => lit(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, side: THREE.DoubleSide }), field, {
  vertexPars: 'attribute float dye;\nattribute float kind;\nattribute vec4 look;',
  vertex: 'vColor.rgb *= mix( vec3( 1.0 ), look.rgb, dye );\nif ( abs( kind - look.w ) > 0.5 ) gl_Position = vec4( 0.0 );',
  emissive: `
    float up = 0.5 + 0.5 * inverseTransformDirection( normal, viewMatrix ).y;
    totalEmissiveRadiance += diffuseColor.rgb * vec3( 1.0, 0.76, 0.5 ) * ( 0.12 + 0.75 * up * up ) * 0.85;`,
})

/** The cups, the glasses, the plates and the forks of everybody with a `meal` { things, top }, in one draw call. `top` is the height of the table. */
export class Tableware {
  constructor(scene, field) {
    this.gear = new Gear(thingsGeometry(), field, MOST, material(field))
    this.gear.mesh.layers.enable(INDOORS)
    scene.add(this.gear.mesh)
  }

  /** Call it after PeopleRenderer.update(), which tells who is in the picture. */
  update(people) {
    const matrix = new THREE.Matrix4()
    const put = (kind, colour) => this.gear.put(matrix, colours.get(colour), KINDS.indexOf(kind))
    for (const person of people) {
      if (!person.meal || person.level < 0) continue
      placeOf({ ...person, y: person.meal.top, lift: 0 }, table)
      for (const { vessel, below, dish, colour } of person.meal.things) {
        matrix.multiplyMatrices(table, dish ? DISH : SAUCER)
        put(dish ?? below)
        if (vessel) {
          thingAt(person, 'sip', SIP, CUP, matrix)
          put(vessel, colour)
          continue
        }
        thingAt(person, 'bite', BITE, FORK, matrix)
        put('fork')
        const { clip, time } = person.motion
        if (clip === 'bite' && time > FULL[0] && time < FULL[1]) put('morsel')
      }
    }
    this.gear.finish()
  }
}
