import { GpuTimer } from './GpuTimer.js'
import { CASES } from './cases.js'
import { perSecond, spread } from './summary.js'

/** Milliseconds for each case: until the change has settled, with the pictures of the display, and without waiting for the display. */
const [SETTLE, SHOWN, FORCED] = [900, 2300, 1500]
const LONGEST_STEP = 0.1

const nextPicture = () => new Promise(requestAnimationFrame)

/**
 * Draws for each display refresh, and then again and again without a pause. The display limits the first number, but not the
 * second one. Reading a pixel back makes the page wait until the chip has finished. So the processor and the chip work one
 * after the other, and this time is longer than a real picture needs.
 */
async function measure({ frame, renderer }, timer) {
  const gl = renderer.getContext()
  const pixel = new Uint8Array(4)
  const [gaps, cpu, forced] = [[], [], []]
  const draw = (seconds) => {
    const start = performance.now()
    timer.measure(() => frame(seconds))
    return performance.now() - start
  }
  const show = async (length, onPicture) => {
    let last = await nextPicture()
    for (const end = last + length; last < end;) {
      const now = await nextPicture()
      timer.collect()
      onPicture(now - last, draw(Math.min(LONGEST_STEP, (now - last) / 1000)))
      last = now
    }
  }
  await show(SETTLE, () => {})
  timer.clear()
  await show(SHOWN, (gap, time) => {
    gaps.push(gap)
    cpu.push(time)
  })
  const { triangles, calls } = renderer.info.render
  const end = performance.now() + FORCED
  while (performance.now() < end) {
    // The answers of the timer need a new task.
    await new Promise((done) => setTimeout(done))
    timer.collect()
    const start = performance.now()
    draw(1 / 60)
    renderer.setRenderTarget(null)
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel)
    forced.push(performance.now() - start)
  }
  await nextPicture()
  timer.collect()
  return { rate: perSecond(gaps), gap: spread(gaps), cpu: spread(cpu).middle, chip: spread(timer.times).middle, forced: spread(forced).middle, triangles, calls }
}

/** Measures all cases one after the other and returns [{ name, rate, gap, cpu, chip, forced, triangles, calls }]. A part that the device does not have gives only { name }. */
export async function runTrial(world, onProgress = () => {}) {
  const timer = new GpuTimer(world.renderer.getContext())
  const rows = []
  for (const [i, [name, off]] of CASES.entries()) {
    onProgress(name, i, CASES.length)
    const restore = await off(world)
    if (!restore) {
      rows.push({ name: `${name} (has none)` })
      continue
    }
    try {
      rows.push({ name, ...(await measure(world, timer)) })
    } finally {
      await restore()
    }
  }
  timer.clear()
  return rows
}
