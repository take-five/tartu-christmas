import { GREAT_BELL } from '../wake/districts.js'
import { skylineOf } from './skyline.js'

/** The dancers go around the great bell. From farther away than this, or from higher, the walls of the ruins hide them, in metres. */
const [NEAR, HIGH] = [13, 9]
/** The height at which the view meets the dancers, in metres above the snow. */
const CHEST = 1.1
/** The view goes to the hill, or at most this far beside it where the houses are lower. More than TALL of houses in the view hide the sky. In radians. */
const [BESIDE, STEP, TALL] = [Math.PI / 2, Math.PI / 24, 0.6]
/** To turn away from the hill counts as much as houses that are this share of the angle higher. */
const FARTHER = 0.12
/** The sky begins this far below the middle of the view, and the view does not go up more than this, in radians. */
const [ABOVE, STEEP] = [0.33, 0.75]
/** The nave has no roof. In this direction the lights stand over its walls, and the frame of the bell does not hide them. */
const NAVE = { yaw: 0.8, pitch: 1.1 }

/** The directions { yaw, pitch } that the view shows one after the other in the finale: the dancers for a player beside the great bell, and then the lights in the sky. The list is empty where houses hide the sky. */
export function finaleViews(city, player) {
  const [dx, dz] = [GREAT_BELL[0] - player.x, GREAT_BELL[1] - player.z]
  const hill = Math.atan2(-dx, -dz)
  const away = Math.hypot(dx, dz)
  const floor = city.terrain.ground(...GREAT_BELL)
  if (away < NEAR && player.y - floor < HIGH) return [{ yaw: hill, pitch: Math.atan2(floor + CHEST - player.y, away) }, NAVE]
  const views = []
  for (let off = -BESIDE; off <= BESIDE + 1e-6; off += STEP) {
    const height = skylineOf(city, player, hill + off)
    views.push({ yaw: hill + off, height, cost: height + FARTHER * Math.abs(off) })
  }
  const best = views.filter(({ height }) => height < TALL).sort((a, b) => a.cost - b.cost)[0]
  return best ? [{ yaw: best.yaw, pitch: Math.min(STEEP, best.height + ABOVE) }] : []
}
