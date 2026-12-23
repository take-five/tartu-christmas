import { MeshBuilder } from '../../src/geo/MeshBuilder.js'

/** Makes MeshBuilder remember which lines of the source made each triangle, in the field `source` of its arrays. */
export function rememberSources() {
  Error.stackTraceLimit = 12
  const { poly, add, arrays } = MeshBuilder.prototype
  const remember = (make) => function (...values) {
    const from = this.index.length
    make.apply(this, values)
    const stack = {}
    Error.captureStackTrace(stack)
    const lines = stack.stack.split('\n').filter((l) => l.includes('/src/') && !l.includes('MeshBuilder'))
    const source = lines.slice(0, 4).map((l) => l.replace(/.*\/src\//, '').replace(/:\d+\)?$/, '')).join(' < ')
    this.source ??= []
    for (let i = from; i < this.index.length; i += 3) this.source[i / 3] ??= source
  }
  MeshBuilder.prototype.poly = remember(poly)
  MeshBuilder.prototype.add = remember(add)
  MeshBuilder.prototype.arrays = function () {
    return { ...arrays.call(this), source: this.source ?? [] }
  }
}
