import { Caretaker } from '../caretaker/Caretaker.js'
import { IceFishing } from '../iceFishing/IceFishing.js'
import { Mitten } from '../mitten/Mitten.js'
import { rng } from '../random.js'
import { missingAfter } from '../render/loading.js'
import { clothMaterial } from '../scenes/wear/cloth.js'
import { Tractor } from '../tractor/Tractor.js'
import { WindowCat } from '../windowCat/WindowCat.js'

/**
 * Small things that the player comes across: { update(dt, player) }. Each one exists only near the player.
 * An encounter with people also has `people` and `bodies`, as people.js wants them, one with obstacles has `colliders`,
 * one with an engine has `heard`, as src/sound/Vehicles.js wants it, and one with music has `concerts`, as src/sound/Concerts.js wants them.
 * `world.people()` returns the loaded people or null, and `world.more(parts)` adds the encounters of another world.
 * Where `world.isStill(x, z)` is true, none of those of the city comes near the player.
 */
export function loadEncounters(world) {
  const random = rng(Date.now())
  const parts = { ...world, random, cloth: clothMaterial(world.field) }
  const own = world.more?.(parts) ?? {}
  const encounters = { cat: new WindowCat(parts), mitten: new Mitten(parts), fishing: new IceFishing(parts), caretaker: new Caretaker(parts), tractor: new Tractor(parts), ...own }
  const all = Object.values(encounters)
  /** Those that the player can meet since the start. What is only prepared is not an obstacle. */
  let met = Object.values(own)
  const withPeople = all.filter(({ people }) => people)
  return {
    ...encounters,
    get colliders() {
      return met.flatMap(({ colliders }) => colliders ?? [])
    },
    get heard() {
      return all.flatMap(({ heard }) => heard ?? [])
    },
    get concerts() {
      return all.flatMap(({ concerts }) => concerts ?? [])
    },
    /** Makes everything before the player is near. `draw` shows it once behind the cover of the page. What is not there at the `deadline` comes later. */
    async prepare(draw, deadline) {
      const ready = []
      let isOver = false
      const coming = Object.entries(encounters).filter(([, { prepare }]) => prepare).map(([name, encounter]) => [name, encounter.prepare().then(() => (isOver ? encounter.hide() : ready.push(encounter)), (error) => console.warn('An encounter is missing:', error))])
      const missing = await missingAfter(deadline, Object.fromEntries(coming))
      isOver = true
      if (missing.length) console.warn('These encounters come later:', ...missing)
      await draw()
      for (const encounter of ready) encounter.hide()
    },
    update(dt, player) {
      const isStill = world.isStill(player.x, player.z)
      if (!isStill) met = all
      for (const encounter of isStill ? Object.values(own) : all) encounter.update(dt, player)
      const people = world.people()
      if (people) people.residents = withPeople
    },
  }
}
