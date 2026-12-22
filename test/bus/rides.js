import { buildTrack } from '../../src/bus/Track.js'
import { read } from '../town/town.js'

export const rides = read('rides')
export const tracks = rides.patterns.map((p) => buildTrack(rides.edges, p))
