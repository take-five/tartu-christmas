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
    { name: 'Christmas tree', from: at(93, 2.4, -1.15), to: at(70.5, -1, 5.4) },
    { name: 'Market', from: at(49, -3.4, -0.23), to: at(27, 8.6, 1.9) },
    { name: 'Ice rink', from: at(5.5, 7.5, 0.77), to: at(-22, -2.5, 4.3) },
    { name: 'Leaning House', from: [112, -1.65, -43], to: [107.5, 3.2, -62] },
    { name: 'Above the roofs', from: at(92, 13, 25), to: at(-2, -2, 2) },
  ],
  'Old town and Toome hill': [
    { name: 'Rüütli street', from: [-10, 0.96, -37], to: [-54, 3, -177] },
    { name: 'University', from: [-122, 1.8, -152], to: [-143, 9, -105] },
    { name: 'Cathedral ruins', from: [-491, 29.4, 20], to: [-446, 38, -12] },
    { name: "Angel's Bridge", from: [-262, 17.2, 48], to: [-284, 23, 56] },
    { name: 'Kassitoome', from: [-630.3, 9.4, -103.2], to: [-616, 11.6, -128] },
    { name: 'Püssirohukelder', from: [-195.8, 10.7, 71], to: [-211, 12, 92] },
  ],
  'River and parks': [
    { name: 'Kaarsild', from: [245.9, -5.5, -41.7], to: [193, -1, -78] },
    { name: 'Atlantis', from: [265, -4.69, -28], to: [296, 0, -23] },
    { name: 'Ülejõe park', from: [230, -2.6, -200], to: [236, -1.5, -300] },
    { name: 'Botaanikaaed', from: [-52, -2.08, -566], to: [-36, -4.4, -577.5] },
    { name: 'Kolm Venda', from: [748, -4.25, -224], to: [726, 3, -203] },
    { name: 'Delta centre', from: [101.6, -0.48, -616.7], to: [134, 4.5, -603] },
    { name: 'Over the city', from: [215, 46, -122], to: [-20, 2, -10] },
  ],
  Churches: [
    { name: 'Jaani kirik', from: [-169, 1.7, -248], to: [-159, 14, -285] },
    { name: 'Maarja kirik', from: [-389, 29, 376], to: [-347, 45.5, 408] },
    { name: 'Pauluse kirik', from: [-357.6, 21.9, 975.4], to: [-388, 35, 938] },
    { name: 'Peetri kirik', from: [326, 11.9, -1070], to: [346.6, 28, -1123] },
    { name: 'Püha Georgi kirik', from: [258, -1.7, -757.5], to: [277, 4.5, -774] },
    { name: 'Aleksandri kirik', from: [328, 13.75, 1779], to: [350, 24, 1761] },
  ],
  'Museums and culture': [
    { name: 'Vanemuine theatre', from: [160, 9.5, 377], to: [117, 16, 412] },
    { name: 'Vanemuise kontserdimaja', from: [92, 10.7, 347], to: [80, 18, 390] },
    { name: 'Kirjandusmuuseum', from: [-292.5, 24.48, 654], to: [-302, 28, 682] },
    { name: 'KGB cells museum', from: [-124.5, 22.14, 765.2], to: [-144, 28, 764.5] },
    { name: 'Tamme stadium', from: [-514, 26.6, 1520], to: [-556, 31.5, 1552] },
    { name: 'Physicum', from: [-1835.3, 32.56, 1578.2], to: [-1846.5, 38.5, 1541] },
    { name: 'Chemicum', from: [-1663.3, 31.7, 1473.7], to: [-1703, 40.5, 1460] },
    { name: 'Karlova manor', from: [539, 13.43, 1057.6], to: [549, 16.2, 1035] },
    { name: 'Karlova school', from: [640.5, 5.68, 992], to: [657, 10.8, 955] },
    { name: 'A. Le Coq brewery', from: [-866.8, 20.48, -557.2], to: [-890, 27, -594] },
    { name: 'AHHAA', from: [645.5, -3.4, 344.5], to: [676, 1.8, 380] },
    { name: 'Eesti Rahva Muuseum', from: [1165, 17.6, -1691.5], to: [1276, 23.5, -1692] },
    { name: 'Tartu Linnamuuseum', from: [351, -2.76, -206], to: [372, 1.5, -210] },
    { name: 'Raadi manor', from: [1160, 23.3, -2134], to: [1192, 26.5, -2160] },
    { name: 'Raadi gate', from: [1020, 21.9, -2297], to: [1050, 24.5, -2289] },
    { name: 'Song festival stage', from: [-1196.5, 10.4, -850.8], to: [-1147.1, 13, -906.7] },
  ],
  'Shops and hotels': [
    { name: 'Kaubamaja', from: [283.2, 2.6, 351.7], to: [285, 10, 262] },
    { name: 'Kvartal', from: [359.1, -2.1, 232], to: [346, 4, 331] },
    { name: 'Tasku', from: [395, -2.3, 235], to: [440, 5, 235] },
    { name: 'Lõunakeskus', from: [-2628.1, 37.35, 2318.7], to: [-2650.5, 40.5, 2376.2] },
    { name: 'Eeden', from: [1672, -3.25, 699], to: [1648, 0.6, 722] },
    { name: 'Aparaaditehas', from: [-362, 21.4, 1089.5], to: [-399, 24.6, 1041] },
    { name: 'Hotel Tartu', from: [612.3, -3.2, 266.5], to: [621.3, 4, 295] },
    { name: 'Pallas Art Hotel', from: [292, 0.9, 344], to: [279.5, 9.7, 366] },
    { name: "McDonald's", from: [560, -2.9, 417], to: [566, -1.6, 394] },
    { name: 'Hotel Dorpat', from: [547.7, -5.1, 52.3], to: [537, 12, 152] },
  ],
  'Districts and travel': [
    { name: 'Railway station', from: [-896, 25.6, 678], to: [-915.5, 29, 700] },
    { name: 'Water tower', from: [-350, 25.42, 616], to: [-355, 41, 592] },
    { name: 'Bus station', from: [592, -2.8, 228], to: [574, -1.6, 224] },
    { name: 'Supilinn', from: [-462.5, -3.9, -671], to: [-496, -2, -689.5] },
    { name: 'Karlova', from: [497, 2.8, 761], to: [494.5, 4, 790] },
    { name: 'Annelinn', from: [2595, 3.4, 847], to: [2581, 9.7, 811] },
  ],
}

export const VIEWS = Object.entries(PLACES).flatMap(([group, places]) => places.map((place) => ({ ...place, group })))
