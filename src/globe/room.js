import * as THREE from 'three'
import { rng } from '../random.js'

const [WIDTH, HEIGHT] = [4096, 2048]
const LIGHTS = ['#ffc25a', '#ff6f5c', '#ffe3a0', '#7cc7ff', '#ff9a4c', '#a6f09a']

/**
 * A picture of the giant living room around the globe, painted once at the start. Angles are in degrees: 0 is north, 90 is east, and
 * the second number is the height above the horizon. The window is in the west, behind Toome hill.
 */
export function paintRoom() {
  const canvas = Object.assign(document.createElement('canvas'), { width: WIDTH, height: HEIGHT })
  const c = canvas.getContext('2d')
  const random = rng(4)
  const X = (a) => ((a + 180) / 360) * WIDTH
  const Y = (e) => ((90 - e) / 180) * HEIGHT
  const D = WIDTH / 360
  const path = (points) => { c.beginPath(); points.forEach(([a, e]) => c.lineTo(X(a), Y(e))); c.closePath() }
  const fill = (style, points) => { c.fillStyle = style; path(points); c.fill() }
  const block = (style, a0, a1, e0, e1) => { c.fillStyle = style; c.fillRect(X(a0), Y(e1), (a1 - a0) * D, (e1 - e0) * D) }
  const down = (e0, e1, ...stops) => { const g = c.createLinearGradient(0, Y(e0), 0, Y(e1)); stops.forEach((s, k) => g.addColorStop(k / (stops.length - 1), s)); return g }
  const across = (a0, a1, ...stops) => { const g = c.createLinearGradient(X(a0), 0, X(a1), 0); stops.forEach((s, k) => g.addColorStop(k / (stops.length - 1), s)); return g }
  const line = (style, width, points) => { c.strokeStyle = style; c.lineWidth = width * D; c.lineCap = 'round'; c.beginPath(); points.forEach(([a, e]) => c.lineTo(X(a), Y(e))); c.stroke() }
  const shine = (a, e, size, colour, strength) => {
    const g = c.createRadialGradient(X(a), Y(e), 0, X(a), Y(e), size * D)
    g.addColorStop(0, colour + strength)
    g.addColorStop(1, colour + '00')
    c.fillStyle = g
    c.fillRect(X(a) - size * D, Y(e) - size * D, size * 2 * D, size * 2 * D)
  }
  /** A board with a light edge above and a dark one below. */
  const board = (a0, a1, e0, e1, colour = '#6b3d3a') => {
    block(colour, a0, a1, e0, e1)
    block('#ffffff2a', a0, a1, e1 - 0.35, e1)
    block('#1a0a2466', a0, a1, e0, e0 + 0.35)
  }

  // The wall: paper with stripes and small stars, and a ceiling with beams.
  block(down(90, -8, '#3a2f5c', '#5a4683', '#8a6294', '#a8708c'), -180, 180, -90, 90)
  for (let a = -180; a < 180; a += 6) block('#ffffff0a', a, a + 3, -8, 70)
  for (let a = -177, k = 0; a < 180; a += 6, k++) for (let e = (k % 2) * 4; e < 68; e += 8) {
    c.fillStyle = '#ffe0c826'
    c.save()
    c.translate(X(a + 1.5), Y(e))
    c.beginPath()
    for (let i = 0; i < 8; i++) c.lineTo(Math.cos((i * Math.PI) / 4) * D * (i % 2 ? 0.25 : 0.8), Math.sin((i * Math.PI) / 4) * D * (i % 2 ? 0.25 : 0.8))
    c.fill()
    c.restore()
  }
  board(-180, 180, 68, 71, '#70507e')
  for (let a = -180; a < 180; a += 24) fill('#4a3560', [[a, 71], [a + 5, 71], [a + 8, 90], [a - 3, 90]])

  // The window with the winter evening outside.
  const [w0, w1, low, high] = [-150, -72, 4, 62]
  shine(-111, 34, 88, '#ffb7d8', '78')
  board(w0 - 5, w1 + 5, low - 5, high + 5, '#7a4a52')
  block(down(high, low, '#6d7be0', '#a99cf0', '#f3b6dc', '#ffd9c0'), w0, w1, low, high)
  for (let k = 0; k < 26; k++) { const a = random.range(w0, w1); const e = random.range(24, 58); shine(a, e, random.range(6, 13), '#ffffff', '1c') }
  const hill = (base, size, colour, step) => fill(colour, [[w0, low], ...Array.from({ length: 40 }, (_, i) => [w0 + ((w1 - w0) * i) / 39, base + size * Math.sin(i * step) + size * 0.4 * Math.sin(i * step * 2.7)]), [w1, low]])
  hill(17, 3, '#b9a4e4', 0.21)
  hill(12, 2.4, '#d9c6f0', 0.35)
  for (let k = 0; k < 30; k++) {
    const [a, e, h] = [random.range(w0 + 2, w1 - 2), random.range(8, 12), random.range(5, 11)]
    for (let i = 0; i < 5; i++) {
      const [half, foot] = [h * 0.24 * (1 - i * 0.17), e + h * i * 0.17]
      fill(i % 2 ? '#8a86cc' : '#736eb8', [[a - half, foot], [a, foot - h * 0.03], [a + half, foot], [a, foot + h * 0.34]])
    }
  }
  hill(8, 1.4, '#f4e2f4', 0.27)
  for (const a of [-124, -98]) board(a - 1.2, a + 1.2, low, high, '#8b5a5c')
  for (const e of [24, 43]) board(w0, w1, e - 1, e + 1, '#8b5a5c')
  // Frost in the corners of the panes, and snow on their lower bars.
  for (const a0 of [w0, -122.8, -96.8]) for (const e0 of [low, 25, 44]) {
    fill('#ffffffd0', [[a0, e0], [a0 + 24, e0], [a0 + 21, e0 + 1], [a0 + 14, e0 + 1.5], [a0 + 7, e0 + 1.3], [a0 + 2, e0 + 2.8]])
    shine(a0 + 2, e0 + 2, 9, '#ffffff', '88')
  }
  board(w0 - 9, w1 + 9, low - 7, low - 4, '#e7d6ea')
  // Curtains with folds, tied at the side.
  for (const [a0, side] of [[w0 - 15, 1], [w1 + 15, -1]]) for (let k = 0; k < 9; k++) {
    const at = (t, pull) => a0 + side * t * 2.9 * pull
    const [p, q] = [at(k, 1), at(k + 1, 1)]
    fill(across(Math.min(p, q), Math.max(p, q), '#7c2342', '#d0566e', '#8d2a48'), [[at(k, 1), 69], [at(k + 1, 1), 69], [at(k + 1, 0.86), 46], [at(k + 1, 0.42), 25], [at(k + 1, 0.62), 6], [at(k + 1, 0.7), -9], [at(k, 0.7), -9], [at(k, 0.62), 6], [at(k, 0.42), 25], [at(k, 0.86), 46]])
  }
  for (const [a0, a1] of [[w0 - 15, w0 - 3], [w1 + 3, w1 + 15]]) { board(a0, a1, 23.5, 26.5, '#e0ae5a') }
  board(w0 - 20, w1 + 20, 68, 71, '#c99350')

  // The Christmas tree of the family.
  const T = -36
  shine(T, 30, 46, '#ffb25a', '66')
  for (let tier = 0; tier < 11; tier++) {
    const [foot, half] = [-6 + tier * 6.3, 27 * (1 - tier / 11.6)]
    for (let k = 0; k < 60; k++) {
      const s = random.range(-1, 1)
      const [a, e] = [T + s * half, foot + (1 - Math.abs(s)) * 5 + random.range(-1.5, 2.5)]
      line(random.pick(['#1f5a50', '#2b7460', '#174840', '#3b8a6c']), random.range(0.5, 1.1), [[a * 0.55 + T * 0.45, e + 6], [a, e]])
    }
    for (let k = 0; k <= 24; k++) {
      const s = k / 12 - 1
      shine(T + s * half * 0.95, foot + 3 - (1 - s * s) * 3.4 + 2, 1.5, random.pick(LIGHTS), 'ff')
    }
  }
  for (let k = 0; k < 46; k++) {
    const e = random.range(-3, 52)
    const [a, r] = [T + random.range(-0.85, 0.85) * 26 * (1 - (e + 6) / 72), random.range(1.1, 2.1)]
    const colour = random.pick(['#c8324a', '#e0a63e', '#5a78d8', '#d8dcf0', '#a04ab0'])
    c.fillStyle = colour
    c.beginPath()
    c.arc(X(a), Y(e), r * D, 0, 7)
    c.fill()
    shine(a - r * 0.35, e + r * 0.35, r * 0.6, '#ffffff', 'e0')
    shine(a + r * 0.3, e - r * 0.4, r * 0.8, '#200a40', '70')
  }
  fill('#ffe9a8', Array.from({ length: 10 }, (_, i) => [T + Math.sin((i * Math.PI) / 5) * (i % 2 ? 1.7 : 4), 66 + Math.cos((i * Math.PI) / 5) * (i % 2 ? 1.7 : 4)]))
  shine(T, 66, 14, '#ffe2a0', 'aa')

  // The fireplace with a garland and stockings.
  const F = 30
  shine(F, 10, 52, '#ff8a3c', '88')
  for (let e = -8, row = 0; e < 36; e += 3, row++) for (let a = F - 24 + (row % 2) * 2.5; a < F + 24; a += 5) board(a, a + 4.7, e, e + 2.7, random.pick(['#a85a56', '#94504e', '#b8685c', '#8a4a50']))
  fill(down(24, -8, '#3a1420', '#b8421c', '#ffb040'), [[F - 13, -8], [F - 13, 15], [F - 8, 22], [F, 24.5], [F + 8, 22], [F + 13, 15], [F + 13, -8]])
  for (let k = 0; k < 9; k++) { const a = F - 9 + k * 2.2; fill(random.pick(['#ffd870', '#ff9a34', '#ffc04c']), [[a - 2, -6], [a - 1.6, 3], [a + random.range(-1, 1), random.range(8, 17)], [a + 1.5, 3], [a + 2, -6]]) }
  board(F - 28, F + 28, 36, 40, '#7c4a48')
  for (let k = 0; k < 5; k++) {
    const a = F - 20 + k * 10
    const colour = ['#c43a48', '#3f7a68', '#d8a84c', '#5a68b8', '#b8485e'][k]
    fill(colour, [[a - 1.8, 36], [a + 1.8, 36], [a + 1.8, 28], [a + 4.4, 26], [a + 4, 24], [a - 0.6, 24.4], [a - 1.8, 27]])
    block('#f6eaf4', a - 2.2, a + 2.2, 34, 36.4)
  }
  for (let k = 0; k < 70; k++) { const a = F - 28 + k * 0.8; const e = 40 - 3 * Math.abs(Math.sin((k / 70) * Math.PI * 4)); line('#2b7460', 0.8, [[a, e], [a + random.range(-1.6, 1.6), e - 1.8]]); if (k % 4 === 0) shine(a, e - 0.6, 1.4, LIGHTS[k % 6], 'ff') }
  // A picture of the town above the fire.
  board(F - 14, F + 14, 44, 64, '#d8a24e')
  block(down(62, 46, '#8a9ae8', '#f0bcd8'), F - 12, F + 12, 46, 62)
  fill('#b0525c', [[F - 7, 46], [F - 7, 53], [F, 57], [F + 7, 53], [F + 7, 46]])
  fill('#6c4a80', [[F - 1.4, 55], [F - 1.4, 59], [F, 61.5], [F + 1.4, 59], [F + 1.4, 55]])

  // The shelf with books.
  block('#4e2c40', 66, 122, -8, 66)
  for (let shelf = 0; shelf < 5; shelf++) {
    const e = -6 + shelf * 14
    for (let a = 68; a < 118;) {
      const [w, h] = [random.range(1.6, 3.6), random.range(8, 11.6)]
      const colour = random.pick(['#a8434c', '#d8a860', '#4a7f88', '#7a5090', '#e2cfae', '#587a58', '#4c5ca0'])
      block(across(a, a + w, '#00000040', '#ffffff38', '#00000050'), a, a + w, e, e + h)
      c.globalCompositeOperation = 'destination-over'
      c.globalCompositeOperation = 'source-over'
      block(colour + 'c8', a, a + w - 0.15, e, e + h)
      block('#ffffff30', a + 0.25, a + 0.6, e, e + h)
      for (const y of [0.16, 0.8]) block('#f6d890a0', a, a + w - 0.15, e + h * y, e + h * y + 0.4)
      a += w + (random() < 0.08 ? 2.5 : 0)
    }
    board(66, 122, e - 2, e, '#7c4a4a')
  }
  board(64, 67, -8, 68, '#7c4a4a')
  board(121, 124, -8, 68, '#7c4a4a')

  // An armchair below a lamp.
  shine(150, 42, 46, '#ffb060', 'a0')
  fill(across(134, 170, '#3c6a78', '#5c98a0', '#3a6072'), [[134, -8], [134, 12], [139, 14], [140, 30], [146, 36], [158, 36], [164, 30], [165, 14], [170, 12], [170, -8]])
  for (const [a, e] of [[146, 28], [152, 28], [158, 28], [149, 21], [155, 21]]) shine(a, e, 1.4, '#183848', 'c0')
  line('#3a2030', 0.9, [[174, -8], [174, 40]])
  fill(down(56, 38, '#fff0c4', '#ffc070'), [[162, 38], [186, 38], [181, 56], [167, 56]])
  fill(down(56, 38, '#fff0c4', '#ffc070'), [[-198, 38], [-174, 38], [-179, 56], [-193, 56]])

  // The table on which the globe stands, with its cloth.
  block(down(-8, -90, '#c08a9c', '#7a4a78', '#3a2458'), -180, 180, -90, -8)

  // A little softer than the town, because the room is far behind the glass.
  const small = Object.assign(document.createElement('canvas'), { width: WIDTH / 2, height: HEIGHT / 2 })
  small.getContext('2d').drawImage(canvas, 0, 0, WIDTH / 2, HEIGHT / 2)
  const texture = new THREE.CanvasTexture(small)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.wrapS = THREE.RepeatWrapping
  // The two ends of the picture meet in the south, and small levels would show a line there.
  Object.assign(texture, { generateMipmaps: false, minFilter: THREE.LinearFilter })
  return texture
}
