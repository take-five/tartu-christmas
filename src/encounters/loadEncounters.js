import { Caretaker } from '../caretaker/Caretaker.js'
import { IceFishing } from '../iceFishing/IceFishing.js'
import { Mitten } from '../mitten/Mitten.js'
import { rng } from '../random.js'
import { clothMaterial } from '../scenes/wear/cloth.js'
import { Tractor } from '../tractor/Tractor.js'
import { WindowCat } from '../windowCat/WindowCat.js'

/**
 * Small things that the player comes across: { update(dt, player) }. Each one exists only near the player.
 * An encounter with people also has `people` and `bodies`, as people.js wants them, one with obstacles has `colliders`,
 * and one with an engine has `heard`, as src/sound/Vehicles.js wants it.
 * `world.people()` returns the loaded people or null, and `world.more(parts)` adds the encounters of another world.
 * Where `world.isStill(x, z)` is true, none of those of the city comes near the player.
 */
export function loadEncounters(world) {
  const random = rng(Date.now())
  const parts = { ...world, random, cloth: clothMaterial(world.field) }
  const own = world.more?.(parts) ?? {}
  const encounters = { cat: new WindowCat(parts), mitten: new Mitten(parts), fishing: new IceFishing(parts), caretaker: new Caretaker(parts), tractor: new Tractor(parts), ...own }
  const all = Object.values(encounters)
  const withPeople = all.filter(({ people }) => people)
  return {
    ...encounters,
    get colliders() {
      return all.flatMap(({ colliders }) => colliders ?? [])
    },
    get heard() {
      return all.flatMap(({ heard }) => heard ?? [])
    },
    update(dt, player) {
      const isStill = world.isStill(player.x, player.z)
      for (const encounter of isStill ? Object.values(own) : all) encounter.update(dt, player)
      const people = world.people()
      if (people) people.residents = withPeople
    },
  }
}
