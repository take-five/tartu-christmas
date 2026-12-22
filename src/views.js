import { place } from './square/layout.js'

const at = (u, v, y) => {
  const [x, z] = place(u, v)
  return [x, y, z]
}

export const VIEWS = [
  { name: 'From the river', from: at(118, 0.5, 1.7), to: at(20, 0, 7.5) },
  { name: 'Christmas tree', from: at(47, 0.6, 1.65), to: at(25, 0, 8) },
  { name: 'Market', from: at(82.5, -0.3, 1.7), to: at(50, -0.6, 2.3) },
  { name: 'Ice rink', from: at(5.5, 7.5, 1.75), to: at(-22, -2.5, 4.6) },
  { name: 'Leaning House', from: at(88, 9.5, 1.7), to: [108, 6.2, -62] },
  { name: 'Above the roofs', from: at(92, 13, 27), to: at(-2, -2, 3) },
]
