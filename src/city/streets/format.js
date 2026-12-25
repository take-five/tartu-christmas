import { colour, listOf, number, oneOf, place, shape, sources, text, yes } from '../facts.js'
import { closestOnSegment, distanceToSegment, inside } from '../../geo/polygon.js'
import { PAVING_NAMES } from './kinds.js'
import { SIGN_NAMES, THINGS, reachOf } from './things.js'

// The format of data/streets/<name>.json. tools/streets/README.md explains it for a person who describes a street.
// Places are [x, z] on the map in metres, and `from` and `to` are metres to the right of a line. A field with `!` is required.
const SIDE = number(-40, 40)
const ALONG = number(0, 100)
const STREET = {
  name: text, 'name!': true,
  sources: { any: text },
  lines: { any: listOf(place) },
  // A strip beside a line, or four corners.
  paving: listOf({ kind: oneOf(PAVING_NAMES), 'kind!': true, line: text, from: SIDE, to: SIDE, corners: listOf(place) }),
  // `bare` is the share of the ground without snow.
  swept: listOf({ line: text, 'line!': true, from: SIDE, 'from!': true, to: SIDE, 'to!': true, bare: number(0, 1), 'bare!': true }),
  // Inside these outlines the page adds no lamp of its own.
  lampsKnown: listOf({ ring: listOf(place), 'ring!': true }),
  hedges: listOf({ line: listOf(place), 'line!': true, height: number(0.3, 3), 'height!': true, colour }),
  // "wood" gives single boards with gaps, "boards" and "planks" a closed fence of upright or flat boards, "mesh" wire on posts,
  // and "panel" a closed wall of sheets. Without a material, a fence has iron bars. A `gate` is one panel between two higher posts.
  fences: listOf({ line: listOf(place), 'line!': true, height: number(0.5, 3.5), 'height!': true, material: oneOf(['wood', 'bars', 'panel', 'boards', 'planks', 'mesh', 'rods']), colour, gate: yes }),
  // A plastered wall with barred arches and a gate of boards. `x` is in metres from the first place, and `y` above the lowest ground beside it.
  // With `arch`, the gate has a round top above `h`, and the wall goes on above it.
  // The line is its face, on the right of the way from the first place to the second one.
  walls: listOf({
    line: listOf(place), 'line!': true, height: number(1, 5), 'height!': true, colour, 'colour!': true,
    arches: listOf({ x: ALONG, 'x!': true, y: number(0, 4), 'y!': true, w: number(0.4, 4), 'w!': true, h: number(0.1, 3), 'h!': true }),
    piers: listOf({ x: ALONG, 'x!': true, w: number(0.2, 4), 'w!': true, h: number(1, 5), 'h!': true }),
    gate: { x: ALONG, 'x!': true, w: number(0.8, 6), 'w!': true, h: number(1, 4), 'h!': true, arch: yes, colour },
  }),
  // Walls and fences of the map that photos no longer show. `at` is a place on them.
  gone: listOf({ at: place, 'at!': true }),
  // Trees that the map has as spruces, and that have leaves on photos.
  leafy: listOf({ at: place, 'at!': true }),
  // Outlines where the trees and benches of the map are gone, because photos no longer show them.
  cleared: listOf({ ring: listOf(place), 'ring!': true }),
  // More trees than the map has. The page moves a trunk off a path, as it does for the trees of the map.
  trees: listOf({ at: place, 'at!': true, height: number(2, 35), 'height!': true, crown: number(1, 14), 'crown!': true, conifer: yes }),
  // Lamps on posts. A `mast` or a `lantern` stands at a road and has its arm to `facing`. Without a kind it is a lamp of a park.
  lamps: listOf({ at: place, 'at!': true, kind: oneOf(['park', 'mast', 'lantern']), facing: number(0, 360) }),
  // `size` is the height of a plant or a stone. `facing` is a compass direction in degrees, with 90 for east. A lamp on a cable hangs between `at` and `to`.
  things: listOf({ kind: oneOf(Object.keys(THINGS)), 'kind!': true, at: place, 'at!': true, facing: number(0, 360), count: number(1, 20), to: place, y: number(2, 12), size: number(0.3, 10), base: number(0, 2), colour, colours: listOf(colour), text, sign: listOf(oneOf(SIGN_NAMES)) }),
}

const nearWall = (city, [x, z]) => city.buildingLookup.at(x, z, 1.5).some(({ ring }) => ring.some((p, i) => distanceToSegment(x, z, p, ring[(i + 1) % ring.length]) < 1.5))

/** The angle from 0 to 90 degrees between the direction a stand faces and the nearest wall within 2.5 m, or null without a wall. */
function turnFromWall(city, { at: [x, z], facing = 0 }) {
  let near = { d: 2.5 }
  for (const { ring } of city.buildingLookup.at(x, z, 2.5)) ring.forEach((p, i) => {
    const [cx, cz] = closestOnSegment(x, z, p, ring[(i + 1) % ring.length])
    const d = Math.hypot(x - cx, z - cz)
    if (d < near.d) near = { d, away: (Math.atan2(x - cx, cz - z) * 180) / Math.PI }
  })
  if (near.away === undefined) return null
  const turn = (((facing - near.away) % 180) + 180) % 180
  return Math.min(turn, 180 - turn)
}

/** Lists what is wrong with the description of a street in the city. */
export function problemsOf(street, city) {
  const problems = []
  shape(street, STREET, '', problems)
  if (problems.length) return problems
  sources(street, new Set(Object.keys(street.sources ?? {})), 'the street', problems)
  const { lines = {}, paving = [], swept = [], lampsKnown = [], hedges = [], fences = [], walls = [], gone = [], leafy = [], cleared = [], trees = [], lamps = [], things = [] } = street
  const long = (line, path, least = 2) => line.length < least && problems.push(`${path} needs at least ${least} places`)
  for (const [name, line] of Object.entries(lines)) long(line, `lines.${name}`)
  for (const [name, list] of Object.entries({ lampsKnown, cleared })) list.forEach(({ ring }, i) => long(ring, `${name}[${i}].ring`, 3))
  for (const [name, list] of Object.entries({ hedges, fences })) list.forEach(({ line }, i) => long(line, `${name}[${i}].line`))
  walls.forEach(({ line, height, arches = [], piers = [], gate }, i) => {
    const path = `walls[${i}]`
    if (line.length !== 2) return problems.push(`${path}.line has ${line.length} places, and it must have 2`)
    const length = Math.hypot(line[1][0] - line[0][0], line[1][1] - line[0][1])
    const parts = [...arches.map((a, k) => ({ ...a, name: `arches[${k}]` })), ...(gate ? [{ ...gate, name: 'gate' }] : [])].sort((a, b) => a.x - b.x)
    for (const { name, x, w } of [...parts, ...piers.map((p, k) => ({ ...p, name: `piers[${k}]` }))]) if (x - w / 2 < -0.01 || x + w / 2 > length + 0.01) problems.push(`${path}.${name} ends beyond the wall, which is ${length.toFixed(1)} m long`)
    parts.slice(1).forEach((b, k) => b.x - parts[k].x < (b.w + parts[k].w) / 2 + 0.2 && problems.push(`${path}: ${parts[k].name} and ${b.name} are less than 0.2 m apart`))
    if (gate?.arch && gate.h + gate.w / 2 > height - 0.1) problems.push(`${path}.gate reaches the top of the wall`)
    arches.forEach(({ y, h, w }, k) => y + h + w / 2 > height - 0.1 && problems.push(`${path}.arches[${k}] reaches the top of the wall`))
  })
  gone.forEach(({ at }, i) => city.barriersAt(at).length || problems.push(`gone[${i}] at ${at} is more than 1.5 m from every wall and fence of the map`))
  const strip = ({ line, from, to }, path) => {
    if (!lines[line]) problems.push(`${path} is beside the line "${line}", which is not in lines`)
    if (!(from < to)) problems.push(`${path} goes from ${from} to ${to} m, and the first number must be the smaller one`)
  }
  paving.forEach((p, i) => {
    const path = `paving[${i}]`
    if (!p.corners) return strip(p, path)
    if (p.corners.length !== 4) problems.push(`${path}.corners has ${p.corners.length} places, and it must have 4`)
    if (p.line !== undefined) problems.push(`${path} has corners and a line, and it can have only one of them`)
  })
  swept.forEach((s, i) => strip(s, `swept[${i}]`))
  const inHouse = ([x, z]) => city.buildingLookup.at(x, z).some((b) => inside(b.ring, x, z))
  hedges.forEach(({ line }, i) => line.forEach((p) => inHouse(p) && problems.push(`hedges[${i}] has the place ${p}, which is inside a house`)))
  leafy.forEach(({ at }, i) => city.spruceAt(at) || problems.push(`leafy[${i}] at ${at} is more than 1.5 m from every spruce of the map`))
  cleared.forEach(({ ring }, i) => city.plantedIn(ring).length || problems.push(`cleared[${i}] has no tree and no bench of the map in it`))
  for (const [name, list] of Object.entries({ trees, lamps })) list.forEach(({ at }, i) => inHouse(at) && problems.push(`${name}[${i}] at ${at} is inside a house`))
  things.forEach((thing, i) => {
    const path = `things[${i}] (${thing.kind})`
    if (thing.kind === 'cableLamp') {
      if (!thing.to) problems.push(`${path} needs the place of its other end in "to"`)
      else for (const end of [thing.at, thing.to]) if (!nearWall(city, end)) problems.push(`${path} ends at ${end}, away from every wall`)
      return
    }
    if (inHouse(thing.at)) problems.push(`${path} at ${thing.at} is inside a house`)
    if (thing.kind === 'roadSign' && !thing.sign?.length) problems.push(`${path} needs the names of its plates in "sign"`)
    if (['groundText', 'letterRack'].includes(thing.kind) && !thing.text) problems.push(`${path} needs its letters in "text"`)
    const turn = thing.kind === 'bicycleStand' ? turnFromWall(city, thing) : null
    if (turn > 25) problems.push(`${path} at ${thing.at} faces ${Math.round(turn)} degrees away from the wall beside it, and its row would stand across the way`)
    things.slice(0, i).forEach((other, k) => {
      const room = reachOf(thing) + reachOf(other)
      if (room > 0 && reachOf(thing) && reachOf(other) && Math.hypot(thing.at[0] - other.at[0], thing.at[1] - other.at[1]) < room) problems.push(`${path} and things[${k}] (${other.kind}) stand in each other`)
    })
  })
  return problems
}
