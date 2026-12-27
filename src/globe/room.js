import * as THREE from 'three'
import { rng } from '../random.js'

const [WIDTH, HEIGHT] = [2048, 1024]
const LIGHTS = ['#ffb648', '#ff5a48', '#ffd98a', '#58b8ff', '#ff8a3c', '#7ddc7a']

/** A picture of the living room around the globe, as far as an eye in the globe can see it: large soft forms and round spots of light. */
export function paintRoom() {
  const canvas = Object.assign(document.createElement('canvas'), { width: WIDTH, height: HEIGHT })
  const c = canvas.getContext('2d')
  // Degrees to pixels: 0 is north and 90 is east, and the second number is the height above the horizon.
  const X = (a) => ((a + 180) / 360) * WIDTH
  const Y = (e) => ((90 - e) / 180) * HEIGHT
  const fill = (style, points) => {
    c.fillStyle = style
    c.beginPath()
    points.forEach(([a, e]) => c.lineTo(X(a), Y(e)))
    c.fill()
  }
  const block = (style, a0, a1, e0, e1) => fill(style, [[a0, e0], [a1, e0], [a1, e1], [a0, e1]])
  const fade = (e0, e1, ...stops) => {
    const g = c.createLinearGradient(0, Y(e0), 0, Y(e1))
    stops.forEach((s, k) => g.addColorStop(k / (stops.length - 1), s))
    return g
  }
  const shine = (a, e, size, colour, strength) => {
    const g = c.createRadialGradient(X(a), Y(e), 0, X(a), Y(e), (size / 360) * WIDTH)
    g.addColorStop(0, colour + strength)
    g.addColorStop(1, colour + '00')
    c.fillStyle = g
    c.fillRect(0, 0, WIDTH, HEIGHT)
  }

  block(fade(90, -5, '#120d18', '#2a1a20', '#654036'), -180, 180, 90, -5)
  // The table on which the globe stands.
  block(fade(-5, -90, '#8a5230', '#3a1f16', '#1f1210'), -180, 180, -5, -90)
  shine(20, 8, 70, '#e08a4a', '38')
  // The window with the evening outside, behind the town hall.
  block('#3a2019', -19, 33, 5, 54)
  block(fade(51, 8, '#243f86', '#4d74bd', '#a9bce6'), -16, 30, 8, 51)
  fill('#5f78b0', [[-16, 8], [-16, 16], [-7, 21], [6, 15], [18, 20], [30, 14], [30, 8]])
  for (const a of [-1, 15]) block('#3a2019', a - 1, a + 1, 8, 51)
  block('#3a2019', -16, 30, 33, 35.4)
  block('#dfe6f6', -17, 31, 5, 8.5)
  // Curtains with folds.
  for (const [a0, side] of [[-29, 1], [43, -1]]) for (let k = 0; k < 6; k++) {
    const at = (t) => a0 + side * t * 2.6
    fill(fade(58, -4, ...(k % 2 ? ['#3a141d', '#5c2028', '#34111a'] : ['#6a2630', '#9a4040', '#5a1d28'])), [[at(k), 58], [at(k + 1), 58], [at((k + 1) * 0.7), 26], [at((k + 1) * 0.9), -4], [at(k * 0.9), -4], [at(k * 0.7), 26]])
  }
  block('#2c1712', -33, 47, 56, 59)
  // The Christmas tree of the family.
  for (const [e, half, top] of [[-2, 23, 26], [14, 18, 40], [29, 12, 54], [43, 7, 66]]) fill(fade(top, e, '#1f4636', '#0d2a22'), [[-54 - half, e], [-54 + half, e], [-54, top]])
  // Two pictures on the wall.
  for (const [a, e, w] of [[-94, 40, 6], [-108, 34, 5]]) {
    block('#c9964e', a - w, a + w, e - 8, e + 8)
    block('#4a5a6a', a - w + 1.4, a + w - 1.4, e - 6.2, e + 6.2)
  }
  // A lamp with a shade, and its light on the wall.
  shine(82, 34, 42, '#ff9a42', '88')
  fill(fade(46, 24, '#ffe0a0', '#ffb457'), [[70, 24], [94, 24], [89, 46], [75, 46]])
  block('#2c1a16', 81, 83, -5, 24)
  // A mug on the table.
  block(fade(24, -8, '#d8473f', '#8c2426'), 102, 118, -8, 22)
  block('#f4e3cf', 102, 118, 16, 22)
  // An armchair, the fire and the shelf with books.
  shine(180, 8, 60, '#e8743a', '80')
  shine(-180, 8, 60, '#e8743a', '80')
  for (const [a0, a1] of [[164, 180], [-180, -164]]) block(fade(24, -3, '#5a1c10', '#ff8a30', '#ffd27a'), a0, a1, -3, 22)
  fill('#3d5a58', [[124, -5], [124, 18], [130, 40], [148, 42], [154, 18], [154, -5]])
  block('#3a2018', -158, -104, -5, 60)
  const random = rng(4)
  for (let shelf = 0; shelf < 4; shelf++) for (let a = -156; a < -107; a += 3) block(random.pick(['#8f3a34', '#c79a55', '#3f6a6a', '#6a4a72', '#d9c39a', '#50643c']), a, a + 2.4, shelf * 15, shelf * 15 + random.range(8, 12))

  soften(canvas, c)
  // Lamps out of focus become round spots with a clear edge.
  const spot = (a, e, size, colour, strength) => {
    const r = (size / 360) * WIDTH
    // Close to the zenith the picture is wide, so the spot must be wide too.
    const wide = r / Math.cos((e * Math.PI) / 180)
    c.save()
    c.translate(X(a), Y(e))
    c.scale(wide / r, 1)
    const g = c.createRadialGradient(0, 0, 0, 0, 0, r)
    for (const [at, k] of [[0, 0.5], [0.65, 0.7], [0.82, 0.9], [1, 0]]) g.addColorStop(at, colour + Math.round(255 * strength * k).toString(16).padStart(2, '0'))
    c.fillStyle = g
    c.fillRect(-r, -r, r * 2, r * 2)
    c.restore()
  }
  c.globalCompositeOperation = 'lighter'
  for (let k = 0; k < 85; k++) {
    const e = 60 * (1 - Math.sqrt(random()))
    spot(-54 + random.range(-1, 1) * (21 - e * 0.33), e, random.range(0.8, 1.7), random.pick(LIGHTS), random.range(0.4, 0.85))
  }
  spot(-54, 67, 2.8, '#ffe39a', 0.9)
  for (let k = 0; k < 22; k++) spot(-30 + k * 3.5, 57 - Math.sin((k / 21) * Math.PI * 3) ** 2 * 7, 1.5, LIGHTS[k % 3], 0.65)
  for (let k = 0; k < 16; k++) spot(158 + k * 2.9 - (k > 7 ? 360 : 0), 28 - Math.sin((k / 15) * Math.PI) * 4, 1.4, LIGHTS[k % 5], 0.6)

  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.wrapS = THREE.RepeatWrapping
  // The two ends of the picture meet in the south, and small levels would show a line there.
  texture.generateMipmaps = false
  texture.minFilter = THREE.LinearFilter
  return texture
}

/** Makes the picture small and large again, because not every browser has a filter for it. */
function soften(canvas, c) {
  const sizes = [2, 4, 8].map((k) => Object.assign(document.createElement('canvas'), { width: WIDTH / k, height: HEIGHT / k }))
  const chain = [canvas, ...sizes, ...sizes.toReversed().slice(1), canvas]
  for (let k = 1; k < chain.length; k++) {
    const to = chain[k].getContext('2d')
    to.imageSmoothingQuality = 'high'
    to.drawImage(chain[k - 1], 0, 0, chain[k].width, chain[k].height)
  }
  return c
}
