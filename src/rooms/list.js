import { Room } from './Room.js'
import { CRUFFIN } from './cruffin.js'
import { EEDEN } from './eeden.js'
import { KARLOVA } from './karlova.js'
import { KAUBAMAJA } from './kaubamaja.js'
import { KVARTAL } from './kvartal.js'
import { TASKU } from './tasku.js'
import { TEST_ROOM } from './testRoom.js'
import { WERNER } from './werner.js'

/** The rooms of the city. `house` is the id of the house or of the landmark. */
export const ROOMS = [new Room(CRUFFIN), new Room(KARLOVA), new Room(WERNER), new Room(KAUBAMAJA), new Room(KVARTAL), new Room(TASKU), new Room(EEDEN)]

/** Adds the room for development. The page and its worker each call it before they build the city. */
export function addTestRoom() {
  if (!ROOMS.some((room) => room.name === TEST_ROOM.name)) ROOMS.push(new Room(TEST_ROOM))
}

/** A room can go on into other houses, `also`. */
export const roomsOf = (house) => ROOMS.filter((room) => room.house === house || room.also?.includes(house))
