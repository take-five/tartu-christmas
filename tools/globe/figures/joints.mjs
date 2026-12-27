// Usage: node tools/globe/figures/joints.mjs > <joints.json>
// The places of the bones of each figure and the directions of a hand that drinks, for the scripts in Blender.
import { felt } from '../../../test/globe/felt/folk.js'
import { FIGURES } from '../../../src/globe/felt/figures/builds.js'

const { characters } = await felt()
const out = {}
for (const id of Object.keys(FIGURES)) {
  const { skeleton: { names, rest }, cup } = characters.find((c) => c.id === id)
  const joints = Object.fromEntries(names.map((name, i) => [name, [12, 13, 14].map((k) => rest[i].elements[k])]))
  out[id] = { names, joints, cup: cup && { up: cup.up.toArray(), ahead: cup.ahead.toArray() } }
}
console.log(JSON.stringify(out))
