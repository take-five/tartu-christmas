// Usage: node tools/globe/figures/joints.mjs > <joints.json>
// The places of the bones of each figure and the directions of a hand that drinks, for the scripts in Blender.
import { felt } from '../../../test/globe/felt/folk.js'
import { FIGURES } from '../../../src/globe/felt/figures/builds.js'
import { REST } from '../../../src/globe/felt/heroes/Snowman.js'
import { REST as TRACTOR } from '../../../src/globe/felt/heroes/toyTractor.js'
import { COACH_REST, PONY_REST } from '../../../src/globe/felt/heroes/carriage/bones.js'
import { ANGEL_REST, DEVIL_REST, HOUSE_REST } from '../../../src/globe/places/bones.js'
import { FISH_REST } from '../../../src/globe/path/fishKinds.js'
import { GINGER_REST, MONK_REST, MOUSE_REST, PORCH_REST, SQUIRREL_REST } from '../../../src/globe/path/scenes/bones.js'
import { BELL_REST, BOOTH_REST, GIFTS_REST, SLEDGE_REST, SQUARE_REST } from '../../../src/globe/felt/things/rest.js'
import { HER, HIM, jointsOf } from '../../../src/globe/felt/heroes/students.js'

const { characters } = await felt()
const out = {}
for (const [id, { build, clips }] of Object.entries(FIGURES)) {
  // A new figure has no file yet, so another one with the same build is read.
  const { skeleton: { names, rest }, cup } = characters.find((c) => FIGURES[c.figure].build === build && c.animations === clips)
  const joints = Object.fromEntries(names.map((name, i) => [name, [12, 13, 14].map((k) => rest[i].elements[k])]))
  out[id] = { names, joints, cup: cup && { up: cup.up.toArray(), ahead: cup.ahead.toArray() } }
}
/** Their hands and feet are one bone each, but a mitten and a boot need a direction. */
function ends(places) {
  const { LHand, LForearm, LFoot } = places
  if (!LHand || !LFoot) return {}
  const way = LHand.clone().sub(LForearm).normalize()
  return { LFinger2: LHand.clone().addScaledVector(way, 0.1), LFinger01: LHand.clone().addScaledVector(way, 0.04).setZ(0.05), LToe0: LFoot.clone().setZ(0.12) }
}
// The figures that are not a part of the crowd have bones of their own.
for (const [id, places] of Object.entries({ him: jointsOf(HIM), her: jointsOf(HER), snowman: REST, tractor: TRACTOR, angel: ANGEL_REST, devil: DEVIL_REST, fish: FISH_REST, squirrel: SQUIRREL_REST, ginger: GINGER_REST, mouse: MOUSE_REST, porch: PORCH_REST, monk: MONK_REST, gifts: GIFTS_REST, booth: BOOTH_REST, bell: BELL_REST, sledges: SLEDGE_REST, square: SQUARE_REST, leaning: HOUSE_REST, pony: PONY_REST, coach: COACH_REST })) {
  out[id] = { names: Object.keys(places), joints: Object.fromEntries(Object.entries({ ...places, ...ends(places) }).map(([name, at]) => [name, at.toArray()])), cup: null }
}
console.log(JSON.stringify(out))
