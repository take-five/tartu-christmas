// node tools/shopWindows/shops.mjs <town.json>
// Writes src/data/shops.json: the place and the kind of the shops and cafés of Tartu in OpenStreetMap. The file has no names.
import { readFileSync, writeFileSync } from 'node:fs'
import { kindOf } from './kindOf.mjs'

// The local metres of the project.
const [LON, LAT] = [26.7225, 58.3801]
const local = ({ lat, lon }) => [(lon - LON) * 111320 * Math.cos((LAT * Math.PI) / 180), -(lat - LAT) * 111412]

const { elements } = JSON.parse(readFileSync(process.argv[2], 'utf8'))
const nodes = new Map(elements.filter((e) => e.type === 'node').map((e) => [e.id, e]))
const middle = (e) => {
  if (e.lat !== undefined) return e
  if (e.center) return e.center
  const points = e.geometry ?? e.nodes?.map((id) => nodes.get(id)).filter(Boolean) ?? []
  if (!points.length) return null
  return { lat: points.reduce((sum, p) => sum + p.lat, 0) / points.length, lon: points.reduce((sum, p) => sum + p.lon, 0) / points.length }
}
const shops = elements.flatMap((e) => {
  const kind = kindOf(e.tags ?? {})
  const place = kind && middle(e)
  if (!place) return []
  return [[...local(place).map((v) => Number(v.toFixed(1))), kind]]
})
writeFileSync(new URL('../../src/data/shops.json', import.meta.url), `[\n${shops.map((s) => JSON.stringify(s)).join(',\n')}\n]\n`)
console.log(`${shops.length} places`)
