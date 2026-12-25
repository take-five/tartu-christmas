import { rgb } from '../../geo/MeshBuilder.js'

// Colours are from street photos of 2024 and 2026.
export const ORANGE = rgb('#b2602c')
export const BROWN = rgb('#4a2b22')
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
  white: [1.7, 1.7, 1.6], yellow: [2.3, 1.45, 0.2], red: [2.3, 0.12, 0.1], green: [0.2, 1.4, 0.5], blue: [0.12, 0.3, 1.7], orange: [2.2, 0.75, 0.1], cyan: [0.2, 1.2, 1.7],
}
/** Lit boards behind letters. */
export const BOARD = { white: [0.85, 0.87, 0.86], red: [0.75, 0.03, 0.05], blue: [0.02, 0.07, 0.4], black: [0.02, 0.02, 0.026], yellow: [1.05, 0.72, 0.05] }
export const LAMP = '#ffdcae'
export const COOL = '#f2efe4'
