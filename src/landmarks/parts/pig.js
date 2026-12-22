import * as THREE from 'three'
import { rgb } from '../../geo/MeshBuilder.js'
import { SNOW } from '../../city/building.js'

const BRONZE = rgb('#6b5a45')
const STONE = rgb('#8f8983')
const WOOD = rgb('#6e4434')

/** The bronze pig on its wooden tub. It stands side-on to the hall, whose outward direction is `n`. */
export function pig(ctx, { x, y, z, n, far }) {
  const [rows, sides] = far ? [6, 8] : [12, 18]
  const turn = new THREE.Matrix4().makeRotationY(Math.atan2(n[0], n[1])).setPosition(x, y, z)
  const place = (geometry, px, py, pz, builder = ctx.paint, colour = BRONZE) => builder.add(geometry.translate(px, py, pz), turn, colour)
  place(new THREE.BoxGeometry(3.6, 0.28, 2.4), 0, 0.14, 0, ctx.plaster, STONE)
  place(new THREE.BoxGeometry(3.5, 0.05, 2.3), 0, 0.3, 0, ctx.snow, SNOW)
  place(new THREE.CylinderGeometry(0.92, 1.08, 1.05, far ? 8 : 20).scale(1, 1, 0.68), 0, 0.82, 0, ctx.wood, WOOD)
  if (!far) for (const h of [0.5, 1.2]) place(new THREE.CylinderGeometry(1.08 - h * 0.12, 1.1 - h * 0.12, 0.08, 20, 1, true).scale(1, 1, 0.7), 0, h, 0, ctx.metal, rgb('#3a2a22'))
  const back = 2.28
  const ball = (r, sx, sy, sz) => new THREE.SphereGeometry(r, sides, rows).scale(sx, sy, sz)
  place(ball(0.5, 1.75, 0.92, 0.8), 0, back, 0)
  place(ball(0.44, 1.05, 1.05, 0.9), -0.55, back + 0.02, 0)
  place(ball(0.42, 1.05, 1, 0.92), 0.55, back - 0.02, 0)
  // The head hangs a little, with a long snout.
  place(ball(0.31, 1.25, 0.95, 0.85).rotateZ(-0.35), 1.08, back - 0.08, 0)
  place(new THREE.CylinderGeometry(0.11, 0.2, 0.46, sides).rotateZ(-Math.PI / 2 - 0.4), 1.45, back - 0.24, 0)
  for (const side of [-1, 1]) {
    place(new THREE.ConeGeometry(0.15, 0.34, 6).scale(1, 1, 0.35).rotateZ(-1.9).rotateX(side * 0.4), 1.12, back + 0.16, side * 0.22)
    for (const [lx, r] of [[-0.62, 0.13], [0.58, 0.11]]) place(new THREE.CylinderGeometry(r, 0.065, 0.78, far ? 5 : 9), lx + side * 0.05, 1.72, side * 0.22)
  }
  if (!far) place(new THREE.TorusGeometry(0.09, 0.02, 5, 12), -0.98, back + 0.12, 0)
  place(ball(0.42, 1.5, 0.14, 0.5), -0.05, back + 0.42, 0, ctx.snow, SNOW)
  for (const side of [-1, 1]) {
    const lamp = new THREE.Vector3(side * 1.6, 2.4, 2.6).applyMatrix4(turn)
    ctx.field.add(lamp.x, lamp.y, lamp.z, '#ffd2a0', 7, 8)
  }
  ctx.colliders.push({ x, z, r: 1.7 })
}
