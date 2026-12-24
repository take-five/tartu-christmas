import { Vector2 } from 'three'
import { GpuTimer } from './GpuTimer.js'
import { LastMinute, perSecond, shown, spread, thousands } from './summary.js'
import { runTrial } from './trial.js'

const REFRESH = 1000
const STYLE = `
  #stats { position: fixed; right: 8px; top: 8px; z-index: 10; padding: 8px 12px; border-radius: 8px; background: #10172ae6; font: 14px/1.35 system-ui, sans-serif; font-variant-numeric: tabular-nums; }
  #stats pre { margin: 0 0 8px; font: inherit; white-space: pre-line; max-width: 300px; }
  #trial { position: fixed; inset: 0; z-index: 20; display: grid; align-content: end; justify-items: center; padding: 12px; font: 14px/1.3 system-ui, sans-serif; font-variant-numeric: tabular-nums; touch-action: none; }
  #trial.done { align-content: start; overflow: auto; background: #10172a; touch-action: auto; }
  #trial p { margin: 0 0 6px; padding: 4px 10px; border-radius: 6px; background: #10172ae6; }
  #trial table { border-collapse: collapse; margin: 4px 0 8px; }
  #trial th, #trial td { padding: 3px 9px; border-bottom: 1px solid #34406a; text-align: right; font-weight: 400; }
  #trial th { color: #ffc27a; vertical-align: bottom; }
  #trial th:first-child, #trial td:first-child { text-align: left; }`

const element = (tag, properties = {}, ...children) => {
  const made = Object.assign(document.createElement(tag), properties)
  made.append(...children)
  return made
}

/** The name of the graphics chip. */
function chipOf(gl) {
  const extension = gl.getExtension('WEBGL_debug_renderer_info')
  return gl.getParameter(extension ? extension.UNMASKED_RENDERER_WEBGL : gl.RENDERER)
}

function deviceLines({ renderer, picture }) {
  const { step, quality } = picture
  const { x, y } = renderer.getDrawingBufferSize(new Vector2())
  const place = quality.steps.indexOf(step) + 1
  return [
    `Chip: ${chipOf(renderer.getContext())}`,
    `Screen: ${innerWidth} x ${innerHeight}, density ${devicePixelRatio}. Drawn: ${x} x ${y}`,
    `Level: ${quality.steps.length > 1 ? 'light' : 'full'}, step ${place} of ${quality.steps.length}`,
  ]
}

const COLUMNS = [
  ['', (r) => r.name],
  ['Pictures per second', (r) => shown(r.rate)],
  ['Between pictures, ms', (r) => shown(r.gap?.middle)],
  ['Slow ones, ms', (r) => shown(r.gap?.slow)],
  ['Processor, ms', (r) => shown(r.cpu)],
  ['Chip, ms', (r) => shown(r.chip)],
  ['Both, no waiting, ms', (r) => shown(r.forced)],
  ['Triangles', (r) => (r.triangles === undefined ? '-' : thousands(r.triangles))],
  ['Draw calls', (r) => r.calls ?? '-'],
]
const tableOf = (rows) => element('table', {},
  element('tr', {}, ...COLUMNS.map(([title]) => element('th', { textContent: title }))),
  ...rows.map((row) => element('tr', {}, ...COLUMNS.map(([, value]) => element('td', { textContent: value(row) })))))

/**
 * Numbers about the speed, for `?stats` in the address. They stay on this device. `world` has { frame, renderer, scene, camera,
 * field, shadow, picture, tiles, life, snowfall, goTo, view }. Returns the function that draws a picture and measures it.
 * `loop` starts the pictures of the page again after a test.
 */
export function createStats(world, loop) {
  const { renderer, picture, frame } = world
  const timer = new GpuTimer(renderer.getContext())
  let [gaps, cpu, last, next] = [[], [], null, 0]
  const minute = new LastMinute()
  const text = element('pre')
  const button = element('button', { type: 'button', textContent: 'Start the test (1 minute)' })
  const panel = element('div', { id: 'stats' }, text, button)
  document.head.append(element('style', { textContent: STYLE }))
  document.body.append(panel)

  const refresh = () => {
    const { info } = renderer
    const gap = spread(gaps)
    text.textContent = [
      `${shown(perSecond(gaps))} pictures per second`,
      `Between pictures: ${shown(gap.middle)} ms, slow ones ${shown(gap.slow)} ms`,
      `Last minute: ${minute.late} late pictures, the longest ${shown(minute.longest, 0)} ms`,
      `Processor: ${shown(spread(cpu).middle)} ms. Chip: ${timer.extension ? `${shown(spread(timer.times).middle)} ms` : 'not measured by this browser'}`,
      `${thousands(info.render.triangles)} triangles, ${info.render.calls} draw calls`,
      `${info.memory.textures} textures, ${info.memory.geometries} geometries`,
      ...deviceLines(world),
    ].join('\n')
    gaps = []
    cpu = []
    timer.times = []
  }

  async function test() {
    const message = element('p')
    const cover = element('div', { id: 'trial' }, message)
    const { position } = world.camera
    const from = position.toArray()
    const to = position.clone().add(world.camera.getWorldDirection(position.clone())).toArray()
    const before = deviceLines(world)
    const hold = (e) => e.stopImmediatePropagation()
    const finish = (...results) => {
      const close = element('button', { type: 'button', textContent: 'Close' })
      close.addEventListener('click', () => cover.remove())
      cover.classList.add('done')
      cover.replaceChildren(...results, close)
    }
    renderer.setAnimationLoop(null)
    addEventListener('keydown', hold, true)
    panel.hidden = true
    document.body.append(cover)
    document.exitPointerLock?.()
    try {
      message.textContent = 'Going to Raekoja plats'
      world.life.buses?.ride.end()
      picture.hold(picture.quality.steps[0])
      await world.goTo(world.view)
      const rows = await runTrial(world, (name, i, count) => { message.textContent = `Test ${i + 1} of ${count}: ${name}. Please do not touch the screen` })
      const lines = [...before, `Test: step 1, ${deviceLines(world)[1].split('. ')[1]}. ${new Date().toLocaleString()}`]
      finish(element('p', { textContent: lines.join(' | ') }), tableOf(rows), element('p', { textContent: 'Please make a screenshot of this table and send it.' }))
    } catch (error) {
      console.error(error)
      finish(element('p', { textContent: `The test stopped: ${error.message}` }))
    } finally {
      picture.hold(null)
      removeEventListener('keydown', hold, true)
      panel.hidden = false
      await world.goTo({ from, to })
      last = null
      renderer.setAnimationLoop(loop)
    }
  }
  button.addEventListener('click', () => {
    button.blur()
    test()
  })
  // A finger on the panel does not turn the view.
  panel.addEventListener('pointerdown', (e) => e.stopPropagation())

  return (dt) => {
    const now = performance.now()
    timer.collect()
    if (last !== null) {
      gaps.push(now - last)
      minute.add(now, now - last, picture.wanted)
    }
    last = now
    timer.measure(() => frame(dt))
    cpu.push(performance.now() - now)
    if (now < next) return
    next = now + REFRESH
    refresh()
  }
}
