// These functions run inside the page. Playwright sends their source text, and
// they cannot use anything from this module.

/** Records frames for a given time, or until the player reaches the end of a route. */
export async function recordFrames({ seconds, route }) {
  const { walker, renderer } = window.tartu
  const { render } = renderer.info
  const times = []
  let [triangles, drawCalls] = [0, 0]
  let next = 1
  let [worst, worstAt] = [0, null]
  const start = performance.now()
  const deadline = start + (seconds ?? 420) * 1000

  const steer = () => {
    const goal = route[next]
    const [dx, dz] = [goal.x - walker.x, goal.z - walker.z]
    if (Math.hypot(dx, dz) < 0.5) return ++next < route.length ? steer() : false
    walker.yaw = Math.atan2(-dx, -dz)
    walker.held.add('KeyW')
    if (goal.run) walker.held.add('ShiftLeft')
    else walker.held.delete('ShiftLeft')
    return true
  }

  let last = await new Promise(requestAnimationFrame)
  while (route ? steer() : last < deadline) {
    if (last > deadline) throw new Error(`The player did not reach route point ${next}, and stands at ${walker.x.toFixed(1)}, ${walker.z.toFixed(1)}`)
    const now = await new Promise(requestAnimationFrame)
    times.push(now - last)
    if (now - last > worst) [worst, worstAt] = [now - last, [walker.x, walker.z].map(Math.round)]
    last = now
    triangles = Math.max(triangles, render.triangles)
    drawCalls = Math.max(drawCalls, render.calls)
  }
  walker.held.clear()

  const sorted = times.toSorted((a, b) => a - b)
  const round = (ms) => Math.round(ms * 10) / 10
  return {
    triangles: Math.round(triangles),
    drawCalls,
    frames: times.length,
    p95Ms: round(sorted[Math.ceil(sorted.length * 0.95) - 1]),
    maxMs: round(sorted.at(-1)),
    maxAt: worstAt,
    slowFrames: times.filter((ms) => ms > 25).length,
  }
}

export function gpuName() {
  const gl = window.tartu.renderer.getContext()
  const info = gl.getExtension('WEBGL_debug_renderer_info')
  return gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER)
}
