import { boxOf } from '../geo/Lookup.js'
import { edge } from '../geo/polygon.js'
import { place } from '../square/layout.js'
import { OLD_TOWN, inOldTown } from './oldTown.js'
import { hasVehicles, roadWidth } from './roads.js'
import { withStreetEnds } from './streetEnds.js'

/**
 * The kinds of ground are the corners of a square, because the map is blurred and
 * filtered. A border between two neighbours has no third kind in it. The middle is
 * the kerb, so asphalt beside slabs gets one without extra work.
 */
export const SOFT = [0, 0]
export const ASPHALT = [255, 0]
export const SLAB = [0, 255]
export const STONE = [255, 255]
export const KERB = [128, 128]

const TAGS = new Map([
  [SOFT, ['dirt', 'ground', 'grass', 'fine_gravel', 'gravel', 'compacted', 'unpaved', 'grass_paver', 'pebblestone']],
  [STONE, ['sett', 'unhewn_cobblestone', 'cobblestone', 'stone', 'rock']],
  [SLAB, ['paving_stones', 'concrete', 'concrete:plates', 'wood', 'metal']],
  [ASPHALT, ['asphalt', 'paved']],
].flatMap(([kind, tags]) => tags.map((tag) => [tag, kind])))

// Photos show flat rectangular pavers here. The map has "sett".
const BY_NAME = { Rüütli: SLAB }

/** Photos of 2022 and the orthophoto show asphalt beside the university. The map has "paving_stones" from there to Küütri. */
const besideUniversity = ({ name, line }) => name === 'Ülikooli' && line.every(([, z]) => z < -76 && z > -170)

/** The market keeps its cobblestones up to the facades. */
const SQUARE = [[-45, -26], [124, -26], [124, 26], [-45, 26]].map(([u, v]) => place(u, v))

export function surfaceOf({ name, kind, surface, line }) {
  const known = besideUniversity({ name, line }) ? ASPHALT : BY_NAME[name] ?? TAGS.get(surface)
  if (known) return known
  if (kind === 'path') return SOFT
  return !hasVehicles({ kind }) && inOldTown(...line[line.length >> 1]) ? SLAB : ASPHALT
}

const hasKerb = (road) => hasVehicles(road) && road.kind !== 'service' && surfaceOf(road) !== SOFT

/** The promenades are paved from the wall to their inner side. The map has only a path along the middle. */
const promenades = ({ quays }) => quays.flatMap(({ line }) => line.slice(1).map((b, i) => {
  const a = line[i]
  const { normal } = edge([a, b], 0)
  const width = Math.min(a[3], b[3])
  return { kind: SLAB, line: [a, b].map(([x, z]) => [x + (normal[0] * width) / 2, z + (normal[1] * width) / 2]), width }
}))

/** The ground around a tile from the bottom to the top layer: areas with a `ring`, or lines with a `width` and `flat` ends. */
export function surfaceLayers(city, box) {
  const seen = ({ ring }) => {
    const b = boxOf(ring)
    return b[0] <= box[1] && b[1] >= box[0] && b[2] <= box[3] && b[3] >= box[2]
  }
  const roads = city.roadLookup.near(box).filter((r) => !r.steps && !r.bridge && (r.area || roadWidth(r)))
  const layer = (r) => ({ kind: surfaceOf(r), ...(r.area ? { ring: r.line, holes: r.holes } : { line: r.line, width: roadWidth(r), kerb: hasKerb(r) }) })
  const rank = ({ kind }) => [SOFT, SLAB].indexOf(kind) + 1 || 3
  const layers = withStreetEnds(roads.toSorted((a, b) => !!b.area - !!a.area || roadWidth(a) - roadWidth(b)).map(layer).toSorted((a, b) => rank(a) - rank(b)))
  return [
    { kind: SLAB, ring: OLD_TOWN },
    ...[...city.parks, ...city.grass].filter(seen).map(({ ring, holes }) => ({ kind: SOFT, ring, holes })),
    ...layers.filter((l) => l.kind === SOFT),
    // Kerbs of all streets are below all streets, so that a crossing stays open.
    ...layers.filter((l) => l.kerb).map(({ line, width, flat }) => ({ kind: KERB, line, width: width + 0.5, flat })),
    // Grass beside cobblestone would give a kerb. A path in a park has a flat edging of slabs.
    ...layers.filter((l) => l.kind === STONE && l.line && !l.kerb).map(({ line, width, flat }) => ({ kind: SLAB, line, width: width + 0.5, flat })),
    ...layers.filter((l) => l.kind === SLAB),
    ...promenades(city).filter((l) => seen({ ring: l.line })),
    { kind: STONE, ring: SQUARE },
    ...layers.filter((l) => l.kind === ASPHALT || l.kind === STONE),
  ]
}
