import { rgb } from '../../geo/MeshBuilder.js'

/*
 * Measures of the town hall in metres. Heights count from the square before the steps.
 * The front was measured in a photo of 2012 that was made straight with the 36.3 m of the map (Commons, "Tartu Raekoda 2012 cropped").
 * Photos of September 2025 and December 2024 show the same parts. The heights of the eaves, the ridge and the gable are from the roof survey.
 */

/** The foot of the walls and steps goes this far below the square before the steps, because the ground is not level. */
export const FOOT = -0.4
/** Granite below, then red plaster, a ledge of grey stone, and white plaster with pink fields. */
export const [PLINTH, RED_TOP, LEDGE, FIELD_TOP, EAVE] = [0.91, 4.5, 4.95, 13, 14.4]
/** The white band between the two upper floors. */
export const BAND = [8.55, 9.2]
export const FLOORS = [
  { y0: PLINTH, y1: RED_TOP, y: 1.4, h: 2.45, w: 1.5 },
  { y0: LEDGE, y1: BAND[0], y: 5.8, h: 1.82, w: 1.25 },
  { y0: BAND[1], y1: FIELD_TOP, y: 10.2, h: 2.25, w: 1.25 },
]

const PILASTER = 0.95
const long = {
  length: 36.3,
  columns: [2.75, 6, 9.25, 13.5, 18.15, 22.8, 27.05, 30.3, 33.55].map((s, k) => ({ s, w: k > 2 && k < 6 ? 3.05 : 2.5, inMiddle: k > 2 && k < 6 })),
  /** The large pilasters with a capital, by their middles. */
  pilasters: [0.65, 11.25, 25.05, 35.65],
  /** Narrow pink fields between the three windows of the middle. */
  stripes: [15.82, 20.48],
  pipes: [10.42, 25.88],
}
// The survey photos of 2022 to 2024 show five windows on each short side. The two outer fields of the wall are wider.
const short = {
  length: 19.57,
  columns: [3.3, 6.55, 9.785, 13.02, 16.27].map((s) => ({ s, w: 2.3 })),
  pilasters: [0.65, 18.92],
  stripes: [],
  pipes: [],
}

/** The parts of a wall, fitted to its length on the map. */
export function planOf(wall) {
  const plan = wall.length > 25 ? long : short
  const k = wall.length / plan.length
  const fit = (list) => list.map((s) => s * k)
  return {
    columns: plan.columns.map((c) => ({ ...c, s: c.s * k })),
    pilasters: fit(plan.pilasters),
    stripes: fit(plan.stripes),
    pipes: fit(plan.pipes),
    half: PILASTER / 2,
  }
}

/** The steps on three sides of the landing. `half` and `reach` are for the landing, and each lower step is `tread` wider. */
export const STEPS = { count: 6, rise: 0.15, tread: 0.3, half: 2.35, reach: 1.35 }

/**
 * Things before the front, as distances from the middle of the front and from the wall. From two photos of 2012 and 2018,
 * so a place can be wrong by about 0.7 m. `r` is the radius that nobody can enter.
 */
export const FORECOURT = {
  poles: [-13.95, -10.35, -6.85, 6.85, 10.35, 13.95].map((side) => ({ side, out: 5, r: 0.1 })),
  lanterns: [-4.85, 4.85].map((side) => ({ side, out: 6, r: 0.25 })),
  candelabra: [-17.35, 17.35].map((side) => ({ side, out: 5.1, r: 0.38 })),
}

export const COLOURS = {
  pink: rgb('#dd9a8c'),
  groove: rgb('#c98577'),
  white: rgb('#f6f1e9'),
  red: rgb('#b8432a'),
  joint: rgb('#6c1d14'),
  stone: rgb('#7d766e'),
  granite: rgb('#8f867d'),
  frame: rgb('#7a2e25'),
  board: rgb('#878e94'),
  iron: rgb('#1c1e20'),
}
