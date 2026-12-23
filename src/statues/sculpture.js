import { Clay } from './Clay.js'
import { addArms, addHand, addJacket, addLegs, addShoes, addTrunk, on } from './body.js'
import { addHead } from './head.js'
import { joints } from './pose.js'

/**
 * What a sculptor works with. `body` gets cells of about 2 cm and `fine` cells of about 1 cm, for heads and hands.
 * `bars` are too thin for cells: { points, r }. `sheets` are thin surfaces: { position, index }.
 */
export class Studio {
  body = new Clay()
  fine = new Clay()
  bars = []
  sheets = []

  within(...place) {
    return Object.assign(Object.create(Studio.prototype), this, { body: this.body.within(...place), fine: this.fine.within(...place) })
  }

  bar(points, r) {
    this.bars.push({ points: points.map((p) => this.fine.point(p)), r: r * this.fine.place.scale })
    return this
  }

  pose(pose) {
    return new Figure(this, joints(pose))
  }
}

/** One person in a pose. Each call adds a part of the body or of the clothes. */
class Figure {
  constructor(studio, j) {
    Object.assign(this, { studio, j })
  }

  legs(options) {
    addLegs(this.studio.body, this.j, options)
    addShoes(options?.bare ? this.studio.fine : this.studio.body, this.j, options)
    return this
  }

  trunk(options) {
    addTrunk(this.studio.body, this.j, options)
    return this
  }

  arms(options) {
    addArms(this.studio.body, this.j, options)
    return this
  }

  jacket(options) {
    addJacket(this.studio.body, this.studio.fine, this.j, options)
    return this
  }

  hand(side, options) {
    const { wrist, s } = this.j[side]
    addHand(this.studio.fine, wrist, s, options)
    return this
  }

  head(look) {
    addHead(on(this.studio.fine, this.j.skull), look)
    return this
  }

  /** The two kinds of clay with the coordinates of the chest, the hips or the head. */
  on(part) {
    return { body: on(this.studio.body, this.j[part]), fine: on(this.studio.fine, this.j[part]) }
  }
}

/** Parts to turn into meshes. A `simple` one is for a distant view, and only its thin surfaces differ. `cell` is the size of the cells of the finest mesh. */
export function sculpt(draw, simple = false) {
  const studio = Object.assign(new Studio(), { simple })
  const { cells = [0.027, 0.0112], ...rest } = draw(studio) ?? {}
  const parts = [studio.body, studio.fine].map(({ solids }, i) => ({ solids, cell: cells[i] })).filter(({ solids }) => solids.length)
  return { parts, bars: studio.bars, sheets: studio.sheets, ...rest }
}
