/** A plain wooden house 1.9 km south of the square. The page has this room only with `npm run dev` and `?city&room`. */
export const TEST_ROOM = {
  name: 'test',
  house: 723830,
  wall: [[-391.2, 1865.7], [-391.9, 1882.7]],
  plan: [[3.5, 0.35], [13.5, 0.35], [13.5, 7], [3.5, 7]],
  rise: 0.15,
  height: 2.6,
  doors: [{ u: 8.5, w: 1.1, h: 2.1, colour: '#33463d' }],
  windows: [{ u: 5.8, w: 1.7, y: 0.75, h: 1.35 }, { u: 11.2, w: 1.7, y: 0.75, h: 1.35 }],
  colours: { floor: '#8a5f3c', wall: '#c9b48e', dado: '#4f5f4a', ceiling: '#d8d2c4', frame: '#ebe6da' },
  flooring: 'boards',
  furniture: [
    { kind: 'counter', at: [6, 5.4], w: 3.6 },
    { kind: 'shelf', at: [6, 6.8], w: 3.4 },
    { kind: 'table', at: [5, 1.5] }, { kind: 'chair', at: [4.35, 1.5], turn: -90 }, { kind: 'chair', at: [5.65, 1.5], turn: 90 },
    { kind: 'table', at: [11.8, 1.6] }, { kind: 'chair', at: [11.15, 1.6], turn: -90 }, { kind: 'chair', at: [12.45, 1.6], turn: 90 },
    { kind: 'table', at: [11.8, 4.6] }, { kind: 'chair', at: [11.15, 4.6], turn: -90 },
    { kind: 'bench', at: [13.15, 4.6], w: 2, turn: 90 },
  ],
  lamps: [{ at: [6, 5.2] }, { at: [8.5, 3] }, { at: [11.8, 4.6] }, { at: [11.8, 1.6] }, { at: [5, 1.5] }],
  guests: [{ at: [4.35, 1.5], turn: -90, seat: 0.47, act: 'sit' }, { at: [11.15, 4.6], turn: -90, seat: 0.47, act: 'sit' }],
  staff: [{ at: [6, 6.1], turn: 0, act: 'serve' }],
}
