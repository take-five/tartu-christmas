import * as THREE from 'three'
import { createSpruceMaterial } from './city/spruce/material.js'
import { Trees, createTreeMaterial } from './city/trees.js'
import { Ambient } from './light/Ambient.js'
import { LightField } from './light/LightField.js'
import { PlayerShadow } from './light/shadow.js'
import { Interactions } from './interactions/Interactions.js'
import { createOfferLine } from './interactions/offerLine.js'
import { loadLife } from './life.js'
import { createMaterials } from './materials.js'
import { Photos } from './photos/Photos.js'
import { Walker } from './player/Walker.js'
import { watchInput } from './player/lastInput.js'
import { createTouchControls } from './player/touch/controls.js'
import { createDisplayRate, createPace, pictureRate } from './render/framePace.js'
import { Picture, createRenderer } from './render/Picture.js'
import { drawAll, drawBehindCover, inSteps, liftCover, pause } from './render/loading.js'
import { qualityFor } from './render/quality.js'
import { stepsOf } from './render/steps.js'
import { Rooms } from './rooms/Rooms.js'
import { addTestRoom } from './rooms/list.js'
import { Sound } from './sound/Sound.js'
import { busesHeard } from './sound/Vehicles.js'
import { StatueDetails } from './statues/StatueDetails.js'
import { createSquare } from './square/square.js'
import { CITY } from './stage.js'
import { Tiles } from './tiles/Tiles.js'
import { GroundPatches } from './town/GroundPatches.js'
import { createControlNotice } from './ui/controlNotice.js'
import { createCreditsPanel } from './ui/creditsPanel.js'
import { createGoToMenu } from './ui/goToMenu.js'
import { isOnTheWay } from './ui/rideHint.js'
import { createSaverButton } from './ui/saverButton.js'
import { createSoundButton } from './ui/soundButton.js'
import { WindowGuests } from './windowGuests/WindowGuests.js'
import { createSnowfall } from './weather/snowfall.js'

/** The page waits this long for people and vehicles after the city is there. */
const LONGEST_WAIT_MS = 10_000
const MOST_FRAMES = 60
/** The share of each picture for the light of the place that the player goes to. */
const PREPARE_MS = 5
/** The end of the drawn space, just behind the sky, in metres. */
const FAR = 1000
const BARE_FLAKES = 2500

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

/** `stage` tells which world opens, see stage.js. */
async function start(stage) {
  const { isStill } = stage
  createCreditsPanel()
  stage.preparePage()
  const quality = qualityFor(matchMedia('(pointer: coarse)').matches, location.search)
  const renderer = createRenderer()
  document.body.prepend(renderer.domElement)
  const scene = new THREE.Scene()
  scene.fog = new THREE.FogExp2(stage.fog, stage.density(quality))
  const camera = new THREE.PerspectiveCamera(62, 1, 0.12, FAR)

  await step('Loading the map')
  const [map, fronts, streets, heights, town, markings] = await Promise.all([fetchFile('./city.json', 'text'), fetchFile('./fronts.json', 'text'), fetchFile('./streets.json', 'text'), fetchFile('./heights.bin', 'arrayBuffer'), fetchFile('./town/index.json', 'json'), fetchFile('./town/markings.json', 'text')])
  const hasTestRoom = import.meta.env.DEV && new URLSearchParams(location.search).has('room')
  if (hasTestRoom) addTestRoom()
  const city = stage.createCity({ ...JSON.parse(map), fronts: JSON.parse(fronts), streets: JSON.parse(streets) }, heights, town)
  const field = new LightField(renderer, city.terrain, quality)
  stage.light(field, city)
  const anisotropy = Math.min(quality.anisotropy, renderer.capabilities.getMaxAnisotropy())
  const materials = await createMaterials(field, anisotropy, city.labels, quality.wallTexture)
  const shadow = new PlayerShadow(renderer.capabilities.reversedDepthBuffer, quality.shadowMap, stage.shadow)
  shadow.trim(renderer)
  Object.assign(materials, { bark: createTreeMaterial(field), spruce: createSpruceMaterial(field) })
  stage.dress(materials, field)
  const trees = new Trees(scene, materials.bark, materials.spruce, stage.trees(quality.trees))
  const loader = stage.createLoader({
    town: city.town,
    fetchText: (name) => fetchFile(`./town/${name}`, 'text'),
    post: (message) => tiles.worker.postMessage(message),
    onChange: (box) => {
      field.terrain.refresh(box)
      tiles.arrivedChunk(box)
      life?.vehicles?.refresh(box)
    },
  })
  let life = null
  let ambient = null
  const tiles = new Tiles({ gl: renderer.getContext(), scene, field, materials, trees, shadow, anisotropy, loader, patches: new GroundPatches(scene, materials.snow, city.terrain.ground), reach: quality.tiles, plain: quality.plain, slice: quality.slice, wear: quality.wear, ...stage.tiles })
  tiles.open(map, fronts, streets, heights, town, markings, hasTestRoom)
  const rooms = new Rooms({ scene, camera, renderer, field, tiles, city, materials, shadow, isStill })
  const windowGuests = new WindowGuests({ scene, camera, renderer, field, tiles, rooms, materials, most: quality.windowGuests, isStill })
  // Without this light in the picture three.js would use other shaders.
  shadow.light.layers.enable(1)

  // The worker builds the tiles while the page builds the square.
  const [first] = stage.views
  const loading = tiles.load(first.from[0], first.from[2], (share) => (status.textContent = `Building the town, ${Math.round(share * 100)}%`))
  await step('Decorating the square')
  const square = createSquare(field, materials, city, quality.plain)
  const sky = stage.createSky()
  scene.add(...square.objects, sky, shadow.light, shadow.light.target)
  let startSound
  const sound = new Sound({ city, fetchPack: () => fetchFile('./sound.bin', 'arrayBuffer'), ready: new Promise((done) => { startSound = done }), world: stage.sounds, isStill })
  const walker = new Walker(camera, renderer.domElement, {
    city,
    isOpen: (x, z) => tiles.isOpen(x, z),
    isIndoors: () => rooms.inside !== null,
    // The walls of a landmark come after the furniture, because the last one has the last word.
    collidersAround: (x, z) => [...rooms.colliders, ...square.colliders, ...tiles.collidersAround(x, z), ...(life?.buses?.collidersAround(x, z) ?? []), ...(life?.vehicles?.collidersAround(x, z) ?? []), ...(life?.scenes?.colliders ?? []), ...(life?.carriage?.collidersAround(x, z) ?? []), ...(life?.encounters?.colliders ?? [])],
  })
  const interactions = new Interactions({ walker, isTaken: () => Boolean(life?.buses?.ride.near) })
  const showOffer = createOfferLine(interactions)
  const photos = new Photos()
  const showTouch = createTouchControls(walker)
  const showControl = createControlNotice(walker.cursor)
  let jumps = 0
  /** Resolves to false when the player chose another place in the meantime. */
  const goTo = async (view) => {
    const [x, , z] = view.from
    const jump = ++jumps
    loader?.expect(x, z)
    // The present place stays in the picture for these 0.1 to 0.3 seconds, because the work in one step made a pause of 0.1 s.
    await inSteps(field.prepare(x, z), PREPARE_MS)
    if (jump !== jumps) return false
    // Going to a place ends a ride.
    life.buses?.ride.end()
    walker.show(view)
    ambient.jump()
    await tiles.load(x, z)
    // A place outside the centre gets its exact ground only now, and the player must stand on it.
    if (walker.x === x && walker.z === z) walker.show(view)
    return jump === jumps
  }
  // The loaders of people and cars start with the places around the camera.
  camera.position.set(...first.from)
  const lamps = Promise.withResolvers()
  life = loadLife({ renderer, scene, camera, field, city, tiles, square, walker, goTo, interactions, photos, quiet: () => sound.quiet, materials, quality, without: stage.life, isStill, lit: lamps.promise })
  await loading

  await step('Lighting the lamps')
  ambient = new Ambient(renderer, scene, city, field, [square.ice, materials.window, materials.pane, materials.water], quality.reflections, stage.ambient)
  ambient.capture((eye) => {
    trees.update(eye)
    shadow.follow(eye)
    field.follow(eye.x, eye.z)
    sky.position.copy(eye)
  })

  const statues = new StatueDetails({ scene, camera, renderer, field, tiles })
  const story = stage.createStory({ renderer, scene, camera, city, field, materials, walker, interactions, shadow, life })
  const snowfall = createSnowfall(field)
  scene.add(snowfall)

  const picture = new Picture(renderer, scene, camera, [materials.bulbs, snowfall.material, square.steam], quality)
  const show = createGoToMenu(stage.views, goTo)

  createSoundButton(sound)
  let saver = false
  createSaverButton((isOn) => { picture.saver = saver = isOn })
  const heard = {
    walker,
    // Passengers sit behind glass and do not talk.
    people: () => life.people?.cast.people.filter((p) => !p.inside && !isStill(p.x, p.z)) ?? [],
    sleds: () => life.people?.hill.riding ?? [],
    time: () => t,
    carriage: () => life.carriage?.heard() ?? null,
    snow: () => life.scenes?.heard() ?? [],
    room: () => rooms.heard(),
    concerts: () => [...(life.scenes?.concerts ?? []), ...(life.encounters?.concerts ?? [])],
    vehicles: () => [...(life.buses ? busesHeard(life.buses) : []), ...(life.vehicles?.heard() ?? []), ...(life.encounters?.heard ?? [])],
  }

  const clock = new THREE.Timer()
  let t = 0
  const move = (dt) => {
    t += dt
    life.buses?.update(dt, t)
    life.carriage?.update(dt)
    rooms.update(dt, walker, life.people)
    windowGuests.update(dt, walker, life.people)
    walker.update(dt)
    life.vehicles?.update(dt)
    life.scenes?.update(dt, walker, t)
    life.encounters?.update(dt, walker)
    story?.update(dt)
    life.people?.update(t, dt, walker, life.buses, [...(life.vehicles?.traffic.cars ?? []), ...(life.carriage?.bodies ?? [])])
  }
  const frame = (dt) => {
    renderer.info.reset()
    for (const step of stepsOf(dt, quality.longestStep)) move(step)
    showOffer()
    showTouch()
    showControl()
    document.body.classList.toggle('on-the-way', isOnTheWay(life))
    document.body.classList.toggle('at-edge', walker.atEdge)
    const { position } = camera
    const [ahead, files] = life.buses?.ahead() ?? []
    tiles.update(...(ahead ?? [position.x, position.z]), files ?? undefined)
    trees.update(position, camera)
    square.follow(position)
    statues.update(position)
    shadow.follow(position)
    field.follow(position.x, position.z)
    ambient.follow(position, dt)
    sky.position.copy(position)
    sky.scale.setScalar(camera.far / FAR)
    camera.updateMatrixWorld()
    rooms.draw()
    life.buses?.draw(t)
    life.vehicles?.draw(t)
    life.carriage?.draw()
    life.scenes?.draw(dt)
    snowfall.geometry.setDrawRange(0, picture.isBare ? BARE_FLAKES : Infinity)
    snowfall.keepOut(life.buses?.ride.bus, rooms.shown?.room)
    sound.update(dt, heard)
    picture.draw(t, dt, Boolean(rooms.inside?.room.hall))
    photos.develop(renderer.domElement)
  }
  // Used by tools/measure.mjs.
  window.tartu = Object.assign(life, { show, frame, walker, interactions, rooms, windowGuests, renderer, scene, field, shadow, tiles, statues, ambient, city, sound, picture, story, controls: () => walker.cursor.report() })
  await show(0)
  drawBehindCover(() => frame(0))
  lamps.resolve()
  await step('Calling the people and the buses')
  const prepared = stage.preparesAll && Promise.all([rooms.prepare(), windowGuests.prepare(), statues.prepare()]).catch((error) => console.warn('The first look at some things will take longer:', error))
  // On a slow line the city opens without them, and they come later. A world that prepares all waits for the last one, because its first draw stops the page.
  await (stage.preparesAll ? life.arrival : Promise.race([life.arrival, new Promise((done) => setTimeout(done, LONGEST_WAIT_MS))]))
  // People need some frames to find their places.
  for (let i = 0; life.people && (i === 0 || !life.people.isSettled) && i < MOST_FRAMES; i++) {
    frame(1 / 30)
    await pause()
  }
  await prepared
  await step('Ready')
  if (stage.preparesAll) {
    // Only the picture, because a step would send away what is prepared far from the player.
    await life.encounters.prepare(() => {
      shadow.redraw()
      drawAll(scene, () => picture.draw(t, 0))
    })
    // The map has the shadows of hidden things now.
    shadow.redraw()
  }
  frame(0.016)
  liftCover()
  document.body.classList.add('ready')
  startSound()
  const isDue = createPace()
  const displayRate = createDisplayRate()
  const lastInput = watchInput(() => walker.held.size > 0 || Boolean(walker.push))
  let draw = frame
  const loop = (now) => {
    const travels = walker.free || walker.seat !== null || Boolean(story?.isTurning)
    const rate = pictureRate({ now, lastInput: lastInput(), hasFocus: document.hasFocus(), travels, saver, hertz: displayRate(now), most: picture.rate })
    if (!isDue(now, rate)) return
    picture.watch(now, rate, tiles.isLoading)
    clock.update(now)
    draw(clock.getDelta())
  }
  if (new URLSearchParams(location.search).has('stats')) {
    const { createStats } = await import('./stats/stats.js')
    draw = createStats({ frame, renderer, scene, camera, field, shadow, picture, tiles, life, snowfall, goTo, view: first }, loop)
  }
  renderer.setAnimationLoop(loop)
}

/** `?globe` opens the centre of Tartu in a snow globe, and `?city` the whole city. Without them open.js asks. */
const begin = async () => start(new URLSearchParams(location.search).has('globe') ? (await import('./globe/stage.js')).GLOBE : CITY)

begin().catch((error) => {
  console.error(error)
  status.textContent = `The scene could not start: ${error.message}`
})
