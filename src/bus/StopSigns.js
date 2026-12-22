import * as THREE from 'three'
import { lit } from '../light/LightField.js'
import { stopFaces } from '../town/furniture.js'
import { fit, twoLines } from './model/sheet.js'

/** The nearest stops have readable text. The picture has one row for each of them: the name, and beside it the lines. */
const [COUNT, REACH] = [6, 60]
const [WIDE, HIGH, NAME] = [512, 72, 0.5]
const FACES = 4
const COLOURS = { name: '#1f5fa8', board: '#111315' }

/** Names on the signs and line numbers on the shelters around the player. */
export class StopSigns {
  shown = []

  /** `stopsNear(x, z, reach)` lists the stops of the city, and `linesOf(id)` the lines that stop there. */
  constructor({ scene, field, ground, stopsNear, linesOf }) {
    Object.assign(this, { ground, stopsNear, linesOf })
    this.canvas = Object.assign(document.createElement('canvas'), { width: WIDE, height: HIGH * COUNT })
    this.context = this.canvas.getContext('2d')
    this.texture = Object.assign(new THREE.CanvasTexture(this.canvas), { colorSpace: THREE.SRGBColorSpace, anisotropy: 4 })
    const geometry = new THREE.BufferGeometry()
    const corners = COUNT * FACES * 4
    for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2]]) geometry.setAttribute(name, new THREE.BufferAttribute(new Float32Array(corners * size), size))
    geometry.setIndex(Array.from({ length: COUNT * FACES }, (_, i) => [0, 1, 2, 0, 2, 3].map((k) => i * 4 + k)).flat())
    this.mesh = Object.assign(new THREE.Mesh(geometry, lit(new THREE.MeshStandardMaterial({ map: this.texture, roughness: 0.5, side: THREE.DoubleSide }), field)), { frustumCulled: false, visible: false })
    scene.add(this.mesh)
  }

  /** Call a few times a second. */
  update(x, z) {
    const near = this.stopsNear(x, z, REACH).map((stop) => ({ stop, away: Math.hypot(stop.x - x, stop.z - z) })).sort((a, b) => a.away - b.away).slice(0, COUNT).map(({ stop }) => stop)
    if (near.length === this.shown.length && near.every((stop) => this.shown.includes(stop))) return
    // Rows of stops that stay are not drawn again.
    const rows = Array.from({ length: COUNT }, (_, i) => (near.includes(this.shown[i]) ? this.shown[i] : null))
    for (const stop of near) if (!rows.includes(stop)) rows[rows.indexOf(null)] = stop
    rows.forEach((stop, i) => stop && stop !== this.shown[i] && this.#draw(stop, i))
    this.shown = rows.filter(Boolean)
    this.#place(rows)
  }

  #draw({ id, name }, row) {
    const { context } = this
    const y = row * HIGH
    const half = WIDE * NAME
    context.fillStyle = COLOURS.name
    context.fillRect(0, y, half, HIGH)
    context.fillStyle = COLOURS.board
    context.fillRect(half, y, WIDE - half, HIGH)
    context.fillStyle = '#fff'
    const lines = twoLines(name)
    lines.forEach((text, i) => fit(context, text, half / 2, y + HIGH * ((i + 0.55) / lines.length), half - 12, lines.length > 1 ? 32 : 44, 'center'))
    context.fillStyle = '#ffd98a'
    fit(context, this.linesOf(id).join('  '), half + 14, y + HIGH * 0.54, half - 28, 52)
    this.texture.needsUpdate = true
  }

  #place(rows) {
    const { position, normal, uv } = this.mesh.geometry.attributes
    position.array.fill(0)
    rows.forEach((stop, row) => stop && stopFaces(stop, this.ground).forEach(({ kind, normal: n, corners }, f) => {
      const [u0, u1] = kind === 'name' ? [0, NAME] : [NAME, 1]
      const [v0, v1] = [1 - (row + 1) / COUNT, 1 - row / COUNT]
      const uvs = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]
      corners.forEach((p, k) => {
        const i = (row * FACES + f) * 4 + k
        position.setXYZ(i, ...p)
        normal.setXYZ(i, ...n)
        uv.setXY(i, ...uvs[k])
      })
    }))
    for (const attribute of [position, normal, uv]) attribute.needsUpdate = true
    this.mesh.visible = this.shown.length > 0
  }
}
