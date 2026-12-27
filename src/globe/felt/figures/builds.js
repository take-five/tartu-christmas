/**
 * The sizes of the figures from Blender, by the number of the person whose skeleton they use. The fields are those of BUILDS in proportions.js.
 * tools/globe/figures reads them too. Build the figure again after a change of a size.
 * `dyes` maps a slot of kit.py to four colours. The first one is the colour in the picture, and copies have the others. `hats` and `necks`
 * are the first and the end of the hats and scarves that copies choose from. Somebody in an apron has number 0,
 * and `hasApron` tells that the figure wears one behind the counter of a stall.
 */
export const FIGURES = {
  /** The hedgehog who bakes: a barrel on short legs. */
  m6: { hasApron: true, hats: [1, 2], necks: [0, 2], dyes: { coat: ['#3d6f78', '#8a4a3c', '#6d7a45', '#5a4f7c'], hat: ['#c9803a', '#8a3440', '#3f6f8a', '#5f7a48'], fur: ['#ffffff', '#c8a890', '#a8a8b0', '#ffd0a0'] }, hip: [0.13, 0.4], shoulder: [0.255, 0.86], head: 0.95, skull: 1.16, crown: 1.44, arm: 0.76, girth: [[0, 0.36, 0.36], [0.25, 0.4, 0.4], [0.48, 0.41, 0.43], [0.7, 0.35, 0.36], [0.86, 0.26, 0.26], [0.95, 0.24, 0.27], [1.12, 0.28, 0.3], [1.3, 0.27, 0.27], [1.46, 0.12, 0.12]] },
  /** The townswoman: a small head on a wide skirt. */
  w7: { hats: [0, 2], necks: [0, 2], dyes: { coat: ['#8f3540', '#3f6a7c', '#a8772f', '#4f6b4a'], hat: ['#c25a4a', '#3f7a86', '#d09a3a', '#7a5a94'], fur: ['#cfc4b8', '#a8683a', '#6a4a36', '#d8b070'], cloth: ['#e6dccb', '#8fa8b8', '#c88a84', '#a8a86a'] }, hip: [0.1, 0.47], shoulder: [0.2, 0.93], head: 1.01, skull: 1.21, crown: 1.44, arm: 0.76, girth: [[0, 0.41, 0.4], [0.25, 0.38, 0.37], [0.5, 0.31, 0.3], [0.72, 0.25, 0.25], [0.9, 0.21, 0.22], [1.0, 0.2, 0.23], [1.12, 0.24, 0.24], [1.3, 0.24, 0.24], [1.46, 0.12, 0.12]] },
  /** The otter: long and slim, with a neck as wide as the head. */
  m8: { dyes: { coat: ['#dccdb0', '#4f7a8a', '#a8504a', '#77874f'], hat: ['#c98a2c', '#a8353a', '#3f7a86', '#6a7f3c'], fur: ['#ffffff', '#b8a098', '#b0b4bc', '#ffd8b8'] }, hip: [0.105, 0.35], shoulder: [0.19, 0.94], head: 1.04, skull: 1.22, crown: 1.42, arm: 0.74, girth: [[0, 0.25, 0.27], [0.25, 0.28, 0.29], [0.45, 0.275, 0.28], [0.7, 0.235, 0.235], [0.9, 0.19, 0.2], [1.02, 0.17, 0.2], [1.14, 0.22, 0.24], [1.28, 0.22, 0.22], [1.42, 0.1, 0.1]] },
  /** The päkapikk: low and wide, and the hat is as high as the rest. */
  c8: { dyes: { coat: ['#55703c', '#9a5a2a', '#46608a', '#7a4468'], hat: ['#a82c30', '#2f6a5a', '#3f5a94', '#b8772a'], fur: ['#e8dfd0', '#b8683a', '#8a6a4e', '#b8b4b0'] }, hip: [0.105, 0.26], shoulder: [0.2, 0.57], head: 0.625, skull: 0.8, crown: 1.02, arm: 0.95, girth: [[0, 0.3, 0.29], [0.18, 0.31, 0.3], [0.34, 0.3, 0.3], [0.48, 0.265, 0.27], [0.58, 0.21, 0.23], [0.65, 0.22, 0.27], [0.8, 0.25, 0.27], [0.92, 0.24, 0.24], [1.05, 0.12, 0.12]] },
}
