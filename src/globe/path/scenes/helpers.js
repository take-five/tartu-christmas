import { TREES } from '../../festive/hill.js'
import { act } from '../figures.js'

const [x, z] = TREES.find(({ at: [a] }) => a === -247.6).at
/** Beside the tree on the street to Angel's Bridge, on the side of the street, [x, z]. */
export const HELPERS = [[x + 1.02, z + 0.72], [x - 1.1, z + 0.62], [x - 2.1, z + 1.7]]

/** A child stretches to the tree, another one pats the snow on its box, and a hedgehog tells them what is still missing. */
export const helpers = {
  at: [x, z + 2],
  sight: 60,
  cast: [
    { ids: ['c3'], child: true, at: HELPERS[0], to: [x, z], does: 'reach' },
    { ids: ['c1'], child: true, at: HELPERS[1], to: [x, z], does: 'pat' },
    { ids: ['w9'], at: HELPERS[2], to: [x, z], does: 'talk' },
  ],
  play({ figures, seconds, isAwake, dt }) {
    if (!isAwake) return
    figures.forEach((figure, k) => act(figure, (seconds + k * 2.3) % 9 < 6.5 ? figure.does : 'idle', dt))
  },
}
