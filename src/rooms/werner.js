/**
 * The cafe Werner, Ülikooli 11. The door and the windows are those of data/fronts/68816.json.
 * The case of cakes with its cup lamps, the olive wainscot, the gilt mirrors, the lines on the walls, the opening with curtains, the chandelier
 * and the kinds of furniture are from photos of 2017 to 2023 on https://werner.ee and https://visittartu.com/objekt/cafe-werner/, seen on 2026-12-25.
 * No source shows the plan. The sizes, and the hall with the painting behind the first room, are a guess, see GUESSES.md.
 */
const COUNTER = 4.4
const TILL = 16.6
const [LEFT, RIGHT, STREET, BACK] = [13.1, 21.8, 0.5, 11]
/** The wall between the two rooms, and the left end of the hall. The kitchen is left of it. */
const [WALL, HALL, THICK] = [6.2, 16.9, 0.4]
const HEIGHT = 3.5
const WALLS = '#dfd2b8'
/** The middle of the hall and of the way into it. */
const MIDDLE = (HALL + RIGHT) / 2
const WAY = 3.5
/** The photo shows cards with prices. Prices change, so the page has the words only. */
const GOODS = [['Banoffe', 'cakeNut'], ['Toorjuustukook', 'cakeCream'], ['Kohupiimakook', 'cakeBerry'], ['Šokolaaditort', 'cakeChocolate'], ['Punane samet', 'cakeRed']]

const WINDOWS = [14.6, 16.9, 19.1]
const CUP = { y: 2, power: 7.5, shade: 'cup', colour: '#ffd3a0' }
const DRUM = { y: 1.9, power: 6, shade: 'drum', colour: '#ffcf9a' }
const CREAM = { y: 1.9, power: 5.5, shade: 'cream', colour: '#ffd6a6' }
const SEAT = { seat: 0.47 }
const SIT = { ...SEAT, act: 'sit' }
const shell = (u, v, turn) => ({ kind: 'shellChair', at: [u, v], turn })
const velvet = (u, v, turn, arms) => ({ kind: 'velvetChair', at: [u, v], turn, arms })
/** A part of a thick inner wall, from u0, v0 to u1, v1. */
const block = (u0, v0, u1, v1) => ({ kind: 'pier', at: [(u0 + u1) / 2, (v0 + v1) / 2], w: u1 - u0, thick: v1 - v0, h: HEIGHT, colour: WALLS })
/** A piece on the wall at u or v. */
const onRight = (kind, v, w, more) => ({ kind, at: [RIGHT, v], turn: 90, w, ...more })
const onLeft = (kind, u, v, w, more) => ({ kind, at: [u, v], turn: -90, w, ...more })
const SIDE = HALL + 0.7

export const WERNER = {
  name: 'werner',
  house: 68816,
  isDescribed: true,
  isBaked: true,
  wall: [[-100.47, -52.69], [-91.69, -32.31]],
  plan: [[LEFT, STREET], [RIGHT, STREET], [RIGHT, BACK], [LEFT, BACK]],
  rise: 0.13,
  height: HEIGHT,
  doors: [{ u: 21.1, w: 1.2, h: 3.1, double: true, transom: 2.36, colour: '#5d4a45' }],
  windows: WINDOWS.map((u) => ({ u, y: 0.63, w: 1.35, h: 2.5, panes: 'low' })),
  colours: { floor: '#8a5f3e', wall: WALLS, dado: null, ceiling: '#d8d0c0', frame: '#e2dccf', bars: '#ebe9e2' },
  flooring: 'herringbone',
  furniture: [
    block(LEFT, WALL, HALL, BACK), block(HALL, WALL, SIDE, WALL + THICK), block(MIDDLE + WAY / 2, WALL, RIGHT, WALL + THICK),
    { kind: 'portal', at: [MIDDLE, WALL + THICK / 2], w: WAY, thick: THICK, h: HEIGHT, top: 2.85 },
    { kind: 'curtain', at: [MIDDLE - WAY / 2 + 0.33, WALL + THICK + 0.07], h: 2.8, side: -1 }, { kind: 'curtain', at: [MIDDLE + WAY / 2 - 0.33, WALL + THICK + 0.07], h: 2.8, side: 1 },

    // The first room.
    { kind: 'cakeCase', at: [14.6, COUNTER], w: 2.7, goods: GOODS },
    { kind: 'payDesk', at: [16.6, COUNTER], w: 1.3, word: 'WERNER' },
    { kind: 'till', at: [TILL, COUNTER], y: 1 },
    { kind: 'cupboard', at: [15, WALL], w: 3.6 },
    { kind: 'coffee', isSimple: true, at: [15.9, WALL - 0.28], turn: 180, y: 0.9 },
    { kind: 'saucers', at: [14.6, WALL - 0.26], y: 0.9 },
    { kind: 'bottles', at: [14.7, WALL], w: 2.6, y: 1.6 },
    { kind: 'wainscot', at: [13.5, STREET], turn: 180, w: 0.8 }, { kind: 'wainscot', at: [15.75, STREET], turn: 180, w: 0.95 }, { kind: 'wainscot', at: [18, STREET], turn: 180, w: 0.85 }, { kind: 'wainscot', at: [20.14, STREET], turn: 180, w: 0.72 },
    ...WINDOWS.map((u) => ({ kind: 'wainscot', at: [u, STREET], turn: 180, w: 1.35, h: 0.6 })),
    onRight('wainscot', 3.35, 5.7), onLeft('wainscot', LEFT, 3.35, 5.7),
    onRight('fields', 3.8, 4.4, { y: 1.05, h: 2.15, count: 3 }), onLeft('fields', LEFT, 2.35, 3.1, { y: 1.05, h: 2.15, count: 2 }),
    { kind: 'cutMirror', at: [RIGHT, 2.35], turn: 90, y: 1.5 }, { kind: 'cutMirror', at: [RIGHT, 5.25], turn: 90, y: 1.5 },
    { kind: 'photographs', at: [LEFT, 2.35], turn: -90, y: 1.4, w: 0.36, h: 0.5 },
    { kind: 'cornice', at: [(LEFT + RIGHT) / 2, STREET], turn: 180, w: RIGHT - LEFT, y: HEIGHT }, { kind: 'cornice', at: [(LEFT + RIGHT) / 2, WALL], w: RIGHT - LEFT, y: HEIGHT },
    onRight('cornice', (STREET + WALL) / 2, WALL - STREET, { y: HEIGHT }), onLeft('cornice', LEFT, (STREET + WALL) / 2, WALL - STREET, { y: HEIGHT }),
    ...WINDOWS.flatMap((u) => [
      { kind: 'radiator', at: [u, STREET], turn: 180, w: 1.1, h: 0.38 },
      { kind: 'lightStrings', at: [u, 0.4], turn: 180, w: 1.2, y: 3.08, h: 1.9 },
      { kind: 'garland', at: [u, STREET + 0.02], turn: 180, w: 1.5, y: 3.24 },
    ]),
    { kind: 'cafeTable', at: [14.6, 1.4], cups: 2, slice: true, twig: true }, shell(13.94, 1.4, -90), shell(15.26, 1.4, 90),
    { kind: 'cafeTable', at: [16.9, 1.4], cups: 1, twig: true, plant: true }, shell(16.24, 1.4, -90), shell(17.56, 1.4, 90),
    { kind: 'cafeTable', at: [19.05, 1.4], twig: true, plant: true }, shell(18.39, 1.4, -90), shell(19.71, 1.4, 90),
    { kind: 'cafeTable', at: [21.35, 4], plant: true }, shell(21.35, 3.34, 180), shell(21.35, 4.66, 0),
    { kind: 'garland', at: [MIDDLE, WALL], w: 3.6, y: 3.2 },

    // The hall.
    { kind: 'ceilingField', at: [MIDDLE, 8.8], w: 3.3, long: 2.8, y: HEIGHT },
    { kind: 'cornice', at: [MIDDLE, BACK], w: RIGHT - HALL, y: HEIGHT }, { kind: 'cornice', at: [MIDDLE, WALL + THICK], turn: 180, w: RIGHT - HALL, y: HEIGHT },
    onRight('cornice', 8.8, 4.4, { y: HEIGHT }), onLeft('cornice', HALL, 8.8, 4.4, { y: HEIGHT }),
    { kind: 'fields', at: [MIDDLE, BACK], w: 1.9, y: 0.25, h: 2.85 }, { kind: 'fields', at: [HALL + 0.75, BACK], w: 1.5, y: 0.25, h: 2.85 }, { kind: 'fields', at: [RIGHT - 0.75, BACK], w: 1.5, y: 0.25, h: 2.85 },
    onRight('fields', 8.8, 4.2, { y: 0.25, h: 2.85, count: 3 }), onLeft('fields', HALL, 8.8, 4.2, { y: 0.25, h: 2.85, count: 3 }),
    { kind: 'landscape', at: [MIDDLE, BACK], w: 1.05, h: 0.8, y: 1.35 },
    { kind: 'sideboard', at: [HALL + 0.65, BACK], w: 1.1 },
    { kind: 'cafeTable', at: [18.05, 9.55], cups: 2, slice: true, twig: true }, velvet(17.37, 9.55, -90), velvet(18.73, 9.55, 90),
    { kind: 'cafeTable', at: [18.05, 7.85], twig: true, plant: true }, velvet(17.37, 7.85, -90), velvet(18.73, 7.85, 90, true),
    { kind: 'cafeTable', at: [20.75, 8.1], cups: 1, twig: true, plant: true }, velvet(20.07, 8.1, -90, true), velvet(21.43, 8.1, 90),
    { kind: 'tree', at: [21.15, 10.3], h: 2.2 },
  ],
  lamps: [
    { at: [14, COUNTER - 0.1], ...CUP }, { at: [15.3, COUNTER - 0.1], ...CUP }, { at: [TILL, COUNTER - 0.1], ...CUP },
    { at: [15.75, STREET + 0.16], turn: 180, ...DRUM }, { at: [18, STREET + 0.16], turn: 180, ...DRUM },
    { at: [MIDDLE, 8.8], y: 2.55, power: 11, shade: 'chandelier', colour: '#ffd9a8' },
    { at: [MIDDLE - 0.95, BACK - 0.16], ...CREAM }, { at: [MIDDLE + 0.95, BACK - 0.16], ...CREAM },
  ],
  guests: [
    { at: [13.94, 1.4], turn: -90, ...SIT, isWarm: true }, { at: [15.26, 1.4], turn: 90, ...SIT, isWarm: true },
    { at: [16.24, 1.4], turn: -90, ...SIT, isWarm: true },
    { at: [17.37, 9.55], turn: -90, ...SIT, isWarm: true }, { at: [18.73, 9.55], turn: 90, ...SIT, isWarm: true },
    { at: [21.43, 8.1], turn: 90, ...SIT, isWarm: true },
  ],
  staff: [
    { at: [TILL, 5.15], turn: 0, act: 'serve', who: 'w12' },
    { at: [14.7, 5.2], turn: 12, act: 'idle', who: 'w10' },
    { at: [15.75, 5.3], turn: 180, act: 'serve', who: 'm6' },
  ],
  visits: {
    order: { at: [TILL, 3.45], turn: 180 },
    seats: [{ at: [17.56, 1.4], turn: 90, ...SEAT }, { at: [18.39, 1.4], turn: -90, ...SEAT }, { at: [21.35, 3.34], turn: 180, ...SEAT }, { at: [17.37, 7.85], turn: -90, ...SEAT }],
  },
}
