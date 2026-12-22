/**
 * Hand-made landmarks. Each module exports `ids` from OpenStreetMap and `build(ctx, site)`.
 * Optional exports: `deck(site)` for a surface that people walk on, `keepOut(site)` for
 * outlines outside the footprint, and `replaces` for map items that the module draws itself.
 * A module adds its own colliders. One new line here is enough to add a landmark. A site
 * that the map lacks also needs its outline in sites.js.
 */
export * as townHall from '../city/townHall.js'
export * as anatomicalTheatre from './anatomicalTheatre.js'
export * as angelsBridge from './angelsBridge.js'
export * as atlantis from './atlantis.js'
export * as cathedral from './cathedral.js'
export * as catholicChurch from './catholicChurch.js'
export * as cityWall from './cityWall.js'
export * as devilsBridge from './devilsBridge.js'
export * as dorpat from './dorpat.js'
export * as gunpowderCellar from './gunpowderCellar.js'
export * as kaarsild from './kaarsild.js'
export * as kissingHill from './kissingHill.js'
export * as kroonuaiaSild from './kroonuaiaSild.js'
export * as leaningHouse from './leaningHouse.js'
export * as memorials from './memorials.js'
export * as observatory from './observatory.js'
export * as palmHouse from './palmHouse.js'
export * as plasku from './plasku.js'
export * as playground from './playground.js'
export * as rahuSild from './rahuSild.js'
export * as rotund from './rotund.js'
export * as stJohnsChurch from './stJohnsChurch.js'
export * as stLukesChurch from './stLukesChurch.js'
export * as supremeCourt from './supremeCourt.js'
export * as tasku from './tasku.js'
export * as tennis from './tennis.js'
export * as tigutorn from './tigutorn.js'
export * as turuhoone from './turuhoone.js'
export * as universityMain from './universityMain.js'
export * as uspenskiChurch from './uspenskiChurch.js'
export * as vabadussild from './vabadussild.js'
export * as vanemuine from './vanemuine.js'
