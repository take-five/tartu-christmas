/** Measures the time of the graphics chip for whole pictures, when the browser allows it. The results come some pictures later. */
export class GpuTimer {
  #open = []
  times = []

  constructor(gl) {
    this.gl = gl
    this.extension = gl.getExtension('EXT_disjoint_timer_query_webgl2')
  }

  measure(draw) {
    const { gl, extension } = this
    // A slow chip can be several pictures behind.
    if (!extension || this.#open.length > 8) return draw()
    const query = gl.createQuery()
    gl.beginQuery(extension.TIME_ELAPSED_EXT, query)
    try {
      draw()
    } finally {
      gl.endQuery(extension.TIME_ELAPSED_EXT)
      this.#open.push(query)
    }
  }

  /** Call in a later task than `measure`. */
  collect() {
    const { gl, extension } = this
    if (!extension) return
    // The chip changed its clock or did other work, so these times are wrong.
    const isBroken = gl.getParameter(extension.GPU_DISJOINT_EXT)
    while (this.#open.length && gl.getQueryParameter(this.#open[0], gl.QUERY_RESULT_AVAILABLE)) {
      const query = this.#open.shift()
      if (!isBroken) this.times.push(gl.getQueryParameter(query, gl.QUERY_RESULT) / 1e6)
      gl.deleteQuery(query)
    }
  }

  /** Forgets the pictures until now. */
  clear() {
    for (const query of this.#open) this.gl.deleteQuery(query)
    this.#open = []
    this.times = []
  }
}
