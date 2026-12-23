import * as THREE from 'three'
import { rgb } from '../../geo/MeshBuilder.js'
import { lit } from '../../light/LightField.js'
import { FADE, FAR } from '../../people/levels.js'
import { rng } from '../../random.js'

const SIZE = 128
const byte = (v) => Math.max(0, Math.min(255, Math.round(v)))
const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16))

/** Stripes from a list of [colour, width]. The list repeats around the skirt. */
const stripes = (list) => {
  const total = list.reduce((sum, [, w]) => sum + w, 0)
  return (x) => {
    let left = x * total
    return hex(list.find(([, w]) => (left -= w) < 0)?.[0] ?? list[0][0])
  }
}

const FLOWERS = [[0.25, 0.25], [0.75, 0.75]]
function apron(x, y) {
  for (const [fx, fy] of FLOWERS) {
    const [dx, dy] = [(x - fx) * 1, y - fy]
    const r = Math.hypot(dx, dy)
    if (r < 0.035) return hex('#c9a23a')
    if (r < 0.095 + 0.03 * Math.cos(Math.atan2(dy, dx) * 5)) return hex('#a03358')
    if (Math.abs(dx) < 0.012 && dy > 0 && dy < 0.23) return hex('#4d6b46')
    if (Math.hypot(Math.abs(dx) - 0.07, (dy - 0.16) * 1.6) < 0.045) return hex('#4d6b46')
  }
  if (Math.abs(x - 0.5) < 0.008 || x < 0.008 || x > 0.992) return hex('#b98aa0')
  return hex('#e6dfd0')
}

function belt(x, y) {
  if (y < 0.12 || y > 0.88) return hex(y < 0.06 || y > 0.94 ? '#8f1d22' : '#2c4a36')
  const [dx, dy] = [Math.abs(((x * 4) % 1) - 0.5) * 2, Math.abs(y - 0.5) * 2.4]
  const d = dx + dy
  return hex(d < 0.35 ? '#a3262a' : d < 0.7 ? '#e8e0cf' : d < 0.95 ? '#a3262a' : '#d8a13a')
}

/** The border of a woollen wrap. `y` is 0 at its edge. */
function border(x, y) {
  if (y > 0.9) return hex('#ddd6c6')
  const line = [[0.1, 0.2], [0.26, 0.3], [0.62, 0.66], [0.72, 0.8]].some(([a, b]) => y > a && y < b)
  if (line) return hex('#9c2329')
  if (y > 0.34 && y < 0.58) return hex(Math.abs(((x * 8) % 1) - 0.5) * 2 + Math.abs(y - 0.46) * 8.3 < 1 ? '#9c2329' : '#ddd6c6')
  return hex('#ddd6c6')
}

const fringe = (x) => [...hex('#d6cfbe'), Math.abs(((x * 16) % 1) - 0.5) < 0.27 ? 255 : 0]

const PATTERNS = {
  wool: () => [255, 255, 255],
  // The first skirt has the colours of the Tartu-Maarja skirt on rahvaroivad.ee. The others are guesses in the same manner.
  skirtBlue: stripes([['#1c2440', 5], ['#c4632c', 1.2], ['#1c2440', 1], ['#8f2430', 1.6], ['#1c2440', 3], ['#c9a042', 0.6], ['#2f5a44', 1.4], ['#c9a042', 0.6]]),
  skirtRed: stripes([['#7d1f27', 5], ['#e0d6c2', 0.6], ['#1f3b34', 2], ['#e0d6c2', 0.6], ['#7d1f27', 2], ['#cf8a2e', 0.8], ['#26262e', 1.6], ['#cf8a2e', 0.8]]),
  skirtGreen: stripes([['#274a3a', 4], ['#a8322f', 1.4], ['#d8c79c', 0.6], ['#a8322f', 1.4], ['#274a3a', 1.4], ['#20243a', 2.4], ['#7ba0a0', 0.7], ['#20243a', 1]]),
  apron,
  belt,
  border,
  fringe,
}
const NAMES = Object.keys(PATTERNS)
/** The number of a pattern for the third part of a motif. */
export const layer = (name) => NAMES.indexOf(name)

function patternTexture() {
  const data = new Uint8Array(SIZE * SIZE * 4 * NAMES.length)
  const random = rng(31)
  let i = 0
  for (const name of NAMES) for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
    const [r, g, b, a = 255] = PATTERNS[name]((x + 0.5) / SIZE, (y + 0.5) / SIZE)
    // The threads of the cloth.
    const thread = 0.86 + 0.1 * random() + ((x >> 1) + (y >> 1)) % 2 * 0.06
    for (const v of [r * thread, g * thread, b * thread, a]) data[i++] = byte(v)
  }
  const texture = new THREE.DataArrayTexture(data, SIZE, SIZE, NAMES.length)
  return Object.assign(texture, { colorSpace: THREE.SRGBColorSpace, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, anisotropy: 4, needsUpdate: true })
}

/** One material for all clothes and things of the scenes. `motif` is a place in a pattern and the number of the pattern. */
export function clothMaterial(field) {
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, side: THREE.DoubleSide, alphaTest: 0.35, alphaToCoverage: true })
  return lit(material, field, {
    vertexPars: 'attribute vec3 motif;\nattribute float shine;\nvarying vec3 vMotif;\nvarying float vShine;',
    vertex: 'vMotif = motif; vShine = shine;',
    pars: 'uniform highp sampler2DArray patterns;\nvarying vec3 vMotif;\nvarying float vShine;',
    surface: /* glsl */ `
      vec4 cloth = texture( patterns, vec3( vMotif.xy, floor( vMotif.z + 0.5 ) ) );
      diffuseColor *= cloth;
      roughnessFactor = mix( roughnessFactor, 0.3, vShine );
      metalnessFactor = max( metalnessFactor, ( vShine - 0.6 ) * 1.5 );
      diffuseColor.a *= 1.0 - smoothstep( ${FADE}.0, ${FAR - 4}.0, distance( vWPos, cameraPosition ) );
    `,
    uniforms: { patterns: { value: patternTexture() } },
  })
}

export const colour = (value) => (typeof value === 'string' ? rgb(value) : value)
