/** Prints the plan of the cabin for models.py, so that the seats, rails and doors of the detailed cabin are where the page expects them. */
import { LEVEL, OPENINGS, PANES, SIDE } from '../../src/bus/model/body.js'
import { NEWS, PILLARS, RAIL, RAILS, ROWS, SEAT_POLES } from '../../src/bus/model/cabin.js'
import { BUS } from '../../src/bus/size.js'

console.log(JSON.stringify({ floor: BUS.floor, level: LEVEL, side: SIDE, openings: OPENINGS, panes: PANES, pillars: PILLARS, news: NEWS, rail: RAIL, rails: RAILS, rows: ROWS, seatPoles: SEAT_POLES }))
