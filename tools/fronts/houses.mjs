// What the map knows about the ordinary houses, for the commands in this folder and for the test of the descriptions.
import { readFileSync, readdirSync } from 'node:fs'
import { City } from '../../src/city/City.js'
import { sharedWith, streetInFront } from '../../src/city/street.js'
import { soilAt } from '../../src/city/fronts/describedWall.js'
import { wallOf } from '../../src/city/facade.js'
import { measuredRoof, wallTop, withCorners } from '../../src/geo/measuredRoof.js'
import { edge, simplify } from '../../src/geo/polygon.js'
import { baseOf } from '../../src/tiles/buildTile.js'
import { spansOf } from '../../src/city/building.js'
import { joinTown } from '../../src/town/wholeCity.js'

const root = new URL('../../', import.meta.url)
const read = (path) => readFileSync(new URL(path, root))

/** The descriptions in data/fronts: [{ file, front }]. */
export const readFronts = () => readdirSync(new URL('data/fronts', root)).filter((f) => f.endsWith('.json')).sort()
  .map((file) => ({ file, front: JSON.parse(read(`data/fronts/${file}`)) }))

export function loadCity(fronts) {
  const heights = read('public/heights.bin')
  const centre = new City({ ...JSON.parse(read('public/city.json')), fronts }, heights.buffer.slice(heights.byteOffset, heights.byteOffset + heights.byteLength))
  return joinTown(centre, JSON.parse(read('public/town/index.json')))
}

const texts = new Map()
/** A house outside the detailed centre. It adds the part of the town around the house to the city. */
function townHouse({ town }, id) {
  if (!texts.size) for (const key of town.exists) texts.set(key, read(`public/town/${key.replace(',', '_')}.json`).toString())
  for (const [key, text] of texts) {
    if (!text.includes(`[${id},`)) continue
    const chunk = town.chunks.get(key) ?? town.add(...key.split(',').map(Number), JSON.parse(text))
    const house = chunk.houses.find((h) => h.id === id && !h.landmark)
    if (house) return { ...house, roof: house.roof?.() }
  }
}

/** The walls of a house as the generator sees them, in the form that `problemsOf` takes. */
export function measureHouse(city, id, front) {
  const building = city.buildings.find((b) => b.id === id) ?? townHouse(city, id)
  if (!building) return undefined
  const { ground } = city.terrain
  const base = baseOf(building, ground)
  const above = (x, z) => ground(x, z) - base
  const ring = simplify(building.ring)
  const { buildings, roads } = city.around(building.ring)
  const others = buildings.filter((b) => b.id !== id)
  const roof = building.roof && measuredRoof(withCorners(building.roof, front?.roof?.corners))
  const walls = ring.map((_, i) => {
    const wall = wallOf(ring, i)
    const tops = roof ? wallTop(roof, wall) : []
    const [soil, highest] = soilAt(wall, above)
    const { a, b, normal, length } = edge(ring, i)
    // The start of a wall is its right end for a viewer in front of it.
    const ringPoint = building.ring.findIndex(([x, z]) => Math.hypot(b[0] - x, b[1] - z) < 0.01)
    return { ringPoint, length, left: b, right: a, normal, soil, highest, tops, shared: Boolean(sharedWith(ring, i, others)), street: Boolean(streetInFront(edge(ring, i), { roads, buildings: others })), eaves: tops.length ? spansOf(wall, tops).map((s) => s.eave) : [front?.roof?.eave ?? 60] }
  })
  // The map of the town has no addresses.
  return { id, address: building.street ? `${building.street} ${building.number}` : front?.address ?? '', base, measured: Boolean(roof), levels: building.levels, walls }
}
