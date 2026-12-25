import { lerp } from '../parts/span.js'

// The church stands along the axes of the scene: x goes from the doors to the altar, and z goes to the south. The outline and the heights
// of the walls and ridges are from the 3D building model. The rest was measured in photos with a fitted camera.
export const FOOT = 11.2
export const MIDDLE = 1760.35

/** The porch with its open hall, where two stairs meet in front of the main door. */
export const PORCH = { x0: 341.7, x1: 351.9, z0: 1755, z1: 1765.7, eave: 22, ridge: 24.7, wall: 0.65, back: 346.4, ceiling: 20.4 }
export const FLOOR = 14.7
/** The stairs between two stone blocks. `run` is how far they go out from the porch. */
export const STAIRS = { x0: 343.05, x1: 346.1, run: 4.4, steps: 16 }
export const BASE = 11.75

/** The two arms, which have a chapel in each storey. */
export const ARMS = { x0: 351.5, x1: 362.4, south: 1770.7, north: 1749.8, eave: 24.85, ridge: 27 }
/** The tower in the middle, with a bell-shaped gable on each side and a tent above them. */
export const TOWER = { x0: 351.9, x1: 362.6, z0: 1754.6, z1: 1766.1, base: 21.9, eave: 30.2, gable: 35.5, tent: 41.2 }
export const ALTAR = { x: 367.7, z0: 1751, z1: 1769.7, eave: 21.95, high: { x: 366.4, z0: 1754.5, z1: 1766.2, eave: 24.85, gable: 28.4, ridge: 27.2 } }
export const APSE = { at: [367.6, 1760.05], r: 3.35, top: 25.3 }

/** Half of the outline of a gable of the tower, as [distance from the middle, height] from the top. */
export const BELL = [[0, 35.5], [0.6, 35.42], [1.1, 35.15], [1.7, 34.5], [2.35, 33.45], [3.15, 32.3], [3.9, 31.45], [4.35, 30.85], [4.5, 30.2]]

const N = PORCH.z0 + 0.3
const S = PORCH.z1 - 0.3
/** The floor of the hall and both stairs. */
export const DECK_RING = [[STAIRS.x0, N - STAIRS.run], [STAIRS.x1, N - STAIRS.run], [STAIRS.x1, S + STAIRS.run], [STAIRS.x0, S + STAIRS.run]]
export function heightAt(x, z) {
  const out = Math.max(N - z, z - S)
  if (out <= 0) return FLOOR
  return lerp(FLOOR, BASE, Math.min(1, Math.ceil((out / STAIRS.run) * STAIRS.steps) / STAIRS.steps))
}
export const [NORTH_EDGE, SOUTH_EDGE] = [N, S]
