import { place } from './square/layout.js'

const at = (u, v, y) => {
  const [x, z] = place(u, v)
  return [x, y, z]
}

// The first six show the square, which is flat at height 0. The others have real heights.
export const VIEWS = [
  { name: 'From the river', from: at(118, 0.5, 1.7), to: at(20, 0, 7.5) },
  { name: 'Christmas tree', from: at(47, 0.6, 1.65), to: at(25, 0, 8) },
  { name: 'Market', from: at(82.5, -0.3, 1.7), to: at(50, -0.6, 2.3) },
  { name: 'Ice rink', from: at(5.5, 7.5, 1.75), to: at(-22, -2.5, 4.6) },
  { name: 'Leaning House', from: [112, 1.7, -43], to: [107.5, 6.4, -62] },
  { name: 'Above the roofs', from: at(92, 13, 27), to: at(-2, -2, 3) },
  { name: 'Rüütli street', from: [-10, 1.5, -37], to: [-54, 3, -177] },
  { name: 'University', from: [-122, 1.8, -152], to: [-143, 9, -105] },
  { name: 'Cathedral ruins', from: [-366, 26.4, -44], to: [-415, 34, -18] },
  { name: "Angel's Bridge", from: [-262, 17.2, 48], to: [-284, 23, 56] },
  { name: 'Kaarsild', from: [245.9, -5.5, -41.7], to: [193, -1, -78] },
  { name: 'Ülejõe park', from: [230, -2.6, -200], to: [236, -1.5, -300] },
  { name: 'Over the city', from: [215, 46, -122], to: [-20, 2, -10] },
  { name: 'Supilinn', from: [-446, -3.7, -654], to: [-500, -2.4, -690] },
  { name: 'Karlova', from: [612, 4.5, 931], to: [640, 5.8, 1000] },
  { name: 'Annelinn', from: [2750, 7.3, 823], to: [2650, 17.6, 700] },
]
