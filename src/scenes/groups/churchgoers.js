import { atDoor } from '../../landmarks/stJohnsDoorway.js'
import { Visitors } from '../church/Visitors.js'
import { addCandle, addLantern } from '../wear/lights.js'

const candle = { hold: 'candle', dress: [addCandle] }
const lantern = { hold: 'lantern', dress: [addLantern] }
const PAIR = [{ back: 0, side: -0.38 }, { back: 0.15, side: 0.38 }]

/** Three small parties go to Jaani kirik with candles when its bell rings. They do not take turns with the other scenes, see church/Service.js. */
export const churchgoers = {
  name: 'visitors of the church with candles',
  pace: 1,
  isCalled: true,
  Actors: Visitors,
  members: [
    { party: 0, id: 'w8', size: 0.98, ...candle, ...PAIR[0], look: { coat: '#6b3036', hat: '#d9d2c4', scarf: '#d9d2c4', trousers: '#33363f', shoes: '#2c221c', hair: '#8a8a88', bag: '#1f2126', candle: true } },
    { party: 0, id: 'm5', size: 1, ...lantern, ...PAIR[1], look: { coat: '#4a4e57', hat: '#3a3a3e', scarf: '#6e1f2a', trousers: '#33363f', shoes: '#1b1715', hair: '#77736c', bag: '#1f2126', lantern: true } },
    { party: 1, id: 'w2', size: 1, ...candle, ...PAIR[0], look: { coat: '#40587f', hat: '#8c4a5e', scarf: '#8c4a5e', trousers: '#2b2b30', shoes: '#3d2819', hair: '#5a3c26', bag: '#5a3a22', candle: true } },
    { party: 1, id: 'm8', size: 1, ...candle, ...PAIR[1], look: { coat: '#54433a', hat: '#31466b', scarf: '#8a7a62', trousers: '#3a3a3f', shoes: '#22242a', hair: '#4a3324', bag: '#1f2126', candle: true } },
    { party: 1, id: 'c6', size: 0.9, ...lantern, back: 1.3, side: 0, look: { coat: '#b3262c', hat: '#e0d8cc', scarf: '#e0d8cc', trousers: '#3b4356', shoes: '#22242a', hair: '#7a5434', bag: '#2c3a5a', lantern: true } },
    { party: 2, id: 'w12', size: 1, ...candle, ...PAIR[0], look: { coat: '#446353', hat: '#c08a2f', scarf: '#c08a2f', trousers: '#33363f', shoes: '#2c221c', hair: '#3d2a1c', bag: '#6e2a2a', candle: true } },
    { party: 2, id: 'w6', size: 0.99, ...candle, ...PAIR[1], look: { coat: '#7a6a52', hat: '#2f5a44', scarf: '#2f5a44', trousers: '#3a3a3f', shoes: '#1b1715', hair: '#6a4a2a', bag: '#1f2126', candle: true } },
  ],
  spots: [{ at: atDoor(-3), heading: 1.33 }],
}
