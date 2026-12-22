/**
 * The kinds of vehicles. Axes are x to the right, y up and z backwards, from the point on the ground between the axles.
 * `top` is the outline of the middle from the side, and `belt` the lower edge of the windows, as [z, y] from front to rear.
 * `screens` are the parts of `top` that are glass. `panes` are the side windows, and `doors` the lines between the doors.
 * All shapes are of no real maker.
 */
const car = ({ length, wheelbase, front, ...rest }) => {
  const [nose, tail] = [-wheelbase / 2 - front, length - wheelbase / 2 - front]
  return { length, wheelbase, front, rear: tail - wheelbase / 2, nose, tail, wheel: 0.31, arch: 0.375, sill: 0.2, roofIn: 0.78, ...rest }
}

export const TYPES = {
  small: car({
    length: 4.02, width: 1.76, height: 1.47, wheelbase: 2.52, front: 0.82,
    top: [[-2.08, 0.7], [-2.02, 0.79], [-1.75, 0.89], [-1.1, 1], [-0.72, 1.23], [-0.4, 1.39], [0, 1.455], [0.6, 1.47], [1.2, 1.43], [1.56, 1.37], [1.72, 1.2], [1.84, 1.01], [1.94, 0.8]],
    belt: [[-1.1, 0.93], [1.2, 1.01], [1.84, 1]],
    screens: [[-1.06, -0.4], [1.58, 1.83]], panes: [[-0.86, 0.12], [0.18, 0.98], [1.04, 1.4]], doors: [-0.88, 0.15, 1.0],
  }),
  estate: car({
    length: 4.68, width: 1.82, height: 1.48, wheelbase: 2.72, front: 0.92, rails: true, wheel: 0.325, arch: 0.385,
    top: [[-2.28, 0.68], [-2.22, 0.77], [-1.9, 0.88], [-1.12, 0.98], [-0.7, 1.22], [-0.32, 1.39], [0.1, 1.455], [0.8, 1.48], [1.6, 1.45], [2.0, 1.4], [2.2, 1.2], [2.33, 1.0], [2.4, 0.8]],
    belt: [[-1.12, 0.92], [1.4, 0.99], [2.33, 0.99]],
    screens: [[-1.08, -0.32], [2.03, 2.31]], panes: [[-0.86, 0.14], [0.2, 1.06], [1.14, 1.86]], doors: [-0.88, 0.17, 1.09],
  }),
  saloon: car({
    length: 4.72, width: 1.83, height: 1.45, wheelbase: 2.74, front: 0.9, wheel: 0.325, arch: 0.385,
    top: [[-2.27, 0.68], [-2.21, 0.77], [-1.9, 0.87], [-1.12, 0.97], [-0.7, 1.2], [-0.3, 1.37], [0.1, 1.435], [0.6, 1.45], [1.0, 1.4], [1.4, 1.24], [1.78, 1.05], [2.2, 1.02], [2.36, 0.99], [2.45, 0.82]],
    belt: [[-1.12, 0.92], [1.2, 0.98], [2.36, 0.97]],
    screens: [[-1.08, -0.3], [1.02, 1.76]], panes: [[-0.86, 0.14], [0.2, 1.02]], doors: [-0.88, 0.17, 1.1],
  }),
  suv: car({
    length: 4.55, width: 1.87, height: 1.69, wheelbase: 2.68, front: 0.9, rails: true, clad: true, wheel: 0.355, arch: 0.42, sill: 0.28,
    top: [[-2.24, 0.82], [-2.19, 0.94], [-1.9, 1.04], [-1.12, 1.13], [-0.74, 1.37], [-0.4, 1.57], [0, 1.655], [0.7, 1.69], [1.5, 1.64], [1.88, 1.57], [2.08, 1.34], [2.2, 1.12], [2.31, 0.92]],
    belt: [[-1.12, 1.06], [1.4, 1.14], [2.2, 1.12]],
    screens: [[-1.08, -0.4], [1.9, 2.18]], panes: [[-0.86, 0.14], [0.2, 1.04], [1.12, 1.68]], doors: [-0.88, 0.17, 1.07],
  }),
  van: car({
    length: 5.3, width: 1.97, height: 1.97, wheelbase: 3.2, front: 0.95, clad: true, wheel: 0.34, arch: 0.41, sill: 0.26, roofIn: 0.86,
    top: [[-2.55, 0.86], [-2.5, 0.97], [-2.24, 1.08], [-1.72, 1.2], [-1.3, 1.52], [-0.94, 1.78], [-0.5, 1.92], [0.2, 1.97], [1.6, 1.97], [2.5, 1.94], [2.64, 1.84], [2.7, 1.3], [2.75, 0.9]],
    belt: [[-1.72, 1.12], [0.4, 1.16], [2.7, 1.16]],
    screens: [[-1.68, -0.94]], panes: [[-1.4, -0.3]], doors: [-1.42, -0.22, 0.86], rearDoors: true,
  }),
  lorry: car({ length: 8.2, width: 2.5, height: 3.4, wheelbase: 4.6, front: 1.3, wheel: 0.48, arch: 0.56, sill: 0.42, lorry: true }),
}

/** Paints and how often each one is seen. Snow and dusk make bright colours rare. */
export const PAINTS = [
  ['#0b0c0e', 17], ['#d9dcdf', 17], ['#5b5f64', 15], ['#a4a9ae', 13], ['#23272c', 10], ['#16243f', 9], ['#2c4a78', 4],
  ['#6f0f12', 5], ['#a01a17', 3], ['#5a4433', 3], ['#1d3a2c', 2], ['#b9a988', 1], ['#c26a18', 1],
]
const WORK = [['#d9dcdf', 12], ['#a4a9ae', 3], ['#16243f', 2], ['#a01a17', 1], ['#5b5f64', 2]]
/** How often each type is seen on the street, and in a row of parked cars. */
const MOVING = [['small', 24], ['estate', 26], ['saloon', 16], ['suv', 22], ['van', 9], ['lorry', 3]]
const PARKED = [['small', 29], ['estate', 27], ['saloon', 17], ['suv', 22], ['van', 5]]

function pick(list, random) {
  let left = random() * list.reduce((sum, [, share]) => sum + share, 0)
  return list.find(([, share]) => (left -= share) < 0)?.[0] ?? list[0][0]
}

/** The look of one vehicle: { type, paint, digits, letters, snow }. The plate is invented. */
export function createLook(random, { parked = false } = {}) {
  const type = pick(parked ? PARKED : MOVING, random)
  const paint = pick(TYPES[type].lorry || type === 'van' ? WORK : PAINTS, random)
  // Half of the parked cars came lately, and the others stood here during the snowfall.
  const snow = parked ? (random() < 0.45 ? 0.55 + random() * 0.45 : random() * 0.3) : random() * 0.16
  return { type, paint, digits: Math.floor(random() * 1000), letters: Math.floor(random() * 26 ** 3), snow }
}
