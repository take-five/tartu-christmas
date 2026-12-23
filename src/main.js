import * as THREE from 'three'
import { loadBuses } from './bus/buses.js'
import { City } from './city/City.js'
import { createSpruceMaterial } from './city/spruce/material.js'
import { Trees, createTreeMaterial } from './city/trees.js'
import { Ambient } from './light/Ambient.js'
import { LightField } from './light/LightField.js'
import { PlayerShadow } from './light/shadow.js'
import { createMaterials } from './materials.js'
import { loadPeople } from './people/people.js'
import { Walker } from './player/Walker.js'
import { watchInput } from './player/lastInput.js'
import { createDisplayRate, createPace, pictureRate } from './render/framePace.js'
import { Picture, createRenderer } from './render/Picture.js'
import { stepsOf } from './render/steps.js'
import { loadScenes } from './scenes/loadScenes.js'
import { Sound } from './sound/Sound.js'
import { busesHeard } from './sound/Vehicles.js'
import { StatueDetails } from './statues/StatueDetails.js'
import { createSquare } from './square/square.js'
import { Tiles } from './tiles/Tiles.js'
import { ChunkLoader } from './town/ChunkLoader.js'
import { GroundPatches } from './town/GroundPatches.js'
import { joinTown } from './town/wholeCity.js'
import { loadTraffic } from './traffic/loadTraffic.js'
import { createCreditsPanel } from './ui/creditsPanel.js'
import { createGoToMenu } from './ui/goToMenu.js'
import { createSaverButton } from './ui/saverButton.js'
import { createSoundButton } from './ui/soundButton.js'
import { loadVehicles } from './vehicles/vehicles.js'
import { VIEWS } from './views.js'
import { FOG, createSky } from './weather/sky.js'
import { createSnowfall } from './weather/snowfall.js'

const status = document.querySelector('#status')
const step = (text) => {
  status.textContent = text
  return new Promise((done) => setTimeout(done, 16))
}

async function fetchFile(path, read) {
  const response = await fetch(path)
  if (!response.ok) throw new Error(`${path} is missing (${response.status})`)
  return response[read]()
}

async function start() {
  createCreditsPanel()
  const renderer = createRenderer()
  document.body.prepend(renderer.domElement)
  const scene = new THREE.Scene()
  scene.fog = new THREE.FogExp2(FOG, 0.0052)
  const camera = new THREE.PerspectiveCamera(62, 1, 0.12, 1000)

  await step('Loading the map')
  const [map, fronts, streets, heights, town, markings] = await Promise.all([fetchFile('./city.json', 'text'), fetchFile('./fronts.json', 'text'), fetchFile('./streets.json', 'text'), fetchFile('./heights.bin', 'arrayBuffer'), fetchFile('./town/index.json', 'json'), fetchFile('./town/markings.json', 'text')])
  const city = joinTown(new City({ ...JSON.parse(map), fronts: JSON.parse(fronts), streets: JSON.parse(streets) }, heights), town)
  const field = new LightField(renderer, city.terrain)
  const anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy())
  const materials = await createMaterials(field, anisotropy, city.labels)
  const shadow = new PlayerShadow(renderer.capabilities.reversedDepthBuffer)
  const trees = new Trees(scene, createTreeMaterial(field), createSpruceMaterial(field))
  const loader = new ChunkLoader({
    town: city.town,
    fetchText: (name) => fetchFile(`./town/${name}`, 'text'),
    post: (message) => tiles.worker.postMessage(message),
    onChange: (box) => {
      field.terrain.refresh(box)
      tiles.arrivedChunk(box)
      vehicles?.refresh(box)
    },
  })
  let vehicles = null
  const tiles = new Tiles({ scene, field, materials, trees, shadow, anisotropy, loader, patches: new GroundPatches(scene, materials.snow, city.terrain.ground) })
  tiles.open(map, fronts, streets, heights, town, markings)

  // The worker builds the tiles while the page builds the square.
  const [first] = VIEWS
  const loading = tiles.load(first.from[0], first.from[2], (share) => (status.textContent = `Building the town, ${Math.round(share * 100)}%`))
  await step('Decorating the square')
  const square = createSquare(field, materials, city)
  const sky = createSky()
  scene.add(...square.objects, sky, shadow.light, shadow.light.target)
  let startSound
  const sound = new Sound({ city, fetchPack: () => fetchFile('./sound.bin', 'arrayBuffer'), ready: new Promise((done) => { startSound = done }) })
  await loading

  await step('Lighting the lamps')
  const ambient = new Ambient(renderer, scene, city, [square.ice, materials.window, materials.pane, materials.water])
  ambient.capture((eye) => {
    trees.update(eye)
    shadow.follow(eye)
    field.follow(eye.x, eye.z)
    sky.position.copy(eye)
  })

  const statues = new StatueDetails({ scene, camera, renderer, field, tiles })
  const snowfall = createSnowfall(field)
  scene.add(snowfall)

  let buses = null
  const walker = new Walker(camera, renderer.domElement, {
    city,
    isOpen: (x, z) => tiles.isOpen(x, z),
    collidersAround: (x, z) => [...square.colliders, ...tiles.collidersAround(x, z), ...(buses?.collidersAround(x, z) ?? []), ...(vehicles?.collidersAround(x, z) ?? [])],
  })
  const picture = new Picture(renderer, scene, camera, [materials.bulbs, snowfall.material, square.steam])
  const goTo = async (view) => {
    const [x, , z] = view.from
    walker.show(view)
    ambient.jump()
    await tiles.load(x, z)
    // A place outside the centre gets its exact ground only now, and the player must stand on it.
    if (walker.x === x && walker.z === z) walker.show(view)
  }
  // Going to a place ends a ride.
  const show = createGoToMenu(VIEWS, (view) => {
    buses?.ride.end()
    return goTo(view)
  })

  createSoundButton(sound)
  let saver = false
  createSaverButton((isOn) => { picture.saver = saver = isOn })
  const heard = {
    walker,
    // Passengers sit behind glass and do not talk.
    people: () => people?.cast.people.filter((p) => !p.inside) ?? [],
    sleds: () => people?.hill.riding ?? [],
    vehicles: () => [...(buses ? busesHeard(buses) : []), ...(vehicles?.heard() ?? [])],
  }

  const clock = new THREE.Timer()
  let t = 0
  let people = null
  let scenes = null
  let roads = null
  const crowd = () => people?.walking ?? []
  const move = (dt) => {
    t += dt
    buses?.update(dt, t)
    walker.update(dt)
    vehicles?.update(dt)
    scenes?.update(dt, walker)
    people?.update(t, dt, walker, buses, vehicles?.traffic.cars)
  }
  const frame = (dt) => {
    renderer.info.reset()
    for (const step of stepsOf(dt)) move(step)
    document.body.classList.toggle('at-edge', walker.atEdge)
    const { position } = camera
    const [ahead, files] = buses?.ahead() ?? []
    tiles.update(...(ahead ?? [position.x, position.z]), files ?? undefined)
    trees.update(position, camera)
    square.follow(position)
    statues.update(position)
    shadow.follow(position)
    field.follow(position.x, position.z)
    ambient.follow(position, dt)
    sky.position.copy(position)
    camera.updateMatrixWorld()
    buses?.draw(t)
    vehicles?.draw(t)
    scenes?.draw(dt)
    snowfall.keepOut(buses?.ride.bus)
    sound.update(dt, heard)
    picture.draw(t, dt)
  }
  // Used by tools/measure.mjs.
  window.tartu = { show, frame, walker, renderer, scene, field, shadow, tiles, statues, ambient, city, sound, picture }
  await show(0)
  await step('Ready')
  frame(0.016)
  document.body.classList.add('ready')
  startSound()
  const isDue = createPace()
  const displayRate = createDisplayRate()
  const lastInput = watchInput(() => walker.held.size > 0 || Boolean(walker.push))
  renderer.setAnimationLoop((now) => {
    const travels = walker.free || walker.seat !== null
    const rate = pictureRate({ now, lastInput: lastInput(), hasFocus: document.hasFocus(), travels, saver, hertz: displayRate(now) })
    if (!isDue(now, rate)) return
    clock.update(now)
    frame(clock.getDelta())
  })
  // People come last, so that the player can walk while they load. The city also works without them.
  window.tartu.arrival = loadPeople({ renderer, scene, camera, field, city, square })
    .then((loaded) => { window.tartu.people = people = loaded })
    .catch((error) => console.warn('The town has no people:', error))
    .then(() => loadTraffic())
    .then((loaded) => { roads = loaded })
    .catch((error) => console.warn('The town has no traffic:', error))
    .then(() => loadBuses({ renderer, scene, camera, field, walker, city, goTo, people: crowd, cars: () => (vehicles ? roads.traffic.cars : []), ...roads }))
    .then((loaded) => { window.tartu.buses = buses = loaded })
    .catch((error) => console.warn('The town has no buses:', error))
    .then(() => loadVehicles({ renderer, scene, camera, field, city, walker, ...roads, buses: () => buses, crowd, claims: () => people?.claims ?? [] }))
    .then((loaded) => {
      window.tartu.vehicles = vehicles = loaded
      people?.watch(roads)
    })
    .catch((error) => console.warn('The town has no cars:', error))
    .then(() => people && loadScenes({ renderer, scene, camera, field, city, people }))
    // `tartu.scenes.start('students', [x, z])` starts a scene at once. The names are in src/scenes/groups/groups.js.
    .then((loaded) => { window.tartu.scenes = scenes = loaded ?? null })
    .catch((error) => console.warn('The town has no street scenes:', error))
}

start().catch((error) => {
  console.error(error)
  status.textContent = `The scene could not start: ${error.message}`
})
