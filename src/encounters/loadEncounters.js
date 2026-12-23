import { Mitten } from '../mitten/Mitten.js'
import { rng } from '../random.js'
import { WindowCat } from '../windowCat/WindowCat.js'

/**
 * Small things that the player comes across: { update(dt, player) }. Each one exists only near the player.
 * They have other places on each visit.
 */
export function loadEncounters(world) {
  const random = rng(Date.now())
  const encounters = { cat: new WindowCat({ ...world, random }), mitten: new Mitten({ ...world, random }) }
  return {
    ...encounters,
    update(dt, player) {
      for (const encounter of Object.values(encounters)) encounter.update(dt, player)
    },
  }
}
