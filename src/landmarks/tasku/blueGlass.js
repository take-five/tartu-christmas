import { rgb } from '../../geo/MeshBuilder.js'
import { curtain } from '../parts/building.js'

export const SKY = [0.018, 0.042, 0.105]
export const MULLION = rgb('#5f7796')

/** Glass front with a closed blue pane in each floor. */
export const blueGlass = (ctx, wall, options) => curtain(ctx, wall, { spandrel: 0.3, bay: 1.4, colour: MULLION, sky: SKY, shelves: false, ...options })
