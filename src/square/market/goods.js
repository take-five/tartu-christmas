import * as THREE from 'three'
import { rgb } from '../../geo/MeshBuilder.js'

const lathe = (points, segments) => new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), segments)

/** What a glass house sells: on the counter from `from` to `to`, and on two shelves at its back wall. */
export function goods(ctx, f, kind, { from, to, back }, random) {
  const put = (builder, geometry, s, y, d, colour) => builder.add(geometry, new THREE.Matrix4().makeRotationY(random() * 6).setPosition(...f.at(s, y, d)), colour)
  const round = ctx.plain ? 5 : 9
  const mug = lathe([[0.045, 0], [0.05, 0.1], [0.042, 0.1], [0.038, 0.02]], round)
  const jar = new THREE.CylinderGeometry(0.06, 0.06, 0.15, round)
  const lid = new THREE.CylinderGeometry(0.062, 0.062, 0.03, round)
  const ring = new THREE.TorusGeometry(0.07, 0.025, 5, round).rotateX(Math.PI / 2)
  const heart = new THREE.CylinderGeometry(0.1, 0.1, 0.03, 7)
  const doll = lathe([[0.07, 0], [0.09, 0.08], [0.05, 0.16], [0.065, 0.22], [0, 0.28]], round)
  const sorts = {
    mugs: (s, y, d) => put(ctx.paint, mug, s, y, d, rgb(random.pick(['#a3262a', '#e9e2d3', '#2f5a44', '#33507a']))),
    coffee: (s, y, d) => (random() < 0.5 ? put(ctx.paint, mug, s, y, d, rgb('#e9e2d3')) : put(ctx.fabric, ring, s, y + 0.03 + 0.05 * Math.floor(random() * 3), d, rgb('#93602c'))),
    jars: (s, y, d) => {
      put(ctx.paint, jar, s, y + 0.075, d, rgb(random.pick(['#b8691b', '#7d1c22', '#c99a2b', '#5b2440'])))
      put(ctx.fabric, lid, s, y + 0.165, d, rgb(random.pick(['#e9e2d3', '#a3262a'])))
    },
    bread: (s, y, d) => put(ctx.fabric, heart, s, y + 0.02 + 0.03 * Math.floor(random() * 3), d, rgb(random.pick(['#7a4420', '#935628', '#6a3818']))),
    toys: (s, y, d) => put(ctx.paint, doll, s, y, d, rgb(random.pick(['#a3262a', '#c9922e', '#33507a', '#e9e2d3', '#2f5a44']))),
  }
  for (let s = from + 0.12; s < to - 0.1; s += 0.2) for (const [y, d] of [[0.95, 0.18], [1.18, back], [1.58, back]]) if (random() > 0.14) sorts[kind](s + random.range(-0.03, 0.03), y, d)
  if (kind === 'coffee') {
    ctx.metal.box(f, from + 0.2, from + 0.95, 0.95, 1.4, -0.3, 0.1, rgb('#2a2c2e'), { back: true })
    ctx.steam.push(f.at(from + 0.6, 1.55, -0.1))
  }
  if (kind === 'mugs') {
    // Copper pot for mulled wine.
    put(ctx.metal, lathe([[0.2, 0], [0.25, 0.1], [0.25, 0.32], [0.27, 0.34], [0, 0.34]], 18), to - 0.4, 0.95, -0.05, rgb('#c06a35'))
    ctx.steam.push(f.at(to - 0.4, 1.35, -0.05))
  }
}
