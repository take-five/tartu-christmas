import { place } from './square/layout.js'

const at = (u, v, y) => {
  const [x, z] = place(u, v)
  return [x, y, z]
}

/**
 * Places that the player can go to, in the groups of the menu. The first place is the start of the game.
 * All heights are real, and the ground of the square falls from 0.5 to -3.4.
 */
const PLACES = {
  'Raekoja plats': [
    { name: 'From the river', from: at(118, 0.5, -1.65), to: at(20, 0, 6.3) },
    { name: 'Christmas tree', from: at(47, 0.6, -0.21), to: at(25, 0, 6.6) },
    { name: 'Market', from: at(82.5, -0.3, -0.92), to: at(50, -0.6, 0.4) },
    { name: 'Ice rink', from: at(5.5, 7.5, 0.77), to: at(-22, -2.5, 4.3) },
    { name: 'Leaning House', from: [112, -1.65, -43], to: [107.5, 3.2, -62] },
    { name: 'Above the roofs', from: at(92, 13, 25), to: at(-2, -2, 2) },
  ],
  'Old town and Toome hill': [
    { name: 'Rüütli street', from: [-10, 0.96, -37], to: [-54, 3, -177] },
    { name: 'University', from: [-122, 1.8, -152], to: [-143, 9, -105] },
    { name: 'Cathedral ruins', from: [-366, 26.4, -44], to: [-415, 34, -18] },
    { name: "Angel's Bridge", from: [-262, 17.2, 48], to: [-284, 23, 56] },
    { name: 'Kassitoome', from: [-630.3, 9.4, -103.2], to: [-616, 11.6, -128] },
    { name: 'Püssirohukelder', from: [-195.8, 10.7, 71], to: [-211, 12, 92] },
  ],
  'River and parks': [
    { name: 'Kaarsild', from: [245.9, -5.5, -41.7], to: [193, -1, -78] },
    { name: 'Atlantis', from: [265, -4.69, -28], to: [296, 0, -23] },
    { name: 'Ülejõe park', from: [230, -2.6, -200], to: [236, -1.5, -300] },
    { name: 'Botaanikaaed', from: [-52, -2.08, -566], to: [-36, -4.4, -577.5] },
    { name: 'Over the city', from: [215, 46, -122], to: [-20, 2, -10] },
  ],
  Churches: [
    { name: 'Jaani kirik', from: [-188.5, 2, -284.8], to: [-155, 12, -284.8] },
    { name: 'Maarja kirik', from: [-389, 29, 376], to: [-347, 45.5, 408] },
    { name: 'Pauluse kirik', from: [-357.6, 21.9, 975.4], to: [-388, 35, 938] },
    { name: 'Peetri kirik', from: [322, 12, -1078], to: [346.6, 28, -1123] },
    { name: 'Püha Georgi kirik', from: [258, -1.7, -757.5], to: [277, 4.5, -774] },
  ],
  'Museums and culture': [
    { name: 'Vanemuine theatre', from: [168, 6, 371.5], to: [117, 13, 412] },
    { name: 'Vanemuise kontserdimaja', from: [92, 10.7, 347], to: [76, 22, 390] },
    { name: 'AHHAA', from: [762.3, -2.4, 396.1], to: [735, 2, 396.1] },
    { name: 'Eesti Rahva Muuseum', from: [1165, 17.6, -1691.5], to: [1276, 23.5, -1692] },
    { name: 'Tartu Linnamuuseum', from: [351, -2.76, -206], to: [372, 1.5, -210] },
    { name: 'Raadi manor', from: [1150, 23, -2128], to: [1190, 25.5, -2158] },
    { name: 'Raadi gate', from: [1020, 21.9, -2297], to: [1050, 24.5, -2289] },
    { name: 'Song festival stage', from: [-1163.3, 15.4, -811.6], to: [-1163.3, 20, -850] },
  ],
  'Shops and hotels': [
    { name: 'Kaubamaja', from: [283.2, 2.6, 351.7], to: [285, 10, 262] },
    { name: 'Kvartal', from: [359.1, -2.1, 232], to: [346, 4, 331] },
    { name: 'Tasku', from: [385, -2.4, 215], to: [440, 5, 235] },
    { name: 'Lõunakeskus', from: [-2485.7, 38, 2442.5], to: [-2560, 43, 2442.5] },
    { name: 'Aparaaditehas', from: [-454.4, 21.7, 1118], to: [-420, 27, 1090] },
    { name: 'Hotel Tartu', from: [612.3, -3.2, 266.5], to: [621.3, 4, 295] },
    { name: 'Pallas Art Hotel', from: [292, 0.9, 344], to: [279.5, 9.7, 366] },
    { name: "McDonald's", from: [560, -2.9, 417], to: [566, -1.6, 394] },
    { name: 'Hotel Dorpat', from: [547.7, -5.1, 52.3], to: [537, 12, 152] },
  ],
  'Districts and travel': [
    { name: 'Railway station', from: [-896, 25.6, 678], to: [-915.5, 29, 700] },
    { name: 'Bus station', from: [592, -2.8, 228], to: [574, -1.6, 224] },
    { name: 'Supilinn', from: [-446, -3.7, -654], to: [-500, -2.4, -690] },
    { name: 'Karlova', from: [612, 4.5, 931], to: [640, 5.8, 1000] },
    { name: 'Raatuse 47', from: [668.4, -3.95, -295.4], to: [696, 0.5, -295] },
    { name: 'Annelinn', from: [2750, 7.3, 823], to: [2650, 17.6, 700] },
  ],
}

export const VIEWS = Object.entries(PLACES).flatMap(([group, places]) => places.map((place) => ({ ...place, group })))
