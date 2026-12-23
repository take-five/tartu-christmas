import { rgb, wallFrame } from '../../geo/MeshBuilder.js'

export const YELLOW = rgb('#b9945f')
export const BRICK = rgb('#8c6a52')
export const PALE = rgb('#b3aa9a')
export const BASE = rgb('#6b5148')
export const BLACK = rgb('#24262a')
export const FRAME = rgb('#2b2e31')
export const LIGHT_FRAME = rgb('#c9c6bd')
export const TIN = rgb('#4a4f55')
export const RED = rgb('#8f3a30')
export const WOOD = rgb('#7d6248')
export const LAMP = '#ffd29a'
export const BULB = [2.2, 1.7, 1]

/** Foot of all walls. The ground is between 19 and 20. */
export const FOOT = 18.2
/** Top of the black band with doors, shop windows and signs around the yard. */
export const SHOPS = 23.3

const [ORIGIN, U, V] = [[-431.8, 1040], [0.6175, 0.7866], [0.7866, -0.6175]]
/** u goes from the corner of Riia along Kastani street, and v along Riia street into the block. y is a scene height. */
export const F = wallFrame(ORIGIN, U, V)
export const spot = ([u, v]) => {
  const [x, , z] = F.at(u, 0, v)
  return [x, z]
}

const back = (d) => d.map((c) => -c)
/** Walls by the direction in which they look. `u0` looks to Riia, `u1` away from it, `v0` to Kastani and `v1` away from it. */
export const wall = {
  u0: (value) => ({ r: V, n: back(U), at: (s, y, d = 0) => F.at(value - d, y, s) }),
  u1: (value) => ({ r: V, n: U, at: (s, y, d = 0) => F.at(value + d, y, s) }),
  v0: (value) => ({ r: U, n: back(V), at: (s, y, d = 0) => F.at(s, y, value - d) }),
  v1: (value) => ({ r: U, n: V, at: (s, y, d = 0) => F.at(s, y, value + d) }),
}

/** The way from Kastani street into the yard goes below the house. */
export const GATE = { u: [50.8, 55], v: [-1.8, 18.1], top: 23.4 }

/** Every part of the house: [u0, u1, v0, v1, height of the roof]. All sizes are from the 3D building model. */
export const PARTS = {
  riia: [0, 19.4, 0, 54.6, 38.1],
  attic: [7.4, 12, 6.3, 54.6, 40.7],
  stairs: [19.4, 23.3, 36.5, 45.7, 41.2],
  lift: [19.4, 25.9, 12.8, 18, 41.4],
  corner: [19.4, 23.3, 45.7, 49.5, 36.1],
  studio: [19.4, 38.7, 5.7, 18, 37.4],
  street: [19.4, 55, -1.8, 5.7, 33.9],
  middle: [38.7, 55, 5.7, 18.1, 36.5],
  mural: [43.6, 49.5, 18.1, 22.3, 36.4],
  garden: [23.3, 57.3, 40, 49.5, 32],
  pavilion: [48.3, 57.3, 43, 49.5, 34.6],
  hatch: [57.3, 61.7, 40, 43.8, 36.2],
  shed: [19.4, 51.5, 49.5, 54.6, 23.8],
  shed2: [51.5, 57.7, 49.5, 54.7, 32.3],
  east: [57.3, 91.5, 40.1, 54.8, 33.3],
  link: [91.5, 94.6, 40.1, 54.9, 29.4],
  end: [94.6, 106, 35, 55, 33.6],
}
/** Wings with a ridge: the same numbers, with the height of the eaves and of the ridge. */
export const GABLES = {
  kastani: { box: [55, 96, -1.8, 11.1], eaves: 32.4, ridge: 36.6, along: 'u' },
  south: { box: [94.6, 106, -10.5, 35], eaves: 31, ridge: 33.2, along: 'v' },
}
