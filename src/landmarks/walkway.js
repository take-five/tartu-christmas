import * as THREE from 'three'
import { axes } from './gothic.js'

/**
 * Axes and walking surface of a bridge. The map gives its middle line, and the laser
 * scan shows how far the real deck lies beside it (`shift`, to the left of the line).
 */
export function walkway({ ring: [a, b], ground }, { shift, half, over = 1, camber = 0 }) {
  const length = Math.hypot(b[0] - a[0], b[1] - a[1])
  const angle = Math.atan2(b[1] - a[1], b[0] - a[0])
  const line = axes(a, angle)
  const f = { ...axes(line.point(0, shift), angle), length, half }
  const [y0, y1] = [ground(...f.point(-over, 0)), ground(...f.point(length + over, 0))]
  const level = (s) => {
    const t = Math.max(0, Math.min(1, (s + over) / (length + 2 * over)))
    return y0 + (y1 - y0) * t + camber * Math.sin(t * Math.PI) ** 0.7
  }
  const height = (x, z) => level((x - f.at(0, 0, 0)[0]) * f.E[0] + (z - f.at(0, 0, 0)[2]) * f.E[1])
  return { f, length, level, deck: { ring: f.ring(-over, length + over, -half, half), height } }
}

/** Sloping strip between two heights, used for decks, beams and rails that follow the deck. */
export function strip(builder, f, [s0, s1], [t0, t1], low, high, colour, { top = builder, topColour = colour } = {}) {
  const p = (s, t, y) => f.at(s, t, y)
  for (const [t, sign] of [[t0, -1], [t1, 1]]) builder.poly([p(s0, t, low(s0)), p(s1, t, low(s1)), p(s1, t, high(s1)), p(s0, t, high(s0))], f.direction(0, sign), colour)
  top.poly([p(s0, t0, high(s0)), p(s1, t0, high(s1)), p(s1, t1, high(s1)), p(s0, t1, high(s0))], [0, 1, 0], topColour)
  builder.poly([p(s0, t0, low(s0)), p(s1, t0, low(s1)), p(s1, t1, low(s1)), p(s0, t1, low(s0))], [0, -1, 0], colour)
  for (const [s, sign] of [[s0, -1], [s1, 1]]) builder.poly([p(s, t0, low(s)), p(s, t1, low(s)), p(s, t1, high(s)), p(s, t0, high(s))], f.direction(sign, 0), colour)
}

/** Round bronze relief with the outline of a head and shoulders. It has no likeness. */
export function medallion(ctx, m, r, colour, near) {
  ctx.metal.add(new THREE.CylinderGeometry(r, r, 0.07, near ? 28 : 10).rotateX(Math.PI / 2), m, colour)
  if (!near) return
  ctx.metal.add(new THREE.TorusGeometry(r * 0.97, r * 0.07, 6, 28), m, colour)
  ctx.metal.add(new THREE.SphereGeometry(1, 14, 10).scale(r * 0.27, r * 0.36, r * 0.14).translate(0, r * 0.3, 0.05), m, colour)
  ctx.metal.add(new THREE.SphereGeometry(1, 10, 8).scale(r * 0.15, r * 0.26, r * 0.1).translate(0, -r * 0.05, 0.05), m, colour)
  ctx.metal.add(new THREE.SphereGeometry(1, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(r * 0.62, r * 0.5, r * 0.14).translate(0, -r * 0.68, 0.04), m, colour)
}
