import { TEXT_V } from '../src/city/facade/labels.js'

/** The triangles of a mesh with printed letters: [{ readable }]. Mirrored letters are not readable from the front. */
export function lettersIn({ position, normal, uv, index }) {
  const at = (list, i, n) => list.slice(i * n, i * n + n)
  const minus = (a, b) => a.map((v, k) => v - b[k])
  return Array.from({ length: index.length / 3 }, (_, t) => index.slice(t * 3, t * 3 + 3)).filter(([a]) => uv[a * 2 + 1] >= TEXT_V).map(([a, b, c]) => {
    const [e, f, [eu, ev], [fu, fv]] = [minus(at(position, b, 3), at(position, a, 3)), minus(at(position, c, 3), at(position, a, 3)), minus(at(uv, b, 2), at(uv, a, 2)), minus(at(uv, c, 2), at(uv, a, 2))]
    // From the front, the cross product of the reading direction and the up direction points at the viewer.
    const turn = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]]
    const front = turn.reduce((sum, v, k) => sum + v * normal[a * 3 + k], 0)
    return { readable: front * (eu * fv - ev * fu) > 0 }
  })
}
