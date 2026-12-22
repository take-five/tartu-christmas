import * as THREE from 'three'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js'
import plats from './data/plats.json'
import { addBuilding } from './city/building.js'
import { createGround, createIceMaterial } from './city/ground.js'
import { addRiver, addTrees } from './city/nature.js'
import { addTownHall, isTownHall } from './city/townHall.js'
import { MeshBuilder } from './geo/MeshBuilder.js'
import { edge, inside } from './geo/polygon.js'
import { Bulbs } from './light/Bulbs.js'
import { LightField } from './light/LightField.js'
import { createMaterials } from './materials.js'
import { Crowd, addKissingStudents } from './people/crowd.js'
import { Walker } from './player/Walker.js'
import { FOUNTAIN, locate, place } from './square/layout.js'
import { addBenches, addFountain, addLanterns, addLightStrings, addPavilions, addRink, addStalls, lantern } from './square/props.js'
import { createTree } from './square/tree.js'
import { VIEWS } from './views.js'
import { FOG, createSky } from './weather/sky.js'
import { createSnowfall, createSteam } from './weather/snowfall.js'

const status = document.querySelector('#status')
const step = (text) => {
  status.textContent = text
  return new Promise((done) => setTimeout(done, 16))
}

/** Distance from the middle line to the facade on one side, or null in a street opening. */
function facadeAt(u, side) {
  for (let v = 8; v < 27; v += 0.25) {
    const [x, z] = place(u, v * side)
    if (plats.buildings.some((b) => inside(b.ring, x, z))) return v
  }
  return null
}

function lightStringAnchors() {
  const anchors = []
  for (let u = -25; u < 104; u += 8.5) {
    const [n, s] = [facadeAt(u, -1), facadeAt(u, 1)]
    if (n === null || s === null) continue
    const [a, b] = [place(u, -n + 0.1), place(u, s - 0.1)]
    anchors.push([[a[0], 11.2, a[1]], [b[0], 9.2, b[1]]])
  }
  return anchors
}

/** Street lamps on the roads around the square, taken from the map. */
function addStreetLamps(ctx) {
  const placed = []
  for (const road of plats.roads) {
    if (!['secondary', 'residential', 'living_street', 'pedestrian'].includes(road.kind) || road.area) continue
    for (let i = 1; i < road.line.length; i++) {
      const e = edge([road.line[i - 1], road.line[i]], 0)
      for (let s = 6; s < e.length; s += 24) {
        const reach = road.kind === 'secondary' ? 7 : 3.4
        const [x, z] = [e.a[0] + e.dir[0] * s + e.normal[0] * reach, e.a[1] + e.dir[1] * s + e.normal[1] * reach]
        const [u, v] = locate(x, z)
        if (u > -38 && u < 116 && Math.abs(v) < 24) continue
        if (x < -105 || x > 172 || z < -120 || z > 80) continue
        if (placed.some(([px, pz]) => Math.hypot(px - x, pz - z) < 17) || plats.buildings.some((b) => inside(b.ring, x, z))) continue
        placed.push([x, z])
        lantern(ctx, x, z, { power: 34 })
      }
    }
  }
}

const FINISH = {
  uniforms: { tDiffuse: { value: null }, time: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4( position.xy, 0.0, 1.0 ); }',
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float time;
    varying vec2 vUv;
    void main() {
      vec3 c = texture2D( tDiffuse, vUv ).rgb;
      vec2 d = vUv - 0.5;
      c *= 1.0 - dot( d, d ) * 0.55;
      float grain = fract( sin( dot( gl_FragCoord.xy + time, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 );
      gl_FragColor = vec4( c + ( grain - 0.5 ) * 0.014, 1.0 );
    }`,
}

async function start() {
  const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' })
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.05
  document.body.prepend(renderer.domElement)

  const scene = new THREE.Scene()
  scene.fog = new THREE.FogExp2(FOG, 0.0052)
  const camera = new THREE.PerspectiveCamera(62, 1, 0.12, 1000)

  await step('Loading textures')
  const field = new LightField()
  const materials = await createMaterials(field, Math.min(8, renderer.capabilities.getMaxAnisotropy()))
  const solid = ['plaster', 'roof', 'snow', 'wood', 'paint', 'metal', 'fabric', 'glow', 'pane']
  const builders = Object.fromEntries(solid.map((n) => [n, new MeshBuilder()]))
  builders.window = new MeshBuilder({ windows: true })
  const ctx = { ...builders, builders, field, bulbs: new Bulbs(), colliders: [], vendors: [], steam: [] }

  await step('Building the old town')
  for (const building of plats.buildings) {
    if (isTownHall(building)) addTownHall(ctx, building)
    else {
      const [u, v] = locate(...building.ring[0])
      addBuilding(ctx, building, { ...plats, near: u > -75 && u < 150 && Math.abs(v) < 75 })
    }
  }

  await step('Decorating the square')
  const ice = createIceMaterial(field, materials)
  createTree(ctx, scene)
  addFountain(ctx)
  addRink(ctx, scene, ice)
  addPavilions(ctx)
  addStalls(ctx)
  addBenches(ctx)
  addLanterns(ctx)
  addStreetLamps(ctx)
  addLightStrings(ctx, scene, lightStringAnchors())
  addRiver(ctx, scene, ice)
  addTrees(ctx, scene, plats.trees, plats.buildings)

  await step('Lighting the lamps')
  field.bake()
  for (const [name, builder] of Object.entries(builders)) {
    const quiet = ['glow', 'pane', 'window'].includes(name)
    const mesh = builder.mesh(materials[name], { cast: !quiet, receive: name !== 'glow' })
    if (name === 'pane') mesh.renderOrder = 2
    scene.add(mesh)
  }
  scene.add(createGround(field, materials, plats.buildings, plats.roads))
  const bulbs = ctx.bulbs.build()
  bulbs.renderOrder = 3
  const sky = createSky()
  scene.add(bulbs, sky)
  addKissingStudents(ctx, scene)

  // One soft light from the cloudy sky. Nothing that casts a shadow moves, so
  // the shadow map is drawn once.
  const dusk = new THREE.DirectionalLight('#9db4ea', 0.24)
  dusk.position.set(-10, 95, 45)
  dusk.target.position.set(35, 0, -15)
  dusk.castShadow = true
  dusk.shadow.mapSize.set(4096, 4096)
  Object.assign(dusk.shadow.camera, { left: -115, right: 115, top: 70, bottom: -70, near: 10, far: 200 })
  dusk.shadow.radius = 9
  dusk.shadow.normalBias = 0.12
  scene.add(dusk, dusk.target)
  renderer.shadowMap.autoUpdate = false
  renderer.shadowMap.needsUpdate = true

  // Reflections and ambient light come from a photo of the finished square,
  // taken from the ice.
  scene.environmentIntensity = 0
  const probe = new THREE.WebGLCubeRenderTarget(512, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter })
  const eye = new THREE.CubeCamera(0.3, 1000, probe)
  const [px, pz] = place(FOUNTAIN.u + 9, FOUNTAIN.v + 3)
  eye.position.set(px, 3.2, pz)
  scene.add(eye)
  eye.update(renderer, scene)
  const pmrem = new THREE.PMREMGenerator(renderer)
  const environment = pmrem.fromCubemap(probe.texture).texture
  scene.environment = environment
  scene.environmentIntensity = 1.25
  for (const m of [ice, materials.window, materials.pane]) {
    m.envMap = environment
    m.needsUpdate = true
  }

  await step('Inviting people')
  const crowd = new Crowd(ctx, scene)
  const snowfall = createSnowfall(field)
  const steam = createSteam(field, ctx.steam)
  scene.add(snowfall, steam)

  const walker = new Walker(camera, renderer.domElement, { rings: plats.buildings.map((b) => b.ring), circles: ctx.colliders })
  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 }))
  composer.addPass(new RenderPass(scene, camera))
  composer.addPass(new UnrealBloomPass(new THREE.Vector2(1, 1), 0.42, 0.62, 1.0))
  composer.addPass(new OutputPass())
  const finish = new ShaderPass(FINISH)
  composer.addPass(finish)

  const resize = () => {
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5))
    renderer.setSize(innerWidth, innerHeight)
    composer.setPixelRatio(renderer.getPixelRatio())
    composer.setSize(innerWidth, innerHeight)
    camera.aspect = innerWidth / innerHeight
    camera.fov = innerWidth < innerHeight ? 76 : 62
    camera.updateProjectionMatrix()
    for (const p of [bulbs, snowfall, steam]) p.material.uniforms.viewHeight.value = innerHeight * renderer.getPixelRatio()
  }
  addEventListener('resize', resize)
  resize()

  const views = document.querySelector('#views')
  const show = (i) => {
    walker.show(VIEWS[i])
    ;[...views.children].forEach((b, k) => b.setAttribute('aria-pressed', k === i))
  }
  VIEWS.forEach((view, i) => {
    const button = Object.assign(document.createElement('button'), { type: 'button', textContent: view.name })
    button.addEventListener('click', () => show(i))
    views.append(button)
  })
  addEventListener('keydown', (e) => {
    const i = Number(e.key) - 1
    if (VIEWS[i]) show(i)
  })
  show(0)

  const clock = new THREE.Timer()
  let t = 0
  // The composer renders several passes, and the counts must cover all of them.
  renderer.info.autoReset = false
  const frame = (dt) => {
    renderer.info.reset()
    t += dt
    walker.update(dt)
    sky.position.copy(camera.position)
    crowd.update(t, dt)
    for (const p of [bulbs, snowfall, steam]) p.material.uniforms.time.value = t
    finish.uniforms.time.value = t % 10
    composer.render(dt)
  }
  // Used by tools/measure.mjs.
  window.tartu = { show, frame, walker, renderer, scene, crowd }
  await step('Ready')
  frame(0.016)
  document.body.classList.add('ready')
  renderer.setAnimationLoop((now) => {
    clock.update(now)
    frame(Math.min(0.05, clock.getDelta()))
  })
}

start().catch((error) => {
  console.error(error)
  status.textContent = `The scene could not start: ${error.message}`
})
