import { readFileSync } from 'node:fs'

// In step with tools/centre/area.py.
const [LAT0, LON0] = [58.3801, 26.7225]
const M_PER_LAT = 111412
const M_PER_LON = 111320 * Math.cos((LAT0 * Math.PI) / 180)
const local = ({ lat, lon }) => [(lon - LON0) * M_PER_LON, -(lat - LAT0) * M_PER_LAT]

/** Ways and nodes of a map file from Overpass: { ways: id to { tags, nodes, points }, nodes: id to { id, tags, x, z } }. */
export function readMap(path) {
  const { elements } = JSON.parse(readFileSync(path))
  const [ways, nodes, areas] = [new Map(), new Map(), []]
  for (const e of elements) {
    if (e.type === 'node') {
      const [x, z] = local(e)
      nodes.set(e.id, { id: e.id, tags: e.tags ?? {}, x, z })
    } else if (e.type === 'way' && e.geometry) ways.set(e.id, { id: e.id, tags: e.tags ?? {}, nodes: e.nodes, points: e.geometry.map(local) })
    else if (e.type === 'relation' && e.tags?.amenity === 'parking') {
      for (const m of e.members ?? []) if (m.role === 'outer' && m.geometry) areas.push({ tags: e.tags, points: m.geometry.filter(Boolean).map(local) })
    }
  }
  return { ways, nodes, areas }
}
