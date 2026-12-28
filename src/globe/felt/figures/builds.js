/**
 * The sizes of the figures from Blender, in metres: `hip` and `shoulder` are [to the side, up], `head` is the height of the joint of the head, and `skull` its middle.
 * `arm` is the length of an arm as a share of the recorded one, and `girth` lists [up, half width, half depth] of the coat, for the hands.
 * tools/globe/figures reads them too. Build a figure again after a change of a size.
 */
const STOUT = { hip: [0.13, 0.4], shoulder: [0.255, 0.86], head: 0.95, skull: 1.16, crown: 1.44, arm: 0.76, girth: [[0, 0.36, 0.36], [0.25, 0.4, 0.4], [0.48, 0.41, 0.43], [0.7, 0.35, 0.36], [0.86, 0.26, 0.26], [0.95, 0.24, 0.27], [1.12, 0.28, 0.3], [1.3, 0.27, 0.27], [1.46, 0.12, 0.12]] }
const SLIM = { hip: [0.105, 0.35], shoulder: [0.19, 0.94], head: 1.04, skull: 1.22, crown: 1.42, arm: 0.74, girth: [[0, 0.25, 0.27], [0.25, 0.28, 0.29], [0.45, 0.275, 0.28], [0.7, 0.235, 0.235], [0.9, 0.19, 0.2], [1.02, 0.17, 0.2], [1.14, 0.22, 0.24], [1.28, 0.22, 0.22], [1.42, 0.1, 0.1]] }
const SKIRT = { hip: [0.1, 0.47], shoulder: [0.2, 0.93], head: 1.01, skull: 1.21, crown: 1.44, arm: 0.76, girth: [[0, 0.41, 0.4], [0.25, 0.38, 0.37], [0.5, 0.31, 0.3], [0.72, 0.25, 0.25], [0.9, 0.21, 0.22], [1.0, 0.2, 0.23], [1.12, 0.24, 0.24], [1.3, 0.24, 0.24], [1.46, 0.12, 0.12]] }
const LOW = { hip: [0.105, 0.26], shoulder: [0.2, 0.57], head: 0.625, skull: 0.8, crown: 1.02, arm: 0.95, girth: [[0, 0.3, 0.29], [0.18, 0.31, 0.3], [0.34, 0.3, 0.3], [0.48, 0.265, 0.27], [0.58, 0.21, 0.23], [0.65, 0.22, 0.27], [0.8, 0.25, 0.27], [0.92, 0.24, 0.24], [1.05, 0.12, 0.12]] }
const [MEN, WOMEN, BOYS] = ['men', 'women', 'boys'].map((name) => `animations-${name}.glb.gz`)

/**
 * The figures of the crowd. Those with the same `build` and the same clips share the texture of their poses, which is as large as their pictures.
 * `clips` are the recordings for which a figure was modelled. `size` is the size of a grown one.
 * `dyes` maps a slot of kit.py to four colours. The first one is the colour in the picture, and copies have the others. `hats` and `necks`
 * are the first and the end of the hats and scarves that copies choose from. The hat `hat1` has number 0, and a number without a hat is a bare head. Somebody in an apron has number 0,
 * and `hasApron` tells that the figure wears one behind the counter of a stall.
 */
export const FIGURES = {
  /** A barrel on short legs. */
  hedgehog: { build: STOUT, clips: MEN, hasApron: true, hats: [1, 2], necks: [0, 2], dyes: { coat: ['#3d6f78', '#8a4a3c', '#6d7a45', '#5a4f7c'], hat: ['#c9803a', '#8a3440', '#3f6f8a', '#5f7a48'], fur: ['#ffffff', '#e0ccc0', '#c8c8d0', '#ffd8b0'] } },
  /** A small head on a wide skirt. */
  townswoman: { build: SKIRT, clips: WOMEN, hats: [0, 2], necks: [0, 2], dyes: { coat: ['#8f3540', '#3f6a7c', '#a8772f', '#4f6b4a'], hat: ['#c25a4a', '#3f7a86', '#d09a3a', '#7a5a94'], fur: ['#cfc4b8', '#a8683a', '#6a4a36', '#d8b070'], cloth: ['#e6dccb', '#8fa8b8', '#c88a84', '#a8a86a'] } },
  /** Long and slim, with a neck as wide as the head. */
  otter: { build: SLIM, clips: MEN, dyes: { coat: ['#dccdb0', '#4f7a8a', '#a8504a', '#77874f'], hat: ['#c98a2c', '#a8353a', '#3f7a86', '#6a7f3c'], fur: ['#ffffff', '#dccac0', '#ccd0d8', '#ffd8b8'] } },
  /** A päkapikk: low and wide, and the hat is as high as the rest. */
  helper: { build: LOW, clips: BOYS, dyes: { coat: ['#55703c', '#9a5a2a', '#46608a', '#7a4468'], hat: ['#a82c30', '#2f6a5a', '#3f5a94', '#b8772a'], fur: ['#e8dfd0', '#b8683a', '#8a6a4e', '#b8b4b0'] } },
  /** The largest one, in a quilted waistcoat that does not close. */
  bear: { build: STOUT, clips: MEN, size: 1.2, hats: [0, 2], dyes: { coat: ['#d8a23c', '#5a7a4a', '#a8503a', '#4a6a94'], hat: ['#3f7a86', '#a8353a', '#c98a2c', '#6a4f7c'], fur: ['#ffffff', '#e0cfc4', '#ffe4c0', '#d8ccc8'], cloth: ['#a8353a', '#2f6a5a', '#2f5080', '#8a4a7a'] } },
  /** An egg with wings and tall ears. Most of them have the hat of a doctor. */
  owl: { build: STOUT, clips: MEN, hats: [0, 1], dyes: { coat: ['#7a5a48', '#4f6a5a', '#5a5a80', '#8a4a4a'], hat: ['#a8353a', '#2f5f8a', '#3f7a4a', '#c98a2c'], fur: ['#ffffff', '#d8ccc4', '#ffe0c0', '#d0d0dc'], cloth: ['#d8a23a', '#c8c0b0', '#a8353a', '#3f6f9a'] } },
  /** Sharp ears, a sharp nose and a tail that is as large as the rest. */
  fox: { build: SLIM, clips: MEN, dyes: { coat: ['#3f6f5a', '#8a3a4a', '#3f5f8f', '#7a5a8a'], hat: ['#e2ab3c', '#d8d0c0', '#a8453a', '#4f8a8a'], fur: ['#a0a0a0', '#8a6a64', '#a8c4d8', '#948478'] } },
  /** The hood, the bag and the flat cap of a corporation. */
  student: { build: SLIM, clips: MEN, hats: [0, 2], dyes: { coat: ['#b58a52', '#5a6a80', '#7a4a42', '#566a4a'], hat: ['#a82c3c', '#2f6a4a', '#3a4f9a', '#c9962c'], fur: ['#7a4a2c', '#3a2a24', '#c89a58', '#a8542c'], cloth: ['#27507c', '#8a2f40', '#2f6a5a', '#b8702c'] } },
  /** A bell with a large moustache. */
  townsman: { build: SLIM, clips: MEN, size: 1.08, hats: [0, 2], dyes: { coat: ['#465c80', '#7a3f44', '#4f6a50', '#6a5a4a'], hat: ['#7a4630', '#3a4a5a', '#5a6a3a', '#5a3a5a'], fur: ['#8a5a36', '#c8c0b8', '#3a2c28', '#b8683a'], cloth: ['#cdb594', '#8a6a50', '#e8e0d4', '#6a5a54'] } },
}
