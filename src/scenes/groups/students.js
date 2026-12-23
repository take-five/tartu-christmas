import { addStudentCap } from '../wear/headwear.js'

// Two invented organisations. Their colours do not belong to a real one, and the caps have no emblem.
const WINE = { crown: '#5e1626', stripes: ['#b9bcc2', '#1c1c22'], piping: '#b9bcc2' }
const WHITE = { crown: '#dedad0', stripes: ['#1f5f63', '#8f2430'], piping: '#1f5f63' }

const MEMBERS = [
  { id: 'm4', size: 1, cap: WINE, coat: '#2b2d35', scarf: '#5e1626', trousers: '#2b2b30', back: 0, side: -0.4 },
  { id: 'm10', size: 0.98, cap: WINE, coat: '#3b414d', scarf: '#7f8b96', trousers: '#33363f', back: 0.2, side: 0.42 },
  { id: 'w11', size: 0.97, cap: WHITE, coat: '#8f7f66', scarf: '#1f5f63', trousers: '#2b2b30', back: 1.45, side: -0.75, hair: '#b8925a' },
  { id: 'm11', size: 1.01, cap: WINE, coat: '#4a4e57', scarf: '#3a3a3e', trousers: '#34425c', back: 1.6, side: 0.08 },
  { id: 'w5', size: 0.96, cap: WHITE, coat: '#3a3d55', scarf: '#d9d2c4', trousers: '#33363f', back: 1.4, side: 0.8, hair: '#8a6a42' },
]

export const students = {
  name: 'students',
  pace: 1.08,
  members: MEMBERS.map(({ cap, id, size, back, side, coat, scarf, trousers, hair = '#3d2a1c' }) => ({
    id, size, back, side,
    walk: 'walk_a',
    look: { coat, scarf, trousers, hair, hat: '#2b2d33', shoes: '#1b1715', bag: '#1f2126', noHat: true, carried: id === 'm10' ? 'pack' : null },
    dress: [(outfit, wearer) => addStudentCap(outfit, wearer, cap)],
  })),
}
