import * as THREE from 'three'
import { rgb } from '../../geo/MeshBuilder.js'
import { BUS } from '../size.js'
import { LEVEL, OPENINGS, SIDE, display } from './body.js'
import { KIND } from './Shape.js'

const WALL = rgb('#a9adb0')
const CEILING = rgb('#c9c9c4')
const FLOOR = rgb('#5d6167')
const STEP = rgb('#d0a21c')
const SHELL = rgb('#5f656c')
const FABRIC = rgb('#7a1420')
const HEAD = rgb('#5a6068')
const YELLOW = rgb('#e0ac18')
const DASH = rgb('#24262a')
const COAT = rgb('#7d1a1e')
const SKIN = rgb('#b98a6c')
const HAIR = rgb('#2c2119')

const [WIDE, FLOOR_Y, TOP] = [1.2, BUS.floor, 2.44]
/** Rows of seats: { z, raise, xs }. They are 27, as in the buses of Tartu. The seats of the player in ../seats.js are some of them. */
export const ROWS = [
  { z: -1.85, raise: 0, xs: [0.5, 0.96] }, { z: -1.1, raise: 0, xs: [0.5, 0.96] },
  { z: 1.75, raise: 0, xs: [0.5, 0.96] }, { z: 2.65, raise: 0.3, xs: [0.5, 0.96] }, { z: 3.4, raise: 0.3, xs: [0.5, 0.96] },
  { z: -1.85, raise: 0, xs: [-0.96, -0.5] }, { z: -1.1, raise: 0, xs: [-0.96, -0.5] },
  { z: 1.75, raise: 0, xs: [-0.96, -0.5] }, { z: 2.65, raise: 0.3, xs: [-0.96, -0.5] }, { z: 3.4, raise: 0.3, xs: [-0.96, -0.5] }, { z: 4.35, raise: 0, xs: [-0.96, -0.5] },
  { z: 5.64, raise: 0.38, xs: [-0.96, -0.48, 0, 0.48, 0.96] },
]

/**
 * The panels with the next stop, in the axes of the bus. The one above the windscreen is for the front seat, which has the others behind it.
 * Rails, poles and passengers stay out of the way between a seat of the player and its panel.
 */
export const NEWS = [
  { x: [0.14, 0.7], y: [2.285, 2.425], z: SIDE[0] - 0.057 },
  { x: [-0.56, 0.56], y: [2.145, 2.425], z: -3.617 },
  { x: [-0.56, 0.56], y: [2.145, 2.425], z: 1.153 },
]
/** People who stand hold the straps below these rails: { x, z: [from, to], straps }. They are 1.9 m above the floor. */
export const RAIL = BUS.floor + 1.9
/** The rails have gaps where they would cross the line from the eyes of the player to a panel. */
export const RAILS = [
  { x: -0.55, z: [-3.1, 0.95], straps: [-2.4, -1.8, -0.2, 0.4] },
  { x: -0.55, z: [1.95, 5], straps: [2.3, 2.9, 4.3] },
  { x: 0.55, z: [1.95, 5], straps: [3.9, 4.6] },
]
/** Places of the poles from the back of a seat to the ceiling, for the same reason only at these rows. */
export const SEAT_POLES = [{ x: -0.27, z: -1.1, raise: 0 }, { x: -0.27, z: 3.4, raise: 0.3 }, { x: 0.27, z: 3.4, raise: 0.3 }]

/** Pillars between the windows, for the right and for the left side: [from, to]. */
export const PILLARS = {
  1: [[-4.1, -4.02], [-2.62, -2.54], [-1.42, -1.34], [-0.35, -0.27], [0.97, 1.05], [2.42, 2.5], [3.85, 3.93], [5.17, 6.1]],
  '-1': [[-4.05, -3.95], [-2.62, -2.54], [-1.15, -1.07], [0.35, 0.43], [1.85, 1.93], [3.35, 3.43], [4.85, 6.1]],
}

/** Everything that is seen through the windows and by a player on board. The lamps of the bus light it. */
export function addCabin(solid, glass) {
  solid.as({ kind: KIND.inside }, () => {
    addShell(solid)
    for (const row of ROWS) for (const x of row.xs) addSeat(solid, x, row.z, FLOOR_Y + row.raise)
    addPoles(solid)
    addCab(solid, glass)
  })
  for (const x of [-0.74, 0.74]) solid.as({ kind: KIND.lamp }, () => solid.poly([[x - 0.07, TOP - 0.012, -4.6], [x + 0.07, TOP - 0.012, -4.6], [x + 0.07, TOP - 0.012, 5.7], [x - 0.07, TOP - 0.012, 5.7]], [0, -1, 0], [1, 0.97, 0.9]))
  for (const { z } of NEWS.slice(1)) solid.as({ kind: KIND.inside }, () => solid.block([-0.6, 0.6], [2.12, TOP], [z - 0.083, z - 0.003], DASH))
}

/** The displays with the next stop, which the simple and the detailed cabin have. */
export function addNews(solid) {
  for (const { x, y, z } of NEWS) display(solid, x, y, z, [0, 0, 1], 1, KIND.news)
}

/** The far bus has only a lit room behind its glass. */
export function addFarCabin(solid) {
  solid.as({ kind: KIND.inside }, () => {
    addShell(solid)
    for (const { z, raise, xs } of ROWS) solid.block([Math.min(...xs) - 0.2, Math.max(...xs) + 0.2], [FLOOR_Y + raise + 0.4, FLOOR_Y + raise + 1.1], [z + 0.16, z + 0.24], FABRIC, '-y')
  })
  for (const x of [-0.74, 0.74]) solid.as({ kind: KIND.lamp }, () => solid.poly([[x - 0.07, TOP - 0.012, -4.6], [x + 0.07, TOP - 0.012, -4.6], [x + 0.07, TOP - 0.012, 5.7], [x - 0.07, TOP - 0.012, 5.7]], [0, -1, 0], [1, 0.97, 0.9]))
}

function addShell(solid) {
  const [z0, z1] = [SIDE[0] - 0.06, 6.1]
  solid.poly([[-WIDE, FLOOR_Y, z0], [WIDE, FLOOR_Y, z0], [WIDE, FLOOR_Y, z1], [-WIDE, FLOOR_Y, z1]], [0, 1, 0], FLOOR)
  solid.poly([[-WIDE, TOP, z0], [WIDE, TOP, z0], [WIDE, TOP, z1], [-WIDE, TOP, z1]], [0, -1, 0], CEILING)
  solid.poly([[-WIDE, FLOOR_Y, z1], [WIDE, FLOOR_Y, z1], [WIDE, TOP, z1], [-WIDE, TOP, z1]], [0, 0, -1], WALL)
  // Above the windscreen the wall hides the back of the display.
  solid.poly([[-WIDE, LEVEL.glass - 0.04, z0], [WIDE, LEVEL.glass - 0.04, z0], [WIDE, TOP, z0], [-WIDE, TOP, z0]], [0, 0, 1], DASH)
  solid.block([-WIDE, WIDE], [FLOOR_Y, FLOOR_Y + 0.38], [5.25, z1], FLOOR, '-y+z')
  for (const side of [-1, 1]) {
    const x = side * WIDE
    const wall = (a, b, y0, y1, colour) => solid.poly([[x, y0, a], [x, y0, b], [x, y1, b], [x, y1, a]], [-side, 0, 0], colour)
    const parts = side > 0 ? [[z0, OPENINGS[0][0]], [OPENINGS[0][1], OPENINGS[1][0]], [OPENINGS[1][1], OPENINGS[2][0]], [OPENINGS[2][1], z1]] : [[z0, z1]]
    for (const [a, b] of parts) {
      wall(a, b, FLOOR_Y, LEVEL.sill, WALL)
      solid.poly([[x, LEVEL.sill, a], [x, LEVEL.sill, b], [side * 1.265, LEVEL.sill, b], [side * 1.265, LEVEL.sill, a]], [0, 1, 0], WALL)
    }
    wall(z0, z1, LEVEL.glass - 0.02, TOP, WALL)
    solid.poly([[x, LEVEL.glass - 0.02, z0], [x, LEVEL.glass - 0.02, z1], [side * 1.265, LEVEL.glass - 0.02, z1], [side * 1.265, LEVEL.glass - 0.02, z0]], [0, -1, 0], WALL)
    for (const [a, b] of PILLARS[side]) solid.block(side > 0 ? [WIDE - 0.02, 1.262] : [-1.262, 0.02 - WIDE], [LEVEL.sill, LEVEL.glass], [a, b], SHELL, '-y+y')
    // Boxes over the wheels.
    for (const z of [-3, 3]) solid.block([Math.min(side * 0.72, x), Math.max(side * 0.72, x)], [FLOOR_Y, z < 0 ? 1.06 : FLOOR_Y + 0.3], [z - 0.62, z + (z < 0 ? 0.6 : 0.72)], WALL, side > 0 ? '-y+x' : '-y-x')
  }
  for (const [a, b] of OPENINGS) solid.block([1.12, 1.27], [FLOOR_Y, FLOOR_Y + 0.006], [a, b], STEP, '-y')
}

/** A seat that faces the front. Its cushion is 0.44 m wide. */
function addSeat(solid, x, z, y) {
  const wide = [x - 0.215, x + 0.215]
  const inner = [x - 0.19, x + 0.19]
  solid.slab([[z - 0.2, y + 0.37], [z - 0.2, y + 0.42], [z + 0.2, y + 0.4], [z + 0.3, y + 1.02], [z + 0.36, y + 1.02], [z + 0.27, y + 0.34]], wide, SHELL)
  solid.slab([[z - 0.21, y + 0.42], [z - 0.2, y + 0.46], [z + 0.17, y + 0.445], [z + 0.19, y + 0.4]], inner, FABRIC)
  solid.slab([[z + 0.155, y + 0.46], [z + 0.23, y + 0.9], [z + 0.29, y + 0.9], [z + 0.21, y + 0.42]], inner, FABRIC)
  solid.slab([[z + 0.225, y + 0.88], [z + 0.25, y + 1.03], [z + 0.31, y + 1.03], [z + 0.285, y + 0.88]], inner, HEAD)
  solid.block([x - 0.03, x + 0.03], [y, y + 0.38], [z - 0.02, z + 0.12], SHELL, '-y+y')
}

function addPoles(solid) {
  const pole = (x, z, y0 = FLOOR_Y, y1 = TOP) => solid.bar([[x, y0, z], [x, y1, z]], 0.017, YELLOW)
  for (const [a, b] of OPENINGS) for (const z of [a - 0.09, b + 0.09]) if (z > -5) pole(0.88, z)
  for (const { x, z, raise } of SEAT_POLES) pole(x, z + 0.33, FLOOR_Y + raise + 0.98)
  pole(-0.55, -0.6)
  pole(-0.55, 0.95)
  for (const { x, z: [from, to], straps } of RAILS) {
    solid.bar([[x, TOP, from], [x, RAIL, from], [x, RAIL, to], [x, TOP, to]], 0.016, YELLOW)
    for (const z of straps) {
      solid.block([x - 0.014, x + 0.014], [RAIL - 0.16, RAIL + 0.01], [z - 0.02, z + 0.02], DASH, '+y')
      solid.block([x - 0.06, x + 0.06], [RAIL - 0.19, RAIL - 0.16], [z - 0.014, z + 0.014], YELLOW)
    }
  }
  // Rail at the place for prams, with a folded seat.
  solid.bar([[-1.14, 1.12, -0.7], [-1.14, 1.12, 1.1]], 0.016, YELLOW)
  solid.block([-1.19, -1.08], [0.8, 1.05], [-0.1, 0.6], FABRIC)
  // Glass beside the doors, held by its poles.
  for (const [x, z] of [[1.04, -3.98], [1.04, -0.38], [1.04, 1.08], [1.04, 3.8]]) solid.block([x - 0.15, x + 0.15], [0.62, 1.35], [z - 0.012, z + 0.012], WALL)
}

function addCab(solid, glass) {
  solid.block([-WIDE, -0.3], [FLOOR_Y, FLOOR_Y + 0.16], [SIDE[0] - 0.06, -3.72], FLOOR, '-y')
  solid.block([-WIDE, -0.28], [FLOOR_Y, 1.42], [-3.74, -3.7], WALL)
  solid.block([-0.33, -0.28], [FLOOR_Y, 1.25], [-4.75, -3.74], WALL)
  glass.poly([[-WIDE, 1.42, -3.72], [-0.28, 1.42, -3.72], [-0.28, 2.3, -3.72], [-WIDE, 2.3, -3.72]], [0, 0, 1], [1, 1, 1])
  solid.slab([[-5.36, 0.5], [-5.36, 1.02], [-5.12, 1.1], [-4.86, 1.02], [-4.94, 0.6]], [-1.15, -0.3], DASH)
  solid.slab([[-5.4, 0.4], [-5.4, 1], [-5.26, 1], [-5.22, 0.4]], [-0.3, 0.92], DASH)
  const at = new THREE.Matrix4().makeRotationX(-0.95).setPosition(-0.72, 1.12, -4.78)
  solid.add(new THREE.TorusGeometry(0.21, 0.016, 6, 18), at, DASH)
  solid.bar([[-0.72, 0.9, -5], [-0.72, 1.12, -4.78]], 0.03, DASH)
  solid.block([-0.74, -0.7], [1.105, 1.13], [-4.96, -4.6], DASH)
  // The driver.
  addSeat(solid, -0.72, -4.2, FLOOR_Y + 0.16)
  solid.slab([[-4.33, 0.98], [-4.38, 1.38], [-4.3, 1.52], [-4.12, 1.52], [-4, 1.3], [-3.98, 0.98]], [-0.95, -0.49], COAT)
  const ball = (r, x, y, z, sy, colour) => solid.add(new THREE.SphereGeometry(r, 10, 8), new THREE.Matrix4().makeScale(0.9, sy, 1).setPosition(x, y, z), colour)
  ball(0.115, -0.72, 1.69, -4.22, 1.15, SKIN)
  ball(0.122, -0.72, 1.73, -4.195, 1, HAIR)
  solid.bar([[-0.72, 1.5, -4.2], [-0.72, 1.62, -4.21]], 0.055, SKIN)
  for (const side of [-1, 1]) {
    solid.bar([[-0.72 + side * 0.24, 1.44, -4.2], [-0.72 + side * 0.27, 1.16, -4.36], [-0.72 + side * 0.18, 1.17, -4.68]], 0.05, COAT)
    ball(0.05, -0.72 + side * 0.18, 1.18, -4.72, 1, SKIN)
    solid.bar([[-0.72 + side * 0.1, 0.96, -4.2], [-0.72 + side * 0.11, 0.96, -4.62], [-0.72 + side * 0.11, 0.56, -4.75]], 0.075, DASH)
  }
}
