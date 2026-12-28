import * as THREE from 'three'
import { rgb } from '../../geo/MeshBuilder.js'
import { floorUnder, outline, propFrame } from '../../square/propFrame.js'
import { lifted } from '../../tiles/lifted.js'

const sphere = new THREE.SphereGeometry(1, 9, 7)
const scaled = ([x, y, z], sx, sy = sx, sz = sx) => new THREE.Matrix4().makeScale(sx, sy, sz).setPosition(x, y, z)

/** The lamps of a booth, its light and its room. The booths are of felt, see felt/things/place.js, and need only this. */
export function lightBooth(ctx, { u, v, front, length, width }, ground) {
  const f = propFrame(u, v, ...front)
  const [L, W, over] = [length / 2, width / 2, 0.5]
  lifted(ctx, floorUnder(f, L, W, ground), () => {
    // Round lamps below the eaves, and a warm room.
    for (let i = 0; i <= 8; i++) {
      const [x, y, z] = f.at(-L - 0.1 + ((2 * L + 0.2) * i) / 8, 2.08 - 0.07 * Math.sin((i / 8) * Math.PI), W + over + 0.02)
      ctx.glow.add(sphere, scaled([x, y, z], 0.075), i % 3 === 1 ? [6, 2.2, 1.6] : [6.5, 3.6, 1.3])
    }
    for (const s of [-0.8, 0.8]) {
      const [x, y, z] = f.at(s, 2, 0)
      ctx.glow.add(sphere, scaled([x, y, z], 0.09), [8, 5, 2.2])
      ctx.field.add(...f.at(s, 1.75, 0.2), '#ffa650', 9, 5)
    }
    ctx.field.add(...f.at(0, 1.7, W + 1), '#ff9a48', 17, 8)
  })
  ctx.colliders.push(outline(f, L + 0.1, W + 0.2))
}
