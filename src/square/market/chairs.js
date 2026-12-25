import * as THREE from 'three'
import { rgb, wallFrame } from '../../geo/MeshBuilder.js'
import { rod } from '../propFrame.js'

export const YELLOW = '#d8a51c'
export const GREEN = '#8fc3ab'

const SNOW = rgb('#c9d2e0')

/** A garden chair of bent wire with arms. It looks along `angle`. A chair in the open has snow on its seat. */
export function wireChair(ctx, x, z, angle, hex, open = false) {
  const n = [Math.sin(angle), Math.cos(angle)]
  const { at } = wallFrame([x, z], [n[1], -n[0]], n)
  const colour = rgb(hex)
  const line = (points, r = 0.011) => points.forEach((p, i) => i && rod(ctx.metal, at(...points[i - 1]), at(...p), r, colour))
  for (const s of [-1, 1]) {
    line([[s * 0.25, 0, 0.26], [s * 0.24, 0.63, 0.2], [s * 0.24, 0.65, -0.18], [s * 0.21, 0.44, -0.2], [s * 0.26, 0, -0.27]])
    line([[s * 0.21, 0.44, 0.22], [s * 0.21, 0.42, -0.2], [s * 0.2, 0.82, -0.3]])
  }
  line([[-0.21, 0.44, 0.22], [0.21, 0.44, 0.22]])
  line([[-0.2, 0.82, -0.3], [0.2, 0.82, -0.3]])
  if (open) ctx.snow.box(wallFrame([x, z], [n[1], -n[0]], n), -0.2, 0.2, 0.45, 0.49, -0.18, 0.21, SNOW, { back: true })
  if (!ctx.plain) for (let s = -0.17; s < 0.18; s += 0.043) line([[s, 0.44, 0.22], [s, 0.42, -0.19], [s, 0.82, -0.3]], 0.005)
}

/** A table in the open with a white cloth down to the ground. */
export function clothTable(ctx, f, s, d, half = 0.6) {
  ctx.fabric.box(f, s - half, s + half, 0, 0.76, d - 0.34, d + 0.34, rgb('#dfe3e6'), { back: true })
  ctx.snow.box(f, s - half + 0.02, s + half - 0.02, 0.76, 0.81, d - 0.32, d + 0.32, SNOW, { back: true })
}
