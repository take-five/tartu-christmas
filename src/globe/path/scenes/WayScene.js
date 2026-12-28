import { act, createFigure } from '../figures.js'

/** Figures that come in one frame, because the choice of each takes time. */
const PER_FRAME = 2

/**
 * A small scene with figures that stands frozen until its place wakes. `plan` is { at: [x, z], sight, cast, play }:
 * - The figures exist while the player is within `sight` metres of `at`.
 * - Each one in `cast` is { ids or child, at: [x, z], high, to: [x, z], does }. `ids` are characters of felt/folk, `high` is a floor above the snow, `to` is where it looks, and `does` is its act.
 * - play({ figures, seconds, dt, player, walk, ... }) moves them. Without it each one does its act. `seconds` count since the place woke in this visit.
 * - `colliders` are obstacles, as in player/Walker.js.
 */
export class WayScene {
  people = []
  bodies = []
  #figures = []
  #seconds = 0

  constructor({ city: { terrain }, people, ...world }, wake, plan) {
    Object.assign(this, { terrain, wake, plan, everybody: people, tools: plan.prepare?.({ terrain, ...world }) ?? {} })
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

  update(dt, player) {
    const { plan, wake, terrain: { walk }, tools } = this
    const cast = this.everybody()?.cast
    const isNear = Math.hypot(player.x - plan.at[0], player.z - plan.at[1]) < plan.sight
    if (!cast || !isNear) {
      this.people = []
      return void tools.rest?.()
    }
    const figures = this.#figures
    for (const one of plan.cast.slice(figures.length, figures.length + PER_FRAME)) {
      const { at: [x, z], to, high = 0, ...rest } = one
      figures.push(createFigure(cast, { x, z, y: walk(x, z, 50) + high }, { ...rest, heading: to ? Math.atan2(to[0] - x, to[1] - z) : 0, home: one }))
    }
    this.people = figures
    if (figures.length < plan.cast.length) return
    const isAwake = wake.isAwake(...plan.at)
    if (!isAwake && this.#seconds) this.#goHome()
    this.#seconds = isAwake ? this.#seconds + dt : 0
    const now = { figures, seconds: this.#seconds, isAwake, dt, player, walk, wake, ...tools }
    if (plan.play) plan.play(now)
    else if (isAwake) for (const figure of figures) act(figure, figure.does ?? 'idle', dt)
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
