/**
 * The cafe Cruffin, Raekoja plats 6. The door, the window and the height of the floor are those of data/fronts/30238641.json.
 * The colours, the kinds of furniture, the order of things along the counter, the arches and the words are from photos of the inside,
 * https://visittartu.com/objekt/cruffin-on-tartus-town-hall-square/, seen on 2026-12-25. The size is that of the city's offer of the room
 * for rent, 54.7 m². The user confirmed the plan on 2026-12-25. GUESSES.md names the places that no photo shows.
 */
const COUNTER = 4.83
const TOP = 1
const TILL = 13.75
/** The left, the right and the back wall. */
const [LEFT, RIGHT, BACK] = [8.7, 16.3, 7.9]
/** The photos show menu and cards with prices. Prices change, so the page has the words only. */
const MENU = ['espresso', 'macchiato', 'cappuccino', 'latte', 'flat white', 'americano', null, 'espresso tonic', 'jäälatte', 'matcha latte', 'chai latte', 'dirty chai latte', 'kuum šokolaad', 'tee', 'mahl']
const GOODS = ['Croissant', 'Itaalia ahvileib', 'Kardemonisai', 'Moonirull', 'Kaneelirull', 'Šokolaadisai', 'Mandli-šokolaadi croissant', 'Cruffin']

const seat = (u, v, turn) => ({ kind: 'chair', at: [u, v], turn })
const SIT = { seat: 0.47, act: 'sit' }

export const CRUFFIN = {
  name: 'cruffin',
  house: 30238641,
  isDescribed: true,
  isBaked: true,
  wall: [[-35.64, -20.03], [-13.55, -22.47]],
  plan: [[LEFT, 0.5], [RIGHT, 0.5], [RIGHT, BACK], [LEFT, BACK]],
  rise: 0.34,
  height: 3.85,
  vault: { spring: 2.1, arches: [[4.5, 5.15], [7.5, BACK]] },
  doors: [{ u: 14.3, w: 1.1, h: 3.03, double: true, transom: 2.28, colour: '#3a2a24' }],
  windows: [{ u: 11.3, y: 0.48, w: 1.6, h: 2.6, panes: 'light' }],
  colours: { floor: '#c09a62', wall: '#d9c6a6', ceiling: '#ddd5c6', frame: '#d6c7ab', bars: '#ece8de' },
  flooring: 'boards',
  walls: 'plaster',
  furniture: [
    { kind: 'panels', at: [13.09, COUNTER], w: 6.4, h: TOP },
    { kind: 'toaster', at: [10.55, COUNTER], y: TOP },
    { kind: 'pastries', at: [12.2, COUNTER], w: 2.3, y: TOP, goods: GOODS },
    { kind: 'till', at: [TILL, COUNTER], y: TOP },
    { kind: 'coffee', at: [15.05, COUNTER], y: TOP },
    { kind: 'baskets', at: [15.75, COUNTER + 0.1], y: TOP },
    { kind: 'track', at: [13, 4.65], w: 5.8, y: 2.72, top: 3.7 },
    // The wall behind the staff.
    { kind: 'rack', at: [10.05, 7.5] },
    { kind: 'hood', at: [10.05, 7.4], w: 1.3, y: 2.2 },
    { kind: 'oven', at: [11.2, 7.45] },
    { kind: 'counter', at: [13.45, 7.57], w: 3.4, h: 0.9, colour: '#1d1c1c', top: '#b98550' },
    { kind: 'tiles', at: [13.95, BACK], w: 4.65, y: 0.9, h: 0.6 },
    { kind: 'stores', at: [13.3, BACK], w: 2.9, y: 1.62 },
    // The right wall behind the counter.
    { kind: 'counter', at: [15.97, 6.5], turn: 90, w: 2.7, h: 0.9, colour: '#1d1c1c', top: '#b98550' },
    { kind: 'tiles', at: [RIGHT, 6.2], turn: 90, w: 3.35, y: 0.9, h: 0.6 },
    { kind: 'bread', at: [RIGHT, 6.15], turn: 90, w: 1.9, y: 1.6 },
    { kind: 'pegs', at: [RIGHT, 7.45], turn: 90, y: 1.55 },
    { kind: 'menu', at: [RIGHT, 3.75], turn: 90, w: 0.8, h: 1.15, y: 1.1, rows: MENU },
    { kind: 'picture', at: [12.92, 0.5], turn: 180, w: 0.76, h: 1.12, y: 1.25 },
    { kind: 'bar', at: [11.3, 0.8], turn: 180, w: 2, cups: 2, isRibbed: true },
    { kind: 'radiator', at: [11.3, 0.5], turn: 180, w: 1.5 },
    { kind: 'stool', at: [10.65, 1.4] }, { kind: 'stool', at: [11.3, 1.4] }, { kind: 'stool', at: [11.95, 1.4] },
    { kind: 'table', at: [12.75, 2.75], r: 0.55, colour: '#4a3424', vase: true },
    seat(11.94, 2.75, -90), seat(13.56, 2.75, 90), seat(12.75, 3.56, 0),
    { kind: 'table', at: [9.55, 2.95], colour: '#5a3a24' }, seat(9.55, 2.3, 180), seat(9.55, 3.6, 0),
    { kind: 'hooks', at: [RIGHT, 1.75], turn: 90, w: 1.5, coats: ['coatBlue', null, 'coatCamel', null, 'coatWine'] },
    { kind: 'tree', at: [9.25, 1.1], h: 1.8 },
    { kind: 'skirting', at: [LEFT, 4.2], turn: -90, w: 7.4 }, { kind: 'skirting', at: [RIGHT, 2.5], turn: 90, w: 4 },
    { kind: 'skirting', at: [11.22, 0.5], turn: 180, w: 5.04 }, { kind: 'skirting', at: [15.58, 0.5], turn: 180, w: 1.44 },
    { kind: 'garland', at: [11.3, 0.52], turn: 180, w: 1.8, y: 3.12 },
  ],
  lamps: [
    { at: [11.3, 5.1], y: 2.54, power: 9, shade: 'spot' }, { at: [13.2, 5.1], y: 2.54, power: 9, shade: 'spot' }, { at: [15.1, 5.1], y: 2.54, power: 9, shade: 'spot' },
    { at: [12.75, 2.75], y: 1.95, power: 7, shade: 'paper' },
    { at: [10.9, 0.95], y: 1.95, power: 3, shade: 'cone' }, { at: [11.7, 0.95], y: 1.95, power: 3, shade: 'cone' },
    { at: [9.55, 2.95], y: 1.85, power: 6, shade: 'cone' },
  ],
  guests: [
    { at: [11.94, 2.75], turn: -90, ...SIT, isWarm: true, meal: ['greyGlass'] }, { at: [13.56, 2.75], turn: 90, ...SIT, isWarm: true, meal: ['redGlass'] }, { at: [12.75, 3.56], turn: 0, ...SIT, isWarm: true, meal: ['greyGlass'] },
    { at: [9.55, 2.3], turn: 180, ...SIT, isWarm: true, meal: ['redGlass', 'cake'] },
    { at: [11.3, 1.4], turn: 0, seat: 0.65, act: 'sit' },
  ],
  staff: [
    { at: [TILL, 5.6], turn: 0, act: 'serve', who: 'w9' },
    { at: [15, 5.65], turn: 0, act: 'serve', who: 'm10' },
    { at: [11.7, 6.2], turn: 15, act: 'idle', who: 'm11' },
  ],
  visits: {
    meal: ['greyGlass'],
    order: { at: [TILL, 4.05], turn: 180 },
    seats: [{ at: [9.55, 3.6], turn: 0, seat: 0.47 }, { at: [10.65, 1.4], turn: 0, seat: 0.65 }, { at: [11.95, 1.4], turn: 0, seat: 0.65 }],
  },
}
