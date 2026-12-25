import * as THREE from 'three'
import { rgb } from '../geo/MeshBuilder.js'
import { ICE, WHITE } from '../light/Bulbs.js'
import { lantern } from '../city/lampPosts.js'
import { rng } from '../random.js'
import { lifted } from '../tiles/lifted.js'
import { FOUNTAIN, LANTERNS, heading, place } from './layout.js'
import { rinkFloor } from './rink.js'

const SNOW = rgb('#c9d2e0')
const at = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z)
const lathe = (points, segments = 12) => new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), segments)

export function addLanterns(ctx, ground) {
  for (const { u, v } of LANTERNS) {
    const [x, z] = place(u, v)
    lantern(ctx, { x, z, y: ground(x, z) })
  }
}

/** The fountain is in the middle of the rink, so it stands on the same level floor. */
export const addFountain = (ctx, ground) => lifted(ctx, rinkFloor(ground), () => fountain(ctx))

function fountain(ctx) {
  const [x, z] = place(FOUNTAIN.u, FOUNTAIN.v)
  const [stone, granite] = [rgb('#8f8779'), rgb('#7d4a40')]
  const r = FOUNTAIN.radius
  ctx.plaster.add(lathe([[r, 0], [r, 0.5], [r + 0.12, 0.52], [r + 0.12, 0.7], [r - 0.45, 0.7], [r - 0.45, 0.35]], 48), at(x, 0, z), stone)
  ctx.snow.add(lathe([[r + 0.08, 0.7], [r + 0.02, 0.8], [r - 0.36, 0.8], [r - 0.45, 0.7]], 48), at(x, 0, z), SNOW)
  ctx.snow.add(lathe([[r - 0.4, 0.42], [2, 0.5], [1.1, 0.62], [0, 0.64]], 40), at(x, 0, z), SNOW)
  // The kissing students on top come with the tile, from city/streets/things.js.
  ctx.plaster.add(lathe([[0.62, 0], [0.55, 0.12], [0.55, 1.5], [0, 1.5]], 28), at(x, 0, z), granite)
  ctx.snow.add(lathe([[0.54, 1.5], [0.5, 1.53], [0, 1.54]], 28), at(x, 0, z), SNOW)
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2 + 0.4
    const [px, pz] = [x + Math.sin(a) * 2.4, z + Math.cos(a) * 2.4]
    ctx.glow.add(new THREE.CylinderGeometry(0.09, 0.09, 0.05, 10), at(px, 0.6, pz), [4.5, 4.0, 3.2])
    ctx.field.add(px, 0.95, pz, '#ffe0b8', 3.6, 7)
  }
  ctx.colliders.push({ x, z, r: r + 0.15 })
}

/** Light strings between the roofs. `anchors` gives the two facade points for each u. */
export function addLightStrings(ctx, scene, anchors) {
  const random = rng(77)
  const wires = []
  anchors.forEach(([a, b], i) => {
    const sag = 1.9 + random() * 0.5
    const span = Math.hypot(b[0] - a[0], b[2] - a[2])
    const p = (t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t]
    const points = Array.from({ length: 33 }, (_, k) => p(k / 32))
    for (let k = 1; k < points.length; k++) wires.push(...points[k - 1], ...points[k])
    const icicles = i % 2 === 0
    ctx.bulbs.line(points, icicles ? 0.3 : 0.42, icicles ? ICE : WHITE, icicles ? 0.028 : 0.045, 0.06)
    if (icicles) {
      for (let s = 0.6; s < span - 0.6; s += 0.34) {
        const [x, y, z] = p(s / span)
        const drops = 1 + Math.floor(random() * 4)
        for (let d = 1; d <= drops; d++) ctx.bulbs.add(x, y - d * 0.2, z, ICE.map((c) => c * 0.85), 0.024, 0.35)
      }
      snowflake(ctx, ...p(0.5))
    }
    for (const t of [0.2, 0.5, 0.8]) {
      const [x, y, z] = p(t)
      ctx.field.add(x, y - 0.5, z, icicles ? '#a9c4ff' : '#ffe0b4', 5, 14)
    }
  })
  const geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(wires, 3))
  scene.add(new THREE.LineSegments(geometry, new THREE.LineBasicMaterial({ color: '#0b0d12' })))
}

function snowflake(ctx, x, y, z) {
  const c = [2.3, 2.7, 3.4]
  const facing = heading(1, 0)
  const [rx, rz] = [Math.cos(facing), -Math.sin(facing)]
  const dot = (s, h) => ctx.bulbs.add(x + rx * s, y - 0.95 + h, z + rz * s, c, 0.034, 0.15)
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2
    for (let r = 0.1; r <= 0.75; r += 0.09) dot(Math.sin(a) * r, Math.cos(a) * r)
    for (const [r, side] of [[0.4, 1], [0.4, -1], [0.58, 1], [0.58, -1]]) {
      for (const e of [0.1, 0.19]) dot(Math.sin(a) * r + Math.sin(a + side * 0.9) * e, Math.cos(a) * r + Math.cos(a + side * 0.9) * e)
    }
  }
}
