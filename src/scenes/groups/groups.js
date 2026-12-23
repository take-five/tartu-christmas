import { folkDress } from './folkDress.js'
import { kindergarten } from './kindergarten.js'
import { shoppers } from './shoppers.js'
import { students } from './students.js'
import { treeCarriers } from './treeCarriers.js'
import { WAYS } from './ways.js'

/** All groups that walk through the centre: { id, name, pace, members, ways, isOneWay, isTied, until }. */
export const GROUPS = Object.entries({ folkDress, students, kindergarten, shoppers, treeCarriers }).map(([id, group]) => ({ id, ways: WAYS[id], ...group }))
