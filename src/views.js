import { place } from './square/layout.js'

const at = (u, v, y) => {
  const [x, z] = place(u, v)
  return [x, y, z]
}

/**
 * Places that the player can go to, in the groups of the menu. The first place is the start of the game.
 * The first six show the square, which is flat at height 0. The others have real heights.
 */
const PLACES = {
  'Raekoja plats': [
    { name: 'From the river', from: at(118, 0.5, 1.7), to: at(20, 0, 7.5) },
    { name: 'Christmas tree', from: at(47, 0.6, 1.65), to: at(25, 0, 8) },
    { name: 'Market', from: at(82.5, -0.3, 1.7), to: at(50, -0.6, 2.3) },
    { name: 'Ice rink', from: at(5.5, 7.5, 1.75), to: at(-22, -2.5, 4.6) },
    { name: 'Leaning House', from: [112, 1.7, -43], to: [107.5, 6.4, -62] },
    { name: 'Above the roofs', from: at(92, 13, 27), to: at(-2, -2, 3) },
  ],
  'Old town and Toome hill': [
    { name: 'Rüütli street', from: [-10, 1.5, -37], to: [-54, 3, -177] },
    { name: 'University', from: [-122, 1.8, -152], to: [-143, 9, -105] },
    { name: 'Cathedral ruins', from: [-366, 26.4, -44], to: [-415, 34, -18] },
    { name: "Angel's Bridge", from: [-262, 17.2, 48], to: [-284, 23, 56] },
    { name: 'Püssirohukelder', from: [-195.8, 10.7, 71], to: [-211, 12, 92] },
  ],
  'River and parks': [
    { name: 'Kaarsild', from: [245.9, -5.5, -41.7], to: [193, -1, -78] },
    { name: 'Ülejõe park', from: [230, -2.6, -200], to: [236, -1.5, -300] },
    { name: 'Over the city', from: [215, 46, -122], to: [-20, 2, -10] },
  ],
  Churches: [
    { name: 'Jaani kirik', from: [-188.5, 2, -284.8], to: [-155, 12, -284.8] },
    { name: 'Pauluse kirik', from: [-357.6, 21.9, 975.4], to: [-385, 31, 945] },
    { name: 'Peetri kirik', from: [407.4, 13.7, -1138.4], to: [368, 24, -1138.4] },
  ],
  'Museums and culture': [
    { name: 'Vanemuine theatre', from: [168, 6, 371.5], to: [117, 13, 412] },
    { name: 'Vanemuise kontserdimaja', from: [44.5, 18.3, 369.2], to: [67, 22, 392] },
    { name: 'AHHAA', from: [762.3, -2.4, 396.1], to: [735, 2, 396.1] },
    { name: 'Eesti Rahva Muuseum', from: [1202.2, 17.2, -1746.9], to: [1300, 27, -1722] },
    { name: 'Raadi manor', from: [1147.6, 22.9, -2136.7], to: [1098, 27, -2136.7] },
    { name: 'Song festival stage', from: [-1163.3, 15.4, -811.6], to: [-1163.3, 20, -850] },
  ],
  'Shops and hotels': [
    { name: 'Kaubamaja', from: [283.2, 2.6, 351.7], to: [285, 10, 262] },
    { name: 'Kvartal', from: [359.1, -2.1, 232], to: [346, 4, 331] },
    { name: 'Tasku', from: [385, -2.4, 215], to: [440, 5, 235] },
    { name: 'Lõunakeskus', from: [-2485.7, 38, 2442.5], to: [-2560, 43, 2442.5] },
    { name: 'Aparaaditehas', from: [-454.4, 21.7, 1118], to: [-420, 27, 1090] },
    { name: 'Hotel Tartu', from: [612.3, -3.2, 266.5], to: [621.3, 4, 295] },
    { name: 'Hotel Dorpat', from: [547.7, -5.1, 52.3], to: [537, 12, 152] },
  ],
  'Districts and travel': [
    { name: 'Railway station', from: [-872.4, 25, 655.2], to: [-902, 29, 685] },
    { name: 'Supilinn', from: [-446, -3.7, -654], to: [-500, -2.4, -690] },
    { name: 'Karlova', from: [612, 4.5, 931], to: [640, 5.8, 1000] },
    { name: 'Annelinn', from: [2750, 7.3, 823], to: [2650, 17.6, 700] },
  ],
}

export const VIEWS = Object.entries(PLACES).flatMap(([group, places]) => places.map((place) => ({ ...place, group })))
