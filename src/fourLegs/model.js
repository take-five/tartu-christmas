import * as THREE from 'three'

/** The largest texture coordinate and the largest normal in the file. */
const [UV, NORMAL] = [2047, 124]

/**
 * Reads public/horse.bin.gz or public/dog.bin.gz after unpacking. tools/carriage/build-horse.py and tools/dog/build_dog.py write them.
 * The result is { bones, levels }: `bones` are { name, parent, at, end } in metres from the point between the fore feet, and `levels`
 * the geometries by name. The bones of the dog are in src/dog/skeleton.js.
 * The fourth number of a colour is the gloss.
 */
export function readAnimal(buffer) {
  const bytes = new Uint8Array(buffer)
  const size = new DataView(buffer).getUint32(0, true)
  const { perMetre, bones, levels } = JSON.parse(new TextDecoder().decode(bytes.subarray(4, 4 + size)))
  let at = 4 + size
  /** Each number is the difference to the one before it. Large numbers have all their low bytes first, and then the high ones. */
  const column = (count, isLarge, out = new (isLarge ? Int16Array : Int8Array)(count)) => {
    for (let i = 0, sum = 0; i < count; i++) out[i] = sum += bytes[at + i] | (isLarge ? bytes[at + count + i] << 8 : 0)
    at += isLarge ? count * 2 : count
    return out
  }
  const columns = (count, most, isLarge) => Array.from({ length: most }, () => column(count, isLarge))
  const geometries = levels.map(({ name, corners: n, indices }) => {
    const g = new THREE.BufferGeometry()
    const set = (attribute, list, Type, value, normalized = false) => {
      const array = new Type(n * list.length)
      list.forEach((c, k) => { for (let i = 0; i < n; i++) array[i * list.length + k] = value(c[i]) })
      g.setAttribute(attribute, new THREE.BufferAttribute(array, list.length, normalized))
    }
    set('position', columns(n, 3, true), Float32Array, (v) => v / perMetre)
    set('uv', columns(n, 2, true), Float32Array, (v) => v / UV)
    g.setIndex(new THREE.BufferAttribute(new Uint16Array(column(indices, true).buffer), 1))
    set('normal', columns(n, 3), Int8Array, (v) => (v / NORMAL) * 127, true)
    set('color', columns(n, 4), Uint8Array, (v) => v, true)
    set('skinIndex', columns(n, 4), Uint8Array, (v) => v)
    const shares = columns(n, 3)
    const first = Uint8Array.from({ length: n }, (_, i) => 255 - shares.reduce((sum, c) => sum + (c[i] & 255), 0))
    set('skinWeight', [first, ...shares], Uint8Array, (v) => v, true)
    return [name, g]
  })
  return { bones, levels: Object.fromEntries(geometries) }
}
