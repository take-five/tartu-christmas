import * as THREE from 'three'
import { SNOW } from '../../city/building.js'
import { rgb } from '../../geo/MeshBuilder.js'
import { FRAME, at } from './plan.js'

// The green strips are on the aerial photo. Ploughs push the snow of the lanes onto them. The piles are a guess.
const STRIPS = {
  west: [[-91, -88, -35, 14], [-91, -88, -98, -47], [-71, -68, -35, 18], [-71, -68, -98, -47], [-47.5, -44, -97, -47], [-47, -44.4, -34, 4], [33, 43, 8, 11], [50, 60, 8, 11]],
  east: [[207.4, 209.6, 0, 48], [151, 153.4, 0, 33]],
}
const PILES = { west: [[-89.5, 12, 1.8], [-89.5, -96, 1.7], [-69.5, -48.5, 1.6], [-45.8, -95, 1.8]], east: [[208.5, 46.5, 1.7], [152.2, 32, 1.6]] }
const GREY = rgb('#9aa3b2')
const RIM = 0.55
const STEP = 7

/** A flat bank of snow with sloping sides, which goes up and down with the ground. */
function bank({ ctx, ground }, [s0, s1, d0, d1], k) {
  const isLong = d1 - d0 > s1 - s0
  const [from, to, a, b] = isLong ? [d0, d1, s0, s1] : [s0, s1, d0, d1]
  const point = (along, across, high) => {
    const [s, d] = isLong ? [across, along] : [along, across]
    return FRAME.at(s, ground(...at(s, d)) + high, d)
  }
  const count = Math.ceil((to - from) / STEP)
  const high = (i) => (i === 0 || i === count ? 0.02 : 0.24 + 0.12 * Math.sin(i * 2.3 + k))
  for (let i = 0; i < count; i++) {
    const [p, q] = [i, i + 1].map((n) => from + ((to - from) * n) / count)
    const [y0, y1] = [high(i), high(i + 1)]
    for (const [e0, h0, h1, e1, g0, g1] of [[a, 0, 0, a + RIM, y0, y1], [a + RIM, y0, y1, b - RIM, y0, y1], [b - RIM, y0, y1, b, 0, 0]]) {
      ctx.snow.poly([point(p, e0, h0), point(q, e0, h1), point(q, e1, g1), point(p, e1, g0)], [0, 1, 0], SNOW)
    }
  }
}

/** Hard lumps of dirty snow on a heap. */
function pile({ ctx, ground, near, solid }, [s, d, r]) {
  const [x, z] = at(s, d)
  const lumps = near ? [[0, 0, r, 1.35], [0.45, 0.5, r * 0.7, 1], [-0.4, -0.6, r * 0.75, 0.9]] : [[0, 0, r, 1.3]]
  lumps.forEach(([a, b, size, high], i) => {
    const shape = new THREE.SphereGeometry(1, near ? 9 : 5, near ? 4 : 2, 0, Math.PI * 2, 0, Math.PI / 2)
    const turn = new THREE.Matrix4().makeRotationY(i * 1.3 + s)
    ctx.snow.add(shape, new THREE.Matrix4().makeTranslation(x + a, ground(x, z) - 0.1, z + b).multiply(turn).multiply(new THREE.Matrix4().makeScale(size, high, size * 0.85)), i ? SNOW : GREY)
  })
  solid({ x, z, r: r * 0.85 })
}

export function clearedSnow(c, side) {
  STRIPS[side].forEach((strip, k) => bank(c, strip, k))
  PILES[side].forEach((p) => pile(c, p))
}
