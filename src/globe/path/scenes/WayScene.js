import { Outfit } from '../../../scenes/wear/Outfit.js'
import { act, createFigure } from '../figures.js'

/** Figures that come in one frame, because the choice of each takes time. */
const PER_FRAME = 2

/**
 * A small scene with figures that stands frozen until its place wakes. `plan` is { at: [x, z], sight, cast, play }:
 * - The figures exist while the player is within `sight` metres of `at`.
 * - Each one in `cast` is { ids or child, at: [x, z], high, to: [x, z], does }. `ids` are characters of felt/folk, `high` is a floor above the snow, `to` is where it looks, and `does` is its act.
 * - play({ figures, seconds, dt, player, walk, ... }) moves them. Without it each one does its act. `seconds` count since the place woke in this visit.
 * - dress(outfit) puts things into their hands, see scenes/wear. The scene makes them before the start, and all of them are one mesh.
 * - `colliders` are obstacles, as in player/Walker.js.
 */
export class WayScene {
  people = []
  bodies = []
  #figures = []
  #seconds = 0
  #outfit = null

  constructor({ city: { terrain }, people, ...world }, wake, plan) {
    Object.assign(this, { terrain, world, wake, plan, everybody: people, tools: plan.prepare?.({ terrain, ...world }) ?? {} })
  }

  /** The cover of the page waits for the models of a scene. */
  async prepare() {
    await this.tools.ready
  }

  hide() {
    this.tools.rest?.()
  }

  get colliders() {
    return this.plan.colliders ?? []
  }

  get concerts() {
    return this.tools.concerts ?? []
  }

  /** loadEncounters.js calls it behind the cover of the page. */
  async prepare() {
    const cast = this.everybody()?.cast
    if (!this.plan.dress || !cast) return
    this.#invite(cast, Infinity)
    const outfit = new Outfit(this.#figures)
    this.plan.dress(outfit)
    const mesh = outfit.mesh(this.world.cloth)
    this.world.scene.add(mesh)
    this.#outfit = { outfit, mesh }
    this.#outfit.outfit.update(0)
  }

  hide() {
    if (this.#outfit) this.#outfit.mesh.visible = false
  }

  /** Some more of the figures come. */
  #invite(cast, most) {
    const { plan, terrain: { walk } } = this
    const figures = this.#figures
    for (const one of plan.cast.slice(figures.length, figures.length + most)) {
      const { at: [x, z], to, high = 0, ...rest } = one
      figures.push(createFigure(cast, { x, z, y: walk(x, z, 50) + high }, { ...rest, heading: to ? Math.atan2(to[0] - x, to[1] - z) : 0, home: one }))
    }
  }

  update(dt, player) {
    const { plan, wake, terrain: { walk }, tools } = this
    const cast = this.everybody()?.cast
    const isNear = Math.hypot(player.x - plan.at[0], player.z - plan.at[1]) < plan.sight
    if (!cast || !isNear) {
      this.people = []
      this.hide()
      return void tools.rest?.()
    }
    const figures = this.#figures
    this.#invite(cast, PER_FRAME)
    this.people = figures
    if (figures.length < plan.cast.length) return
    const isAwake = wake.isAwake(...plan.at)
    if (!isAwake && this.#seconds) this.#goHome()
    this.#seconds = isAwake ? this.#seconds + dt : 0
    const now = { figures, seconds: this.#seconds, isAwake, dt, player, walk, wake, ...tools }
    if (plan.play) plan.play(now)
    else if (isAwake) for (const figure of figures) act(figure, figure.does ?? 'idle', dt)
    if (!this.#outfit) return
    this.#outfit.mesh.visible = true
    this.#outfit.outfit.update(dt)
  }

  /** The town was frozen again. */
  #goHome() {
    for (const figure of this.#figures) {
      const { at: [x, z], to, high = 0 } = figure.home
      Object.assign(figure, { x, z, y: this.terrain.walk(x, z, 50) + high, heading: to ? Math.atan2(to[0] - x, to[1] - z) : 0, state: null })
    }
    this.tools.rest?.()
  }
}
