import * as THREE from 'three'
import { LeaningHouse } from './LeaningHouse.js'
import { createDome } from './dome.js'
import { boards, fountain } from './fountain.js'
import { house } from './house.js'
import { createFeetShade, createIce } from './ice.js'
import { forest, paintGround, pavement, snowGround } from './island.js'
import { LANTERN_HEIGHT, warmAt } from './lamps.js'
import { HOUSES, LANTERNS, RINK, STALLS } from './layout.js'
import { paintRoom } from './room.js'
import { Skaters } from './skaters/Skaters.js'
import { createFlakes, createHalos } from './sparks.js'
import { stall } from './stall.js'
import { townHall } from './townHall.js'
import { Toybox } from './toy/Toybox.js'
import { createFinish } from './toy/finish.js'
import { christmasTree, lantern } from './tree.js'

/** The ice shows a mirror picture to an eye within this many metres. */
const MIRROR_REACH = 26
const DUSK = '#262e50'
/** The colour of the air full of snow. */
const STORM = new THREE.Color('#7388c0')
const CLEAR = 0.0065

/** Everything in the globe. */
export function createWorld(renderer, snow) {
  const scene = new THREE.Scene()
  scene.fog = new THREE.FogExp2(DUSK, CLEAR)
  const finish = createFinish()
  const groundFinish = createFinish(paintGround())
  const dome = createDome(paintRoom(), finish.uniforms.noiseMap.value)
  light(renderer, scene, dome)

  const still = (build, material) => {
    const box = new Toybox()
    build(box)
    const mesh = new THREE.Mesh(box.build(warmAt), material)
    mesh.castShadow = mesh.receiveShadow = true
    scene.add(mesh)
    return mesh
  }
  still(snowGround, groundFinish).castShadow = false
  still((box) => {
    townHall(box)
    HOUSES.forEach((h) => house(box, h))
    christmasTree(box)
    STALLS.forEach((s) => stall(box, s))
    LANTERNS.forEach(([x, z]) => lantern(box, x, z, LANTERN_HEIGHT))
    boards(box)
    forest(box)
    pavement(box)
  }, finish)
  const basin = still(fountain, finish)
  const basinInIce = new THREE.Mesh(basin.geometry, finish)
  basinInIce.scale.y = -1
  scene.add(basinInIce)

  const sleeper = new LeaningHouse(finish)
  const skaters = new Skaters(finish)
  const shade = createFeetShade([skaters.him, skaters.her])
  const flakes = createFlakes(snow)
  const halos = createHalos()
  scene.add(dome, ...sleeper.objects, ...skaters.objects, createIce(), shade, flakes, halos)

  let time = 0
  return {
    scene, sleeper, skaters,
    shake() {
      sleeper.startle()
      skaters.fall()
    },
    resize(height) {
      for (const points of [flakes, halos]) points.material.uniforms.viewHeight.value = height
    },
    update(dt, sway, eye) {
      time += dt
      // So much snow in the air hides what is far away.
      scene.fog.density = CLEAR + snow.whirl * 0.012
      scene.fog.color.set(DUSK).lerp(STORM, snow.whirl * 0.8)
      // From far away the ice is a thin line, and nobody sees what it mirrors.
      basinInIce.visible = skaters.reflection.visible = Math.hypot(eye.x - RINK.x, eye.z - RINK.z) < MIRROR_REACH
      finish.uniforms.time.value = flakes.material.uniforms.time.value = time
      dome.material.uniforms.sway.value.set(sway.roll * 1.6, sway.pitch * 1.5)
      sleeper.update(dt)
      skaters.update(dt)
      shade.update()
      flakes.update()
    },
  }
}

/** The evening light of the room: a lamp behind the visitor, blue light from the window, and the colours of the room in every surface. */
function light(renderer, scene, dome) {
  const room = new THREE.Scene()
  room.add(dome)
  const pmrem = new THREE.PMREMGenerator(renderer)
  scene.environment = pmrem.fromScene(room, 0.03, 0.1, 200, { size: 128, position: new THREE.Vector3(0, 12, 0) }).texture
  scene.environmentIntensity = 0.42
  pmrem.dispose()
  scene.add(new THREE.HemisphereLight('#7f97e0', '#2c2750', 0.62))
  const lamp = new THREE.DirectionalLight('#ffc592', 0.7)
  lamp.position.set(-38, 62, 58)
  lamp.castShadow = true
  Object.assign(lamp.shadow.camera, { left: -64, right: 64, top: 64, bottom: -64, near: 10, far: 190 })
  lamp.shadow.mapSize.set(2048, 2048)
  lamp.shadow.radius = 3
  lamp.shadow.normalBias = 0.12
  lamp.shadow.bias = -0.0006
  // The town stands still, so its shadows are drawn once.
  lamp.shadow.autoUpdate = false
  lamp.shadow.needsUpdate = true
  scene.add(lamp)
  const window_ = new THREE.DirectionalLight('#7ea0ff', 0.75)
  window_.position.set(40, 34, -60)
  scene.add(window_)
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap
}
