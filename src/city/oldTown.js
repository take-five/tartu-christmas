import { inside } from '../geo/polygon.js'

/** The streets between the hill and the river, where paving and lanterns are usual. */
export const OLD_TOWN = [[-330, -330], [-60, -470], [60, -330], [170, -110], [215, 40], [120, 210], [-150, 250], [-330, 60]]
export const inOldTown = (x, z) => inside(OLD_TOWN, x, z)
