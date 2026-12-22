// The form of the path files. Equal things stand together, because that packs better.
const KINDS = ['footway', 'pedestrian', 'path', 'cycleway', 'steps', 'living_street', 'residential', 'service', 'unclassified']

const places = (list, scale) => list.map(([x, z, doors]) => [x * scale, z * scale, doors])

/** Packs the platforms { id, crowd, slots, out } of bus stops. The first place of each is `out`. */
export const packStops = (stops) => stops.map(({ id, crowd, slots, out }) => [id, Math.round(crowd * 100), ...places([out, ...slots], 10).flat().map(Math.round)])

export const unpackStops = (stops = []) => stops.map(([id, crowd, ...numbers]) => {
  const [out, ...slots] = places(Array.from({ length: numbers.length / 3 }, (_, i) => numbers.slice(i * 3, i * 3 + 3)), 0.1)
  return { id, crowd: crowd / 100, slots, out }
})

/** Packs walkable pieces for one file. Points are differences in steps of 0.1 m, also from the end of the last piece. */
export function pack(pieces, { walk }) {
  const out = { kinds: '', crowd: [], counts: [], points: [], heights: {}, rooms: [], left: '', right: '' }
  let [x, z] = [0, 0]
  pieces.forEach(({ kind, crowd, line, y, left, right }, i) => {
    out.kinds += KINDS.indexOf(kind)
    out.crowd.push(Math.round(crowd * 100))
    out.counts.push(line.length)
    for (const p of line) {
      const [px, pz] = p.map((v) => Math.round(v * 10))
      out.points.push(px - x, pz - z)
      ;[x, z] = [px, pz]
    }
    // Most paths start on the ground. The others are on a bridge or on stairs.
    if (Math.abs(walk(...line[0], -1e3) - y) > 0.1) out.heights[i] = y
    out.rooms.push(left.length)
    out.left += left
    out.right += right
  })
  return out
}

/** The pieces of a file. The ground of the place must be known. */
export function unpack({ kinds, crowd, counts, points, heights, rooms, left, right }, { walk }) {
  let [x, z, at, room] = [0, 0, 0, 0]
  return counts.map((count, i) => {
    const line = Array.from({ length: count }, () => [(x += points[at++]) / 10, (z += points[at++]) / 10])
    const from = room
    room += rooms[i]
    return { kind: KINDS[kinds[i]], crowd: crowd[i] / 100, line, y: heights[i] ?? walk(...line[0], -1e3), left: left.slice(from, room), right: right.slice(from, room) }
  })
}
