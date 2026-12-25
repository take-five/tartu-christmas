/**
 * The cafe Cruffin, Raekoja plats 6. The door, the windows and the height of the floor are those of data/fronts/30238641.json.
 * The colours, the kinds of furniture, the order of things along the counter, the arches and the words are from photos of the inside,
 * https://visittartu.com/objekt/cruffin-on-tartus-town-hall-square/, seen on 2026-12-25. No source shows the plan, so the sizes are a guess.
 */
const COUNTER = 5.2
const TOP = 1
const TILL = 18.95
/** The photos show menu and cards with prices. Prices change, so the page has the words only. */
const MENU = ['espresso', 'macchiato', 'cappuccino', 'latte', 'flat white', 'americano', null, 'espresso tonic', 'jäälatte', 'matcha latte', 'chai latte', 'dirty chai latte', 'kuum šokolaad', 'tee', 'mahl']
const GOODS = ['Croissant', 'Itaalia ahvileib', 'Kardemonisai', 'Moonirull', 'Kaneelirull', 'Šokolaadisai', 'Mandli-šokolaadi croissant', 'Cruffin']

const seat = (u, v, turn, more) => ({ kind: 'chair', at: [u, v], turn, ...more })
const SIT = { seat: 0.47, act: 'sit' }

export const CRUFFIN = {
  name: 'cruffin',
  house: 30238641,
  isDescribed: true,
  isBaked: true,
  wall: [[-35.64, -20.03], [-13.55, -22.47]],
  plan: [[10.1, 0.5], [21.87, 0.5], [21.87, 7.5], [10.1, 7.5]],
  rise: 0.27,
  height: 3.85,
  vault: { spring: 2.25, arches: [[3.55, 4.15], [7.15, 7.5]] },
  doors: [{ u: 14.3, w: 1.1, h: 3.1, double: true, transom: 2.32, colour: '#8f9493' }],
  windows: [
    { u: 11.3, y: 0.55, w: 1.6, h: 2.6, panes: 'shop' },
    { u: 17.6, y: 0.5, w: 1.3, h: 2.6, panes: 'shop' },
    { u: 20.6, y: 0.3, w: 1.9, h: 2.8, panes: 'shop' },
  ],
  colours: { floor: '#c09a62', wall: '#d9c6a6', ceiling: '#ddd5c6', frame: '#d6c7ab', bars: '#ece8de' },
  flooring: 'boards',
  walls: 'plaster',
  furniture: [
    { kind: 'panels', at: [18.42, COUNTER], w: 6.85, h: TOP },
    { kind: 'toaster', at: [15.4, COUNTER], y: TOP },
    { kind: 'pastries', at: [17.2, COUNTER], w: 2.9, y: TOP, goods: GOODS },
    { kind: 'till', at: [TILL, COUNTER], y: TOP },
    { kind: 'coffee', at: [20.4, COUNTER], y: TOP },
    { kind: 'baskets', at: [21.3, COUNTER + 0.1], y: TOP },
    { kind: 'track', at: [18.4, 4.95], w: 6, y: 2.8, top: 3.7 },
    { kind: 'rack', at: [15.6, 7.1] },
    { kind: 'oven', at: [16.6, 7.05] },
    { kind: 'hood', at: [15.6, 6.95], w: 1.1, y: 2.2 },
    { kind: 'counter', at: [19.5, 7.18], w: 4.6, h: 0.9, colour: '#1d1c1c', top: '#b98550' },
    { kind: 'tiles', at: [19.5, 7.5], w: 4.7, y: 0.9, h: 0.6 },
    { kind: 'stores', at: [18.1, 7.5], w: 1.9, y: 1.62 },
    { kind: 'pegs', at: [19.4, 7.5], y: 1.55 },
    { kind: 'bread', at: [20.75, 7.5], w: 1.9, y: 1.6 },
    { kind: 'menu', at: [21.87, 4.5], turn: 90, w: 0.7, h: 1.1, y: 1.1, rows: MENU },
    { kind: 'picture', at: [12.92, 0.5], turn: 180, w: 0.76, h: 1.12, y: 1.25 },
    { kind: 'bar', at: [11.3, 0.8], turn: 180, w: 2.2, cups: 2 },
    { kind: 'radiator', at: [11.3, 0.5], turn: 180, w: 1.5 },
    { kind: 'radiator', at: [17.6, 0.5], turn: 180, w: 1.2, h: 0.36 },
    { kind: 'stool', at: [10.7, 1.4] }, { kind: 'stool', at: [11.35, 1.4] }, { kind: 'stool', at: [12, 1.4] },
    { kind: 'table', at: [12.5, 3], r: 0.55, colour: '#4a3424', cups: 3, vase: true },
    seat(11.75, 3, -90, { coat: '#57636b' }), seat(13.25, 3, 90), seat(12.5, 3.75, 0, { coat: '#6b3036' }),
    { kind: 'table', at: [17.6, 1.6], colour: '#5a3a24', cups: 2 }, seat(16.95, 1.6, -90, { coat: '#3b414d' }), seat(18.25, 1.6, 90),
    { kind: 'table', at: [20.6, 1.6], colour: '#5a3a24' }, seat(19.95, 1.6, -90), seat(21.25, 1.6, 90),
    { kind: 'table', at: [10.8, 5.3], colour: '#5a3a24', cups: 1 }, seat(10.8, 4.65, 180), seat(10.8, 5.95, 0),
    { kind: 'hooks', at: [12.6, 7.5], w: 1.5, coats: ['#3b414d', null, '#7a6a52', '#5e303c', null, '#2f4468'] },
    { kind: 'tree', at: [14.15, 6.75] },
    { kind: 'skirting', at: [12.6, 7.5], w: 5 }, { kind: 'skirting', at: [10.1, 4], turn: -90, w: 7 }, { kind: 'skirting', at: [21.87, 2.7], turn: 90, w: 4.3 },
    { kind: 'skirting', at: [12, 0.5], turn: 180, w: 3.4 }, { kind: 'skirting', at: [18.4, 0.5], turn: 180, w: 6.8 },
    { kind: 'garland', at: [11.3, 0.52], turn: 180, w: 1.8, y: 3.12 }, { kind: 'garland', at: [17.6, 0.52], turn: 180, w: 1.6, y: 3.12 }, { kind: 'garland', at: [20.6, 0.52], turn: 180, w: 1.6, y: 3.12 },
  ],
  lamps: [
    { at: [16.3, 5.4], y: 2.62, power: 9, shade: 'spot' }, { at: [18.2, 5.4], y: 2.62, power: 9, shade: 'spot' }, { at: [20.3, 5.4], y: 2.62, power: 9, shade: 'spot' },
    { at: [12.5, 3], y: 1.95, power: 7, shade: 'paper' },
    { at: [11.3, 0.95], y: 1.95, power: 4, shade: 'cone' },
    { at: [17.6, 1.6], y: 1.85, power: 6, shade: 'cone' }, { at: [20.6, 1.6], y: 1.85, power: 6, shade: 'cone' },
    { at: [10.8, 5.3], y: 1.85, power: 6, shade: 'cone' },
  ],
  guests: [
    { at: [11.75, 3], turn: -90, ...SIT, isWarm: true }, { at: [13.25, 3], turn: 90, ...SIT, isWarm: true }, { at: [12.5, 3.75], turn: 0, ...SIT, isWarm: true },
    { at: [16.95, 1.6], turn: -90, ...SIT, isWarm: true },
    { at: [11.35, 1.4], turn: 0, seat: 0.65, act: 'sit' },
  ],
  staff: [
    { at: [TILL, 6], turn: 0, act: 'serve', who: 'w9' },
    { at: [20.2, 6.05], turn: 180, act: 'serve', who: 'm10' },
    { at: [16.5, 6.1], turn: 15, act: 'idle', who: 'm11' },
  ],
  visits: {
    order: { at: [TILL, 4.4], turn: 180 },
    seats: [{ at: [18.25, 1.6], turn: 90, seat: 0.47 }, { at: [19.95, 1.6], turn: -90, seat: 0.47 }, { at: [10.8, 4.65], turn: 180, seat: 0.47 }, { at: [12, 1.4], turn: 0, seat: 0.65 }],
  },
}
