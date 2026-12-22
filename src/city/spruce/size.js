import { distanceToSegment } from '../../geo/polygon.js'

/** From this height a park spruce has no low boughs, and people can walk below its crown. */
const TALL = 8
/** Boughs of a tall spruce stay well above the eyes of the player, at 1.68 m. */
const HEADROOM = 2.3
const LOW = 0.12
const EYE = 1.68
const PLAYER = 0.35

/** Radius of the crown at a share of its height, where 1 is the widest place. Old spruces are narrower at the bottom. */
export const outline = (t) => Math.max(0, 1 - t) ** 0.82 * Math.min(1, 0.72 + t * 2.4)

/** The laser scan often joins the crowns of neighbours, so the width stays near that of a real spruce. */
export const crownRadius = ({ height, crown }) => Math.max(height * 0.22, Math.min(height * 0.4, crown)) / 2

/** Height of the lowest twigs above the foot of the trunk. A low spruce has boughs down to the snow, unless they would close a path. */
export function crownBase(tree, city) {
  const { x, z, height } = tree
  const radius = crownRadius(tree)
  const inPath = ({ line, area, bridge, tunnel }) => !area && !bridge && !tunnel && line.some((p, i) => i && distanceToSegment(x, z, line[i - 1], p) < radius + PLAYER)
  if (height < TALL && !city.roadLookup.at(x, z, radius + PLAYER).some(inPath)) return LOW
  // On a slope the ground comes closer to the boughs on one side.
  const { ground } = city.terrain
  let rise = 0
  for (let a = 0; a < 6.28; a += Math.PI / 6) for (const r of [0.4, 0.85]) rise = Math.max(rise, ground(x + Math.sin(a) * radius * r, z + Math.cos(a) * radius * r) - ground(x, z))
  return Math.min(height * 0.45, HEADROOM + rise)
}

/** `base` is the result of `crownBase`. A low spruce stops the player at its boughs, a tall one at its trunk. */
export function spruceCollider(tree) {
  const { height, base } = tree
  if (base > EYE) return height > 12 ? 0.4 : 0.25
  return Math.max(0.25, crownRadius(tree) * outline((EYE - base) / (height - base)) + 0.2 - PLAYER)
}
