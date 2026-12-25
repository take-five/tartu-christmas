import * as THREE from 'three'
import { rgb } from '../../geo/MeshBuilder.js'
import { bar } from '../../landmarks/parts/span.js'
import { COLOURS } from './plan.js'

/** Colours from the top. */
export const ESTONIA = ['#2a6fc0', '#16171a', '#eef0f2']
const TARTU = ['#eef0f2', '#c23327']
const UKRAINE = ['#2c62b8', '#f0c928']
const WHITE = rgb('#e8eaec')
/** The flags of September 2025, from the south to the north. */
const ON_POLES = [TARTU, UKRAINE, ESTONIA, ESTONIA, UKRAINE, TARTU]
const HEIGHT = 8.1
const at = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z)
const pole = (segments) => new THREE.CylinderGeometry(0.035, 0.06, HEIGHT, segments, 1, true).translate(0, HEIGHT / 2, 0)
const [POLE, PLAIN_POLE] = [pole(8), pole(4)]
const KNOB = new THREE.SphereGeometry(0.075, 8, 6)
const [WIDTH, LENGTH] = [1.05, 1.65]

/**
 * A flag that hangs without wind. `hoist(t)` is a point of the edge on its pole, from the top at t = 0. The cloth falls away from there
 * towards `side`, and its folds go along `across`. The colours are bands from the top, or from the pole when they are `upright`.
 */
export function flag(ctx, hoist, side, across, colours, columns, upright = false) {
  const point = (u, t) => {
    const [x, y, z] = hoist(t)
    const [out, fold] = [0.42 * u ** 0.6 * (1 - 0.35 * t), 0.09 * Math.sin(u * 11 + t * 2) * u]
    return [x + side[0] * out + across[0] * fold, y - LENGTH * 0.72 * u ** 1.3, z + side[1] * out + across[1] * fold]
  }
  const parts = upright ? Math.max(1, Math.round(columns / colours.length)) : columns
  colours.forEach((hex, band) => {
    const [from, to] = [band / colours.length, (band + 1) / colours.length]
    for (let k = 0; k < parts; k++) {
      const [u0, u1, t0, t1] = upright ? [from + ((to - from) * k) / parts, from + ((to - from) * (k + 1)) / parts, 0, 1] : [k / parts, (k + 1) / parts, from, to]
      const turn = Math.cos(((u0 + u1) / 2) * 11) * 0.7
      const n = [across[0] - side[0] * turn, 0, across[1] - side[1] * turn]
      const l = Math.hypot(...n)
      ctx.fabric.poly([point(u0, t1), point(u1, t1), point(u1, t0), point(u0, t0)], n.map((v) => v / l), rgb(hex))
    }
  })
}

/** A white pole with its flag. */
export function flagpole(ctx, { x, y, z, r, side, across }, k, detail) {
  ctx.paint.add(detail ? POLE : PLAIN_POLE, at(x, y, z), WHITE)
  if (detail) ctx.paint.add(KNOB, at(x, y + HEIGHT + 0.05, z), WHITE)
  flag(ctx, (t) => [x + side[0] * 0.05, y + HEIGHT - 0.12 - t * WIDTH, z + side[1] * 0.05], side, across, ON_POLES[k], detail ? 8 : 3)
  ctx.colliders.push({ x, z, r })
}

/** The two flags on the wall beside the door: the flag of Estonia on the left of a person who looks at it, and the flag of Tartu. */
export function wallFlags(ctx, wall, s, detail) {
  for (const [ds, colours] of [[2.35, ESTONIA], [-2.35, TARTU]]) {
    const [from, to] = [wall.at(s + ds, 4, 0.05), wall.at(s + ds, 5.95, 1.15)]
    bar(ctx.paint, from, to, 0.02, WHITE)
    ctx.metal.box(wall, s + ds - 0.05, s + ds + 0.05, 3.85, 4.12, 0, 0.12, COLOURS.iron)
    flag(ctx, (t) => to.map((v, i) => v + (from[i] - v) * (0.03 + t * 0.48)), wall.n.map((v) => v * 0.5), wall.r, colours, detail ? 8 : 3)
  }
}
