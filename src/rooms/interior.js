import * as THREE from 'three'
import { rgb } from '../geo/MeshBuilder.js'
import { IRON, MILK } from './cafe.js'
import { COVER } from './covers.js'
import { placed } from './models.js'
import { box, disc, lathe, leg, lump, oak, plot, put, write } from './shapes.js'

const [OAK, PLASTER, RED, DEEP_RED, STEEL, BRASS, DARK_WOOD] = ['#b98a50', '#c4bba8', '#8f1d22', '#6f1419', '#8d9193', '#b08a45', '#2a1a12'].map(rgb)
const [NIGHT, YARD, SNOW, CHALK] = ['#1b2434', '#4c5260', '#8e98a8', '#c9c6bd'].map(rgb)
const LEAF = ['#3f6a34', '#55803f', '#2f5a38'].map(rgb)
const WARM = [1.7, 1.25, 0.65]

const plaster = (builder, draw) => {
  const before = builder.surface
  builder.surface = COVER.plaster
  draw()
  builder.surface = before
}
/** A flat round or oval field on a wall. */
const oval = (builder, f, [s, y, d], rs, ry, colour) => put(builder, f, new THREE.CircleGeometry(1, 28).scale(rs, ry, 1), [s, y, d], colour)

/** The parts of a house around a cafe: stairs, beams, doors, and the things on the walls. */
export const INTERIOR = {
  /** Straight stairs of oak that go up towards the front of the piece. Their foot is at its place, and the left side is open to the room. */
  stairs: {
    draw(builder, f, { w, steps, run, rise }) {
      const [left, right, pale] = [-w / 2, w / 2, PLASTER.map((v) => v * 0.95)]
      const outline = [f.at(left, 0, steps * run), f.at(left, 0, 0)]
      for (let k = 0; k < steps; k++) {
        const [d, y] = [k * run, (k + 1) * rise]
        outline.push(f.at(left, y - 0.035, d), f.at(left, y - 0.035, d + run))
        builder.poly([f.at(left, y - rise, d), f.at(right, y - rise, d), f.at(right, y - 0.035, d), f.at(left, y - 0.035, d)], [-f.n[0], 0, -f.n[1]], pale)
        oak(builder, f, [left - 0.025, right], [y - 0.035, y], [d - 0.028, d + run], OAK)
      }
      plaster(builder, () => builder.concave(outline, [-f.r[0], 0, -f.r[1]], PLASTER))
      // The rail is dark, on thin posts of steel.
      const up = (k, more) => [left + 0.03, k * rise + more, (k - 0.5) * run]
      for (let k = 1; k <= steps; k += 2) leg(builder, f, up(k, 0), up(k, 0.9), 0.011, STEEL)
      for (const more of [0.3, 0.6]) leg(builder, f, up(1, more), up(steps, more), 0.006, STEEL)
      leg(builder, f, up(0.6, 0.9), up(steps + 0.4, 0.9), 0.027, DARK_WOOD)
    },
    collider: (f, { w, steps, run }) => plot(f, w, 0, steps * run),
    block: [0, 2.5],
  },
  /** A red cord with a small sign. */
  cord: {
    draw(builder, f, { sign }) {
      if (!placed(builder, f, 'cord')) {
        for (const s of [-0.43, 0.43]) lathe(builder, f, [[0.13, 0], [0.12, 0.018], [0.019, 0.05], [0.019, 0.9], [0.03, 0.96], [0, 0.99]], [s, 0, 0], BRASS, 20)
        for (const k of [-1, 1]) leg(builder, f, [0, 0.7, 0], [k * 0.4, 0.87, 0], 0.016, DEEP_RED)
      }
      if (!sign) return
      for (const s of [-0.1, 0.1]) box(builder, f, s, 0.004, 0.655, 0.7, -0.002, 0.002, IRON)
      box(builder, f, 0, 0.28, 0.555, 0.66, -0.005, 0.005, MILK)
      write(builder, f, sign, [-0.115, 0.58, 0.0065], 0.07, 0.23)
    },
    collider: (f) => plot(f, 1.12, -0.13, 0.13),
    block: [0, 0.9],
  },
  /** A part of the ceiling that is lower, or a beam, from the height `y0` to `y1`. */
  beam: {
    draw(builder, f, { w, thick, y0, y1, colour }) {
      plaster(builder, () => builder.box(f, -w / 2, w / 2, y0, y1, -thick / 2, thick / 2, colour ? rgb(colour) : MILK, { back: true }))
    },
  },
  /** Round white openings for air in a ceiling. */
  vent: {
    draw(builder, f, { y }) {
      lathe(builder, f, [[0.001, y - 0.03], [0.055, y - 0.032], [0.06, y - 0.02], [0.075, y - 0.012], [0.105, y - 0.014], [0.115, y - 0.001]], [0, 0, 0], MILK, 28)
    },
  },
  /** A red door with fields and an oval sign. It stays closed. */
  redDoor: {
    draw(builder, f, { w = 0.86, h = 2.06 }) {
      for (const s of [-w / 2 - 0.045, w / 2 + 0.045]) box(builder, f, s, 0.09, 0, h + 0.09, 0, 0.045, DEEP_RED)
      box(builder, f, 0, w, h, h + 0.09, 0, 0.045, DEEP_RED)
      box(builder, f, 0, w - 0.006, 0.01, h - 0.004, 0.002, 0.018, RED)
      for (const [y0, y1] of [[0.14, 0.62], [0.74, 1.3], [1.42, h - 0.12]]) for (const s of [-w * 0.225, w * 0.225]) {
        box(builder, f, s, w * 0.36, y0, y1, 0.018, 0.022, DEEP_RED)
        box(builder, f, s, w * 0.36 - 0.05, y0 + 0.025, y1 - 0.025, 0.022, 0.03, RED)
      }
      oval(builder, f, [0, 1.62, 0.0315], 0.135, 0.085, BRASS)
      oval(builder, f, [0, 1.62, 0.0325], 0.127, 0.077, MILK)
      disc(builder, f, 0.022, 1.0, 1.006, BRASS, w / 2 - 0.07, 0.04)
      leg(builder, f, [w / 2 - 0.07, 1.03, 0.02], [w / 2 - 0.07, 1.03, 0.07], 0.009, BRASS)
      leg(builder, f, [w / 2 - 0.06, 1.03, 0.07], [w / 2 - 0.19, 1.03, 0.07], 0.01, BRASS)
    },
  },
  /** A white window on an inner wall, with a drawn view of a courtyard with snow in the evening. */
  courtWindow: {
    draw(builder, f, { w, h, y }) {
      const flat = (s0, s1, y0, y1, d, c) => box(builder, f, (s0 + s1) / 2, s1 - s0, y0, y1, d - 0.001, d, c)
      flat(-w / 2, w / 2, y, y + h, 0.003, NIGHT)
      flat(-w / 2, w / 2, y, y + h * 0.68, 0.005, YARD)
      flat(-w / 2, w / 2, y + h * 0.68, y + h * 0.73, 0.006, SNOW)
      flat(-w / 2, w / 2, y, y + h * 0.1, 0.006, SNOW)
      for (const [s, up, c] of [[-0.3, 0.32, WARM], [0.02, 0.32, NIGHT], [0.33, 0.32, WARM]]) {
        flat(w * s - 0.075, w * s + 0.075, y + h * up, y + h * (up + 0.2), 0.007, c)
        flat(w * s - 0.006, w * s + 0.006, y + h * up, y + h * (up + 0.2), 0.008, SNOW)
      }
      for (const s of [-w / 2 - 0.03, 0, w / 2 + 0.03]) box(builder, f, s, s ? 0.09 : 0.07, y - 0.05, y + h + 0.06, 0, 0.045, MILK)
      for (const up of [y - 0.015, y + h * 0.66, y + h + 0.02]) box(builder, f, 0, w, up - 0.035, up + 0.035, 0, 0.04, MILK)
      box(builder, f, 0, w + 0.26, y - 0.09, y - 0.05, 0, 0.17, MILK)
    },
  },
  /** A tall white menu between green leaves. */
  leafMenu: {
    draw(builder, f, { w, h, y, rows }) {
      box(builder, f, 0, w, y, y + h, 0.003, 0.012, MILK)
      const step = (h - 0.36) / rows.length
      rows.forEach((word, k) => word && write(builder, f, word, [-w * 0.27, y + h - 0.18 - (k + 1) * step, 0.0135], step * (k ? 0.72 : 1), w * 0.56))
      for (let k = 0; k < 26; k++) {
        const [side, isUp] = [k % 2 ? 1 : -1, k % 4 < 2]
        const along = Math.floor(k / 4) * 0.062
        const [s, up] = [side * (w / 2 - 0.045 - ((k * 3) % 5) * 0.012), isUp ? y + h - 0.05 - along : y + 0.05 + along]
        put(builder, f, new THREE.CircleGeometry(1, 10).scale(0.018, 0.05, 1).rotateZ(side * (isUp ? 0.7 : 2.3) + ((k * 5) % 7) * 0.12), [s, up, 0.0135 + (k % 5) * 0.0003], LEAF[k % 3])
      }
    },
  },
  /** A large poster in pale violet with the front of a house with columns. The drawing is our own. */
  housePoster: {
    draw(builder, f, { w, h, y }) {
      const flat = (s, wide, y0, y1, d, c) => box(builder, f, s, wide, y0, y1, d - 0.001, d, rgb(c))
      flat(0, w, y, y + h, 0.012, '#a89aa6')
      flat(0, w, y + h * 0.62, y + h, 0.0128, '#b9a7a9')
      flat(0, w, y, y + h * 0.17, 0.0128, '#8d8794')
      flat(0, w * 0.86, y + h * 0.17, y + h * 0.22, 0.0136, '#cfc7c4')
      for (let k = 0; k < 6; k++) {
        const s = (k - 2.5) * w * 0.145
        flat(s, w * 0.055, y + h * 0.22, y + h * 0.5, 0.0136, '#d8d0cb')
        flat(s + w * 0.02, w * 0.015, y + h * 0.22, y + h * 0.5, 0.0144, '#b3a9ac')
      }
      flat(0, w * 0.86, y + h * 0.5, y + h * 0.545, 0.0136, '#d8d0cb')
      builder.poly([[-w * 0.43, y + h * 0.545], [w * 0.43, y + h * 0.545], [0, y + h * 0.64]].map(([s, up]) => f.at(s, up, 0.0136)), [f.n[0], 0, f.n[1]], rgb('#cfc7c4'))
      write(builder, f, 'Tartu', [-w * 0.36, y + h * 0.83, 0.0145], h * 0.1, w * 0.72)
    },
  },
  /** A black board with words in chalk. */
  blackboard: {
    draw(builder, f, { w, h, y, rows }) {
      box(builder, f, 0, w, y, y + h, 0, 0.018, DARK_WOOD)
      box(builder, f, 0, w - 0.04, y + 0.02, y + h - 0.02, 0.018, 0.02, rgb('#17191a'))
      const step = (h - 0.14) / rows.length
      rows.forEach((word, k) => word && write(builder, f, word, [-w * 0.38, y + h - 0.07 - (k + 1) * step, 0.0215], step * 0.85, w * 0.76, CHALK))
    },
  },
  mirrorCabinet: {
    draw(builder, f) {
      if (placed(builder, f, 'mirrorCabinet')) return
      box(builder, f, 0, 0.74, 0, 0.455, 0.005, 0.295, DARK_WOOD)
      box(builder, f, 0, 0.7, 0.455, 2, 0.015, 0.13, DARK_WOOD)
      box(builder, f, 0, 0.46, 0.55, 1.8, 0.13, 0.132, STEEL)
      box(builder, f, 0, 0.72, 1.95, 2.15, 0.005, 0.2, DARK_WOOD)
    },
    collider: (f) => plot(f, 0.75, 0, 0.3),
    block: [0, 2.1],
  },
  /** A small shelf of carved wood with jars, and with cups on its hooks. */
  carvedShelf: {
    draw(builder, f, { y, w = 0.72 }) {
      if (placed(builder, f, 'carvedShelf', [0, y, 0])) return
      box(builder, f, 0, w, y - 0.24, y, 0, 0.02, OAK)
      box(builder, f, 0, w, y, y + 0.025, 0, 0.19, OAK)
    },
  },
  /** White hearts on strings. */
  hearts: {
    draw(builder, f, { y }) {
      for (const s of [-0.16, 0, 0.16]) {
        box(builder, f, s, 0.002, y + 0.03, y + 0.13, 0.012, 0.014, IRON)
        const heart = new THREE.Shape().moveTo(0, -0.045).bezierCurveTo(-0.075, 0.005, -0.045, 0.055, 0, 0.022).bezierCurveTo(0.045, 0.055, 0.075, 0.005, 0, -0.045)
        put(builder, f, new THREE.ExtrudeGeometry(heart, { depth: 0.006, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 2, curveSegments: 8 }), [s, y, 0.01], MILK)
      }
    },
  },
  /** A dark mat with ribs that lies in the way of the guests. */
  ribMat: {
    draw(builder, f, { w, long }) {
      box(builder, f, 0, w, 0.001, 0.009, -long / 2, long / 2, rgb('#1d1f21'), rgb('#26292b'))
      for (const s of [-w / 2 + 0.02, w / 2 - 0.02]) box(builder, f, s, 0.04, 0.001, 0.011, -long / 2, long / 2, IRON)
    },
  },
  /** A red fire bell and two small cameras on a beam. */
  alarm: {
    draw(builder, f, { y }) {
      const bell = new THREE.LatheGeometry([[0.001, 0.05], [0.04, 0.048], [0.066, 0.03], [0.072, 0]].reverse().map(([r, up]) => new THREE.Vector2(r, up)), 24).rotateX(Math.PI / 2)
      put(builder, f, bell, [0, y, 0.012], rgb('#a81c1c'))
      for (const s of [0.14, 0.25]) {
        box(builder, f, s, 0.035, y + 0.04, y + 0.085, 0, 0.04, MILK)
        box(builder, f, s, 0.05, y + 0.02, y + 0.07, 0.04, 0.13, MILK)
        lump(builder, f, [0.016, 0.016, 0.008], [s, y + 0.045, 0.131], IRON)
      }
    },
  },
}
