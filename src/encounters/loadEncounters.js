import { Caretaker } from '../caretaker/Caretaker.js'
import { IceFishing } from '../iceFishing/IceFishing.js'
import { Mitten } from '../mitten/Mitten.js'
import { rng } from '../random.js'
import { clothMaterial } from '../scenes/wear/cloth.js'
import { WindowCat } from '../windowCat/WindowCat.js'

/**
 * Small things that the player comes across: { update(dt, player) }. Each one exists only near the player.
 * An encounter with people also has `people` and `bodies`, as people.js wants them, and one with obstacles has `colliders`.
 * `world.people()` returns the loaded people or null.
 */
export function loadEncounters(world) {
  const random = rng(Date.now())
  const parts = { ...world, random, cloth: clothMaterial(world.field) }
  const encounters = { cat: new WindowCat(parts), mitten: new Mitten(parts), fishing: new IceFishing(parts), caretaker: new Caretaker(parts) }
  const all = Object.values(encounters)
  const withPeople = all.filter(({ people }) => people)
  return {
    ...encounters,
    get colliders() {
      return all.flatMap(({ colliders }) => colliders ?? [])
    },
    update(dt, player) {
      for (const encounter of all) encounter.update(dt, player)
      const people = world.people()
      if (people) people.residents = withPeople
    },
  }
}
