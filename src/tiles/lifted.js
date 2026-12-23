/**
 * Runs a builder that works from height 0, and lifts everything it made. `lift` is a height,
 * or a function (x, z) for things that lie along a slope.
 */
export function lifted(ctx, lift, build) {
  const at = typeof lift === 'function' ? lift : () => lift
  const lists = [...Object.values(ctx.builders).map((b) => b.position), ctx.bulbs.position]
  const from = lists.map((l) => l.length)
  const [lights, steam, figures] = [ctx.field.lights.length, ctx.steam?.length, ctx.figures?.length]
  build()
  lists.forEach((list, i) => {
    for (let k = from[i]; k < list.length; k += 3) list[k + 1] += at(list[k], list[k + 2])
  })
  for (const light of ctx.field.lights.slice(lights)) light.y += at(light.x, light.z)
  for (const { matrix: m } of ctx.figures?.slice(figures) ?? []) m[13] += at(m[12], m[14])
  for (const source of ctx.steam?.slice(steam) ?? []) source[1] += at(source[0], source[2])
}
