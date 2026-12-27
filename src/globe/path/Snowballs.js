import * as THREE from 'three'
import { CRUMBS, Flight } from '../../scenes/stories/Flight.js'

const MOST = 14
const SIZE = 0.085

/** The snowballs of one place with their crumbs, in one draw call. */
export class Snowballs {
  flights = []
  #matrix = new THREE.Matrix4()
  #at = new THREE.Vector3()

  /** `large` is the size of a ball, and 1 is right for a child. */
  constructor(material, { large = 1 } = {}) {
    this.large = large
    const geometry = new THREE.IcosahedronGeometry(1, 1)
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(new Array(geometry.attributes.position.count).fill([0.92, 0.95, 1.1]).flat(), 3))
    this.mesh = Object.assign(new THREE.InstancedMesh(geometry, material, MOST * CRUMBS), { frustumCulled: false })
    this.rest()
  }

  /** Throws a ball from one point { x, y, z } to another. `floor(x, z)` is the height of the snow, and `hits(p)` tells whether it meets somebody. */
  throw(from, to, floor, hits) {
    if (this.flights.length < MOST) this.flights.push(new Flight(new THREE.Vector3(from.x, from.y, from.z), new THREE.Vector3(to.x, to.y, to.z), { floor, hits }))
  }

  /** Returns the places where balls break in this step. */
  update(dt) {
    if (!this.flights.length) return []
    const broken = this.flights.filter((flight) => flight.update(dt)).map(({ at }) => at)
    this.flights = this.flights.filter(({ state }) => state !== 'gone')
    let count = 0
    const put = ({ x, y, z }, size) => this.mesh.setMatrixAt(count++, this.#matrix.makeScale(size, size, size).setPosition(x, y, z))
    for (const flight of this.flights) {
      if (flight.state === 'flies') put(flight.at, SIZE * this.large)
      else for (let i = 0; i < CRUMBS; i++) { const left = flight.crumb(i, this.#at); put(this.#at, SIZE * 0.55 * this.large * left) }
    }
    this.#finish(count)
    return broken
  }

  rest() {
    this.flights = []
    this.#finish(0)
  }

  /** The rest of the list has no size. So the first ball needs no new shader and no new list. */
  #finish(count) {
    this.#matrix.makeScale(0, 0, 0)
    for (let i = count; i < MOST * CRUMBS; i++) this.mesh.setMatrixAt(i, this.#matrix)
    this.mesh.instanceMatrix.needsUpdate = true
  }
}
