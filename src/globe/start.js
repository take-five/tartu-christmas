import * as THREE from 'three'
import { watchInput } from '../player/lastInput.js'
import { createTouchControls } from '../player/touch/controls.js'
import { createDisplayRate, createPace, pictureRate } from '../render/framePace.js'
import { pixelRatio, qualityFor } from '../render/quality.js'
import { createControlNotice } from '../ui/controlNotice.js'
import { Figurine } from './Figurine.js'
import { Shake } from './Shake.js'
import { Snow } from './Snow.js'
import { ARRIVAL } from './layout.js'
import { createWorld } from './world.js'
import { preparePage } from './page.js'

/** The longest step of the movement in seconds, after a pause of the page. */
const LONGEST_STEP = 0.05

/** Starts the snow globe instead of the city. */
export async function startGlobe() {
  document.querySelector('#status').textContent = 'Filling the globe with snow'
  await new Promise((done) => setTimeout(done, 16))
  const quality = qualityFor(matchMedia('(pointer: coarse)').matches, location.search)
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.08
  document.body.prepend(renderer.domElement)
  const camera = new THREE.PerspectiveCamera(62, 1, 0.12, 200)

  const calm = matchMedia('(prefers-reduced-motion: reduce)')
  const shake = new Shake(() => calm.matches)
  const snow = new Snow()
  const world = createWorld(renderer, snow)
  let saver = false
  const resize = () => {
    const { sharp, saverSharp, pixels } = quality
    renderer.setPixelRatio(pixelRatio({ width: innerWidth, height: innerHeight, density: devicePixelRatio }, { sharp: saver ? saverSharp : sharp, pixels }))
    renderer.setSize(innerWidth, innerHeight)
    camera.aspect = innerWidth / innerHeight
    camera.fov = innerWidth < innerHeight ? 76 : 62
    camera.updateProjectionMatrix()
    world.resize(innerHeight * renderer.getPixelRatio())
  }
  addEventListener('resize', resize)

  const walker = new Figurine(camera, renderer.domElement)
  const showTouch = createTouchControls(walker)
  const showControl = createControlNotice(walker.cursor)
  const shakeGlobe = () => {
    shake.start()
    snow.shake()
    world.shake()
  }
  preparePage({ onShake: shakeGlobe, onSaver: (isOn) => { saver = isOn; resize() } })
  walker.show(ARRIVAL)

  const frame = (dt) => {
    walker.update(dt)
    shake.update(dt)
    snow.update(dt)
    const sway = shake.sway
    camera.translateX(sway.x)
    camera.position.y += sway.y
    camera.rotation.z += sway.roll
    camera.rotation.x += sway.pitch
    world.update(dt, sway, camera.position)
    showTouch()
    showControl()
    document.body.classList.toggle('at-edge', walker.atEdge)
    renderer.render(world.scene, camera)
  }
  // For tests of the look in a browser, like `tartu` of the city.
  window.globe = { frame, walker, camera, renderer, world, snow, shake, shakeGlobe }
  frame(0)
  document.body.classList.add('ready')

  const isDue = createPace()
  const displayRate = createDisplayRate()
  const lastInput = watchInput(() => walker.held.size > 0 || Boolean(walker.push))
  const clock = new THREE.Timer()
  renderer.setAnimationLoop((now) => {
    if (!isDue(now, pictureRate({ now, lastInput: lastInput(), hasFocus: document.hasFocus(), travels: false, saver, hertz: displayRate(now) }))) return
    clock.update(now)
    frame(Math.min(LONGEST_STEP, clock.getDelta()))
  })
}
