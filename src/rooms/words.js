import * as THREE from 'three'
import { rgb } from '../geo/MeshBuilder.js'
import { COVER } from './covers.js'

/** The words of the menu and of the cards beside the pastries, all read in photos of Cruffin. */
const MENU = ['espresso', 'macchiato', 'cappuccino', 'latte', 'flat white', 'americano', 'espresso tonic', 'jäälatte', 'matcha latte', 'chai latte', 'dirty chai latte', 'kuum šokolaad', 'tee', 'mahl']
const CARDS = ['Croissant', 'Itaalia ahvileib', 'Kardemonisai', 'Moonirull', 'Kaneelirull', 'Šokolaadisai', 'Mandli-šokolaadi croissant', 'Cruffin']
const WORDS = [...MENU, ...CARDS]
/** One byte for each pixel: 0.2 MB, and 0.26 MB with its smaller copies. */
const SHEET = { width: 512, height: 384, w: 256, h: 32 }
/** The cell of a word is this many times as wide as it is high. */
const LONG = SHEET.w / SHEET.h
const LETTERS = ['bold 23px Georgia, serif', '22px "Avenir Next", Futura, Helvetica, sans-serif']

const cellOf = (word) => {
  const i = WORDS.indexOf(word)
  if (i < 0) throw new Error(`The sheet of words has no "${word}"`)
  return [(i % 2) * SHEET.w, Math.floor(i / 2) * SHEET.h]
}

/** A word in black on a wall or a card of the colour `paper`. `s` is the place of its left end for the reader, and it is `h` high. */
export function write(builder, f, word, [s, y, d], h, paper) {
  const [x, top] = cellOf(word)
  const [u0, u1] = [x, x + SHEET.w].map((v) => v / SHEET.width)
  const [v0, v1] = [top + SHEET.h, top].map((v) => 1 - v / SHEET.height)
  const w = h * LONG
  const place = builder.surface
  builder.surface = COVER.words
  builder.poly([f.at(s, y, d), f.at(s + w, y, d), f.at(s + w, y + h, d), f.at(s, y + h, d)], [f.n[0], 0, f.n[1]], rgb(paper), [[u0, v0], [u1, v0], [u1, v1], [u0, v1]])
  builder.surface = place
}

let made = null
/** The picture of all words. The rooms share it. */
export function wordSheet() {
  if (made) return made
  const { width, height } = SHEET
  const context = Object.assign(document.createElement('canvas'), { width, height }).getContext('2d', { willReadFrequently: true })
  context.fillStyle = '#fff'
  for (const word of WORDS) {
    const [x, y] = cellOf(word)
    context.font = LETTERS[MENU.includes(word) ? 0 : 1]
    context.fillText(word, x + 6, y + 23, SHEET.w - 12)
  }
  const { data } = context.getImageData(0, 0, width, height)
  const ink = new Uint8Array(width * height)
  // The first row of a data texture is at the bottom.
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) ink[(height - 1 - y) * width + x] = data[(y * width + x) * 4 + 3]
  made = new THREE.DataTexture(ink, width, height, THREE.RedFormat)
  return Object.assign(made, { magFilter: THREE.LinearFilter, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true, anisotropy: 4, needsUpdate: true })
}
