import * as THREE from 'three'
import { rng } from '../../random.js'
import { coverageMips } from '../../render/coverageMips.js'
import { breath } from '../../render/loading.js'
import { LIP, ROW, ROWS } from './shape.js'

const [W, H] = [1024, 512]

function stroke(c, colour, width, points) {
  c.strokeStyle = colour
  c.lineWidth = width
  c.beginPath()
  c.moveTo(...points[0])
  for (const p of points.slice(1)) c.lineTo(...p)
  c.stroke()
}

/** A twig with needles on both sides. */
function twig(c, random, [x0, y0], [x1, y1], reach) {
  const length = Math.hypot(x1 - x0, y1 - y0)
  const angle = Math.atan2(y1 - y0, x1 - x0)
  const tone = random.range(0.55, 1.2)
  stroke(c, '#2a2019', 2.4, [[x0, y0], [x1, y1]])
  for (let s = 0; s < length + 3; s += 2.2) {
    const [x, y] = [x0 + Math.cos(angle) * s, y0 + Math.sin(angle) * s]
    for (const side of [-1, 1]) {
      const a = angle + side * random.range(0.4, 1.05)
      const r = reach * random.range(0.7, 1.15)
      const g = tone * random.range(56, 104)
      stroke(c, `rgb(${g * 0.62},${g},${g * 0.8})`, random.range(1.3, 2.3), [[x, y], [x + Math.cos(a) * r, y + Math.sin(a) * r]])
    }
  }
}

/** A frond from above, with its stem along x. Returns the twigs, because the snow lies on them. */
function frond(c, random) {
  const twigs = []
  const grow = (from, to, reach) => {
    twigs.push([from, to])
    twig(c, random, from, to, reach)
  }
  const middle = H / 2
  for (let x = 10; x < W - 50; x += random.range(17, 36)) {
    const t = x / W
    const spread = Math.min(1, 0.45 + t * 2.2) * (1 - t ** 2.6) * H * 0.47
    for (const side of [-1, 1]) {
      const reach = spread * random.range(0.5, 1)
      const lean = random.range(0.45, 1.1)
      const end = [Math.min(W - 14, x + reach * lean), middle + side * reach]
      const n = Math.floor(reach / 22)
      for (let k = 1; k < n; k++) {
        const s = k / n
        const from = [x + (end[0] - x) * s, middle + (end[1] - middle) * s]
        const l = (1 - s) * 40 + 24
        const a = Math.atan2(side, lean)
        for (const turn of [-0.75, 0.75]) {
          const to = [from[0] + Math.cos(a + turn) * l, from[1] + Math.sin(a + turn) * l]
          if (Math.abs(to[1] - middle) < H / 2 - 14 && to[0] < W - 12) grow(from, to, 9)
        }
      }
      grow([x, middle], end, 11)
    }
  }
  grow([0, middle], [W - 14, middle], 13)
  return twigs
}

/** Snow in lumps along the twigs. The tips of the needles stay free. */
function snow(c, random, twigs) {
  const lumps = []
  for (const [[x0, y0], [x1, y1]] of twigs) {
    const length = Math.hypot(x1 - x0, y1 - y0)
    const load = random()
    if (load < 0.2) continue
    for (let s = random.range(0, 8); s < length * 0.93; s += 6) {
      const t = s / length
      lumps.push([x0 + (x1 - x0) * t + random.range(-3, 3), y0 + (y1 - y0) * t + random.range(-3, 3), random.range(4, 11) * (1 - t * 0.45) * (0.6 + load * 0.7)])
    }
  }
  const dots = (colour, dx, dy, k) => {
    c.fillStyle = colour
    for (const [x, y, r] of lumps) {
      c.beginPath()
      c.arc(x + dx * r, y + dy * r, r * k, 0, 7)
      c.fill()
    }
  }
  dots('#8d9ab0', 0.12, 0.16, 1)
  dots('#b9c4d6', 0, 0, 0.88)
  dots('#d9e0ec', -0.14, -0.16, 0.6)
}

/** Twigs that hang from the stem, seen from the side. The stem is at the top. */
function hanging(c, random) {
  const top = H * LIP
  for (let x = 14; x < W - 14; x += random.range(14, 28)) {
    const t = x / W
    const long = Math.min(1, 0.5 + t * 2) * (1 - 0.75 * t ** 3)
    const length = (H - 26) * long * random.range(0.25, 1)
    const sway = random.range(-26, 34)
    const at = (s) => [x + sway * s * s, top + (length - top) * s]
    for (let s = 0; s < 4; s++) twig(c, random, at(s / 4), at((s + 1) / 4), 12)
    for (let y = top + 20; y < length * 0.85; y += 27) {
      const side = random() < 0.5 ? -1 : 1
      const from = at((y - top) / (length - top))
      const to = [from[0] + side * random.range(12, 26), from[1] + random.range(22, 40)]
      if (to[0] > 12 && to[0] < W - 12 && to[1] < H - 14) twig(c, random, from, to, 9)
    }
  }
  // Heaps of different height on the stem, thinner towards the tip.
  const ridge = Array.from({ length: 7 }, (_, i) => [[i * 146 + random.range(-20, 20), top], [i * 146 + random.range(60, 150), top]])
  for (const shift of [13, 23, 34]) snow(c, random, ridge.map(([a, b]) => [[a[0] + shift, a[1] - shift], [b[0] - shift * 1.5, b[1] - shift]]))
}

function paint() {
  const canvas = Object.assign(document.createElement('canvas'), { width: W, height: H * ROWS })
  const c = canvas.getContext('2d', { willReadFrequently: true })
  c.lineCap = 'round'
  const row = (index, draw) => {
    c.save()
    c.beginPath()
    c.rect(0, index * H, W, H)
    c.clip()
    c.translate(0, index * H)
    const result = draw(c, rng(17))
    c.restore()
    return result
  }
  const twigs = row(ROW.needles, frond)
  row(ROW.snowy, frond)
  row(ROW.snowy, (_, random) => snow(c, random, twigs))
  row(ROW.hanging, hanging)
  return c.getImageData(0, 0, W, H * ROWS)
}

export async function createSpruceTexture() {
  const painted = paint()
  await breath()
  const mipmaps = coverageMips(painted, ROWS)
  const texture = new THREE.DataTexture(mipmaps[0].data, W, H * ROWS)
  Object.assign(texture, { mipmaps, colorSpace: THREE.SRGBColorSpace, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, anisotropy: 4 })
  texture.needsUpdate = true
  return texture
}
