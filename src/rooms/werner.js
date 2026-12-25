/**
 * The cafe Werner, Ülikooli 11, on the ground floor. The door and the windows are those of data/fronts/68816.json.
 * The user confirmed a drawing of this plan on 25 December 2026. The drawing and the things in the room are from guest photos of 2018 to 2022.
 * The room behind the counter, the entrance and the exact sizes are guesses, see GUESSES.md. The hall with the chandelier is upstairs and is not built.
 */
const [LEFT, RIGHT, STREET, END] = [13.1, 21.8, 0.5, 14.3]
/** The wall with the red door, the wall behind the counter, and the wall between the counter room and the room behind. */
const [RED_WALL, SHELF_WALL, BACK, THICK] = [5.6, 15.95, 10.7, 0.15]
/** The left wall of the room behind, and the way into it. */
const [ROOM, WAY] = [17.7, [18.7, 20]]
/** The end of a wall beside the stairs, with a poster to the street. */
const [PIER, PIER_TO] = [6, 6.6]
const PIER_LEFT = 20.75
const HEIGHT = 3.5
const [WALLS, WHITE] = ['#c3baa8', '#d9d5cb']
/** The middle of the long case and of the pay desk. Both look to the way in. */
const CASE = 17.84
const TILL = 9.05
const FOOT = 9.9
const STAIRS = { steps: 17, run: 0.194, rise: HEIGHT / 17 }
const STAIRS_AT = (PIER_LEFT + RIGHT) / 2

const WINDOWS = [14.6, 16.9, 19.1]
const CUP = { y: 2.12, power: 6.5, shade: 'cup', colour: '#ffdcb0' }
const SCONCE = { y: 1.9, power: 7, shade: 'sconce', colour: '#ffd6a6' }
const SEAT = { seat: 0.47 }
const SIT = { ...SEAT, act: 'sit' }
/** A part of a thick inner wall, from u0, v0 to u1, v1. */
const block = (u0, v0, u1, v1, colour = WALLS) => ({ kind: 'pier', at: [(u0 + u1) / 2, (v0 + v1) / 2], w: u1 - u0, thick: v1 - v0, h: HEIGHT, colour })
/** A part of the ceiling that is lower. */
const drop = (u0, v0, u1, v1, y0, colour = WHITE) => ({ kind: 'beam', at: [(u0 + u1) / 2, (v0 + v1) / 2], w: u1 - u0, thick: v1 - v0, y0, y1: HEIGHT - 0.002, colour })
const seat = (kind, u, v, turn) => ({ kind, at: [u, v], turn })
/** A round table with a chair on its left and on its right. */
const round = (u, v) => [{ kind: 'table', r: 0.4, top: 'oakRound', at: [u, v] }, seat('bentChair', u - 0.66, v, -90), seat('bentChair', u + 0.66, v, 90)]
/** The small tables beside the stairs leave a way for two people along the counter. */
const ASIDE = 20.35

export const WERNER = {
  name: 'werner',
  house: 68816,
  isDescribed: true,
  isBaked: true,
  wall: [[-100.47, -52.69], [-91.69, -32.31]],
  plan: [[LEFT, STREET], [RIGHT, STREET], [RIGHT, END], [LEFT, END]],
  rise: 0.13,
  height: HEIGHT,
  well: { u0: PIER_LEFT, v0: PIER_TO, v1: 8.7, front: 5.2 },
  doors: [{ u: 21.1, w: 1.2, h: 3.1, double: true, transom: 2.36, colour: '#5d4a45' }],
  windows: WINDOWS.map((u) => ({ u, y: 0.63, w: 1.35, h: 2.5, panes: 'low' })),
  colours: { floor: '#4b4c50', wall: WALLS, dado: null, ceiling: WHITE, frame: '#e2dccf', bars: '#ebe9e2' },
  flooring: 'stone',
  furniture: [
    // The rooms of the staff are behind these walls.
    block(LEFT, RED_WALL, SHELF_WALL, END), block(SHELF_WALL, RED_WALL, 16.5, 6.15), block(SHELF_WALL, BACK, ROOM, END),
    block(ROOM, BACK, WAY[0], BACK + THICK), block(WAY[1], BACK, RIGHT, BACK + THICK), drop(WAY[0], BACK, WAY[1], BACK + THICK, 2.35, WALLS),
    block(PIER_LEFT, PIER, RIGHT, PIER_TO),
    // The ceiling is lower in two places, and a beam lies between the front of the room and the counter.
    drop(LEFT, 2.5, 17.6, 5.4, 3.12), drop(LEFT, 5.4, RIGHT, 5.75, 3.0),
    ...[[18.6, 3.4], [19.4, 7.6], [15.2, 1.6]].map((at) => ({ kind: 'vent', at, y: HEIGHT })), { kind: 'vent', at: [16.4, 4.2], y: 3.12 },
    { kind: 'alarm', at: [20.3, 5.4], y: 3.06 },

    // The counter.
    { kind: 'oakEnd', at: [16.98, 4.95], w: 0.84, depth: 0.8 },
    { kind: 'saucers', at: [17.02, 4.8], y: 1.08, piles: 3 },
    { kind: 'giftCase', at: [17.93, 5.02], turn: -62, w: 0.8 },
    { kind: 'cakeCase', at: [CASE, 7], turn: -90, w: 2.6 },
    { kind: 'payDesk', at: [CASE, 9.1], turn: -90, w: 1.6, word: 'Werner' },
    { kind: 'till', at: [CASE, TILL], turn: -90, y: 1 },
    { kind: 'cupboard', at: [SHELF_WALL, 8], turn: -90, w: 3.6 },
    { kind: 'coffee', at: [SHELF_WALL + 0.27, 7.7], turn: 90, y: 0.9 },
    { kind: 'saucers', at: [SHELF_WALL + 0.27, 9.2], turn: -90, y: 0.9 },
    { kind: 'bottleShelf', at: [SHELF_WALL, 7.8], turn: -90, w: 3, y: 1.62 },
    { kind: 'blackboard', at: [16.5, 5.87], turn: -90, w: 0.44, h: 0.95, y: 1.5, rows: ['Kohv', 'Tee', 'Kakao', null, 'Vein', 'Siider'] },
    { kind: 'courtWindow', at: [16.68, BACK], w: 1.1, h: 1.3, y: 1.05 },
    { kind: 'ribMat', at: [19.1, 7.1], w: 1.25, long: 4.6 }, { kind: 'ribMat', at: [21.1, 1.35], w: 1.15, long: 1.4 },

    // The front of the room.
    { kind: 'redDoor', at: [14.5, RED_WALL] },
    { kind: 'carvedShelf', at: [15.65, RED_WALL], y: 1.95 }, { kind: 'hearts', at: [15.65, RED_WALL], y: 1.45 },
    { kind: 'photographs', at: [LEFT, 2.6], turn: -90, y: 1.3, w: 0.6, h: 0.85 },
    ...round(14.35, 1.55), ...round(16.65, 1.55), ...round(18.95, 1.55), ...round(14.45, 3.75),
    ...WINDOWS.flatMap((u) => [
      { kind: 'radiator', at: [u, STREET], turn: 180, w: 1.1, h: 0.38 },
      { kind: 'lightStrings', at: [u, 0.4], turn: 180, w: 1.2, y: 3.08, h: 1.9 },
      { kind: 'garland', at: [u, STREET + 0.02], turn: 180, w: 1.5, y: 3.24 },
    ]),

    // The stairs and the wall in front of them.
    { kind: 'stairs', at: [STAIRS_AT, FOOT], w: RIGHT - PIER_LEFT, ...STAIRS },
    { kind: 'cord', at: [STAIRS_AT, FOOT + 0.2], turn: 180, sign: 'SULETUD' },
    { kind: 'housePoster', at: [21.28, PIER], w: 0.9, h: 2.2, y: 0.55 },
    { kind: 'hooks', at: [PIER_LEFT, 6.3], turn: 90, w: 0.56, y: 1.85, colour: '#191817', coats: ['newspapers', 'coatGreen'] },
    { kind: 'mirrorCabinet', at: [PIER_LEFT, 6.98], turn: 90 },
    { kind: 'leafMenu', at: [20.38, BACK], w: 0.62, h: 1.35, y: 1.15, rows: ['Werner', null, 'Omlett', 'Supp', 'Salat', 'Pasta', 'Juustupirukas', null, 'Koogid', 'Pirukad', 'Kohv', 'Tee'] },
    { kind: 'table', r: 0.36, top: 'oakSmall', at: [ASIDE, 8.2] }, seat('shellChair', ASIDE, 7.58, 180), seat('shellChair', ASIDE, 8.82, 0),
    { kind: 'table', r: 0.36, top: 'oakSmall', at: [ASIDE, 9.75] }, seat('shellChair', ASIDE, 10.37, 0),

    // The room behind.
    { kind: 'cafeTable', at: [18.8, 13.3], twig: true }, seat('leatherChair', 18.1, 13.3, -90), seat('leatherChair', 19.5, 13.3, 90),
    { kind: 'cafeTable', at: [21.1, 12.1], twig: true }, seat('leatherChair', 21.1, 11.4, 180), seat('leatherChair', 21.1, 12.8, 0),
    { kind: 'fields', at: [19.75, END], w: 3.9, y: 0.35, h: 2.75 }, { kind: 'fields', at: [RIGHT, 12.58], turn: 90, w: 3.2, y: 0.35, h: 2.75 }, { kind: 'fields', at: [ROOM, 12.58], turn: -90, w: 3.2, y: 0.35, h: 2.75 },
    { kind: 'landscape', at: [19.75, END], w: 1.1, h: 0.8, y: 1.3 },
    { kind: 'tree', at: [21.25, 13.75], h: 2 },
  ],
  lamps: [
    { at: [17, 4.8], ...CUP }, { at: [CASE, 6.3], ...CUP }, { at: [CASE, 7.7], ...CUP }, { at: [CASE, TILL], ...CUP },
    { at: [15.4, 2.9], ...CUP, y: 2.25, power: 8 }, { at: [19.9, 2.9], ...CUP, y: 2.25, power: 8 },
    { at: [20, 8.4], y: 2.6, power: 6, shade: 'spot', colour: '#ffdcb0' },
    { at: [19.75, END - 0.16], ...SCONCE, y: 2.35, power: 14 },
  ],
  guests: [
    { at: [13.69, 1.55], turn: -90, ...SIT, isWarm: true, meal: ['cup'] }, { at: [15.01, 1.55], turn: 90, ...SIT, isWarm: true, meal: ['cup', 'cake'] },
    { at: [18.29, 1.55], turn: -90, ...SIT, isWarm: true, meal: ['cup'] },
    { at: [ASIDE, 8.82], turn: 0, ...SIT, isWarm: true, meal: ['cup'] },
    { at: [18.1, 13.3], turn: -90, ...SIT, isWarm: true, table: 0.75, meal: ['cup'] }, { at: [19.5, 13.3], turn: 90, ...SIT, isWarm: true, table: 0.75, meal: ['blackCup', 'cake'] },
  ],
  staff: [
    { at: [17.05, TILL], turn: -90, act: 'serve', who: 'w12' },
    { at: [16.95, 6.75], turn: -80, act: 'idle', who: 'w10' },
    { at: [17.02, 7.7], turn: 90, act: 'serve', who: 'm6' },
  ],
  visits: {
    meal: ['cup'],
    order: { at: [18.75, TILL], turn: 90 },
    seats: [{ at: [17.31, 1.55], turn: 90, ...SEAT }, { at: [15.99, 1.55], turn: -90, ...SEAT }, { at: [ASIDE, 7.58], turn: 180, ...SEAT }, { at: [21.1, 11.4], turn: 180, ...SEAT }],
  },
}
