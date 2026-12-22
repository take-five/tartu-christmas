// Turns a raw Overpass response into the compact scene data the app loads.
// Usage: node tools/extract-osm.mjs <overpass.json> <out.json>
// Output units are metres. +x is east, +z is south, origin is on the square.
import { readFileSync, writeFileSync } from 'node:fs'

const [, , input, output] = process.argv
const LAT0 = 58.3801
const LON0 = 26.7225
const M_PER_LAT = 111412
const M_PER_LON = 111320 * Math.cos((LAT0 * Math.PI) / 180)

const round = (n) => Math.round(n * 100) / 100
const toLocal = ({ lat, lon }) => [round((lon - LON0) * M_PER_LON), round(-(lat - LAT0) * M_PER_LAT)]
const same = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.05

const area = (ring) => ring.reduce((sum, [x, z], i) => {
  const [nx, nz] = ring[(i + 1) % ring.length]
  return sum + x * nz - nx * z
}, 0) / 2

function toRing(geometry) {
  const ring = geometry.map(toLocal)
  if (same(ring[0], ring.at(-1))) ring.pop()
  return area(ring) < 0 ? ring.reverse() : ring
}

function outerRing(relation) {
  const parts = relation.members.filter((m) => m.role === 'outer' && m.geometry).map((m) => [...m.geometry])
  if (!parts.length) return null
  const ring = parts.shift()
  while (parts.length) {
    const end = toLocal(ring.at(-1))
    const i = parts.findIndex((p) => same(toLocal(p[0]), end) || same(toLocal(p.at(-1)), end))
    if (i < 0) break
    const [next] = parts.splice(i, 1)
    if (!same(toLocal(next[0]), end)) next.reverse()
    ring.push(...next.slice(1))
  }
  return ring
}

const { elements } = JSON.parse(readFileSync(input, 'utf8'))
const num = (v) => (v === undefined ? undefined : Number.parseFloat(v))
const buildings = []
const roads = []
const trees = []

for (const e of elements) {
  const t = e.tags ?? {}
  if (t.building && t.building !== 'roof') {
    const geometry = e.type === 'relation' ? outerRing(e) : e.geometry
    if (!geometry || geometry.length < 4) continue
    buildings.push({
      id: e.id,
      street: t['addr:street'],
      number: t['addr:housenumber'],
      levels: num(t['building:levels']),
      height: num(t.height),
      roof: t['roof:shape'],
      roofLevels: num(t['roof:levels']),
      colour: t['building:colour'],
      ring: toRing(geometry),
    })
  } else if (t.highway && e.type === 'way') {
    roads.push({ kind: t.highway, name: t.name, bridge: t.bridge ? true : undefined, lanes: num(t.lanes), area: t.area === 'yes' ? true : undefined, line: e.geometry.map(toLocal) })
  } else if (t.natural === 'tree') {
    trees.push(toLocal(e))
  }
}

writeFileSync(output, JSON.stringify({ source: '© OpenStreetMap contributors, ODbL 1.0', buildings, roads, trees }))
console.log({ buildings: buildings.length, roads: roads.length, trees: trees.length })
