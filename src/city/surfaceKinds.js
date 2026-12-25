import { inOldTown } from './oldTown.js'
import { hasVehicles } from './roads.js'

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

export function surfaceOf({ name, kind, surface, line }) {
  const known = besideUniversity({ name, line }) ? ASPHALT : BY_NAME[name] ?? TAGS.get(surface)
  if (known) return known
  if (kind === 'path') return SOFT
  return !hasVehicles({ kind }) && inOldTown(...line[line.length >> 1]) ? SLAB : ASPHALT
}
