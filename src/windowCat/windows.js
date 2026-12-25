/**
 * Windows of the old town where a cat can sit, at the height of the eyes of a walker. `at` is the middle of the glass,
 * `out` the direction to the street, and `size` the width and the height. A test compares them with the houses.
 * `cat` and `candles` are places on the board, in metres to the right of the middle, so that no bar of the frame hides the cat.
 * `room` chooses the room behind, see seed in city/facade/glass.js.
 */
const cross = { cat: -0.27, candles: [[-0.47, 0.1], [0.2, 0.2], [0.38, 0.13]] }
const thirds = { cat: 0.02, candles: [[-0.44, 0.12], [-0.31, 0.2], [0.42, 0.16]] }
const narrow = { cat: -0.23, candles: [[-0.41, 0.1], [0.17, 0.2], [0.34, 0.13]] }
export const WINDOWS = [
  { house: 'Munga 9', at: [-7.49, -0.12, -239.53], out: [-0.26, -0.97], size: [1.25, 1.94], room: 0.608, ...cross },
  { house: 'Küütri 8', at: [-73.13, 1.67, -124.73], out: [0.95, -0.31], size: [1.25, 1.8], room: 0.869, ...thirds },
  { house: 'Rüütli 19', at: [-90.28, 1.02, -304.5], out: [-0.96, 0.29], size: [1.1, 1.8], room: 0.434, ...cross },
  { house: 'Rüütli 17', at: [-86.54, 1.02, -292.16], out: [-0.96, 0.29], size: [1.1, 1.8], room: 0.304, ...cross },
  { house: 'Lutsu 3', at: [-231.02, 3.5, -232.68], out: [0.85, -0.52], size: [0.95, 1.45], room: 0.693, ...narrow },
]
