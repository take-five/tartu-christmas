import { rgb } from '../../geo/MeshBuilder.js'

// Colours are from street photos of 2024 and 2026.
export const ORANGE = rgb('#d27233')
export const BROWN = rgb('#5b3327')
export const DARK = rgb('#26252b')
export const RIBBED = rgb('#55575a')
export const GREY = rgb('#7f8488')
export const BEIGE = rgb('#a89c84')
export const PALE = rgb('#c4c9cc')
export const WHITE = rgb('#d9dcdd')
export const CONCRETE = rgb('#97958f')
export const STEEL = rgb('#3a4046')
export const WOOD = rgb('#5b3d2a')

/** Light of the letters. Values above 1 glow in the picture. */
export const LIGHT = {
  white: [1.7, 1.7, 1.6], yellow: [1.75, 1.05, 0.13], red: [1.35, 0.035, 0.035], green: [0.2, 1.4, 0.5], blue: [0.12, 0.3, 1.7], orange: [1.8, 0.45, 0.05], cyan: [0.2, 1.2, 1.7],
}
/** Lit boards behind letters. */
export const BOARD = { white: [0.6, 0.62, 0.62], red: [0.5, 0.015, 0.03], blue: [0.02, 0.07, 0.4], black: [0.02, 0.02, 0.026], yellow: [1.05, 0.72, 0.05] }
export const LAMP = '#ffdcae'
export const COOL = '#f2efe4'
