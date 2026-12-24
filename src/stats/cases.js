import { compile } from '../render/loading.js'

/** Hides objects and returns a function that shows them again. Some objects change `visible` by themselves, but not their layers. */
function hide(objects) {
  const masks = objects.map((object) => object.layers.mask)
  for (const object of objects) object.layers.mask = 0
  return () => objects.forEach((object, i) => { object.layers.mask = masks[i] })
}
const within = (...roots) => {
  const all = []
  for (const root of roots) root?.traverse((object) => all.push(object))
  return all
}

/** Takes parts of the moving world away, so that nobody moves them and nobody draws them. */
function remove(life, names, roots) {
  const parts = names.map((name) => life[name])
  const show = hide(within(...roots))
  for (const name of names) life[name] = null
  return () => {
    names.forEach((name, i) => { life[name] = parts[i] })
    show()
  }
}

/** Shaders with other parts are compiled before the measurement starts. */
async function rebuilt({ scene, camera, renderer }, change) {
  const materials = new Set(within(scene).flatMap((object) => object.material ?? []))
  const apply = async (isOff) => {
    change(isOff)
    for (const material of materials) if (material.isMeshStandardMaterial) material.needsUpdate = true
    await compile(renderer, scene, camera, scene)
  }
  await apply(true)
  return () => apply(false)
}

/**
 * What the test switches off: [name, off(world)]. `off` returns a function that brings the part back, or null when this
 * device has no such part.
 */
export const CASES = [
  ['Everything', () => () => {}],
  ['No shadows', async (world) => {
    const { light } = world.shadow
    if (!light.castShadow) return null
    return rebuilt(world, (isOff) => { light.castShadow = !isOff })
  }],
  ['No people', ({ life }) => remove(life, ['people', 'scenes', 'encounters', 'carriage'], [life.people?.drawing.scene])],
  ['No cars and buses', ({ life }) => remove(life, ['vehicles', 'buses'], [life.vehicles?.drawing.group, life.buses?.drawing.group])],
  ['No glow', ({ picture, renderer }) => {
    picture.glow.enabled = false
    picture.glow.empty(renderer)
    return () => { picture.glow.enabled = true }
  }],
  ['No snowfall', ({ snowfall }) => hide([snowfall])],
  ['No reflections', (world) => {
    const { scene } = world
    const { environment } = scene
    return rebuilt(world, (isOff) => { scene.environment = isOff ? null : environment })
  }],
  ['No lamp light on surfaces', (world) => rebuilt(world, (isOff) => { world.field.isDark = isOff })],
  ['No distant houses', ({ tiles }) => hide([...tiles.tiles.values()].filter(({ near }) => !near).flatMap(({ meshes }) => [...meshes.values()]))],
  ['No trees', ({ tiles: { trees } }) => hide([...trees.meshes.flat(), trees.spruces.mesh])],
  ['Half the pixels', ({ picture }) => {
    const { step } = picture
    picture.hold({ ...step, share: step.share / 2 })
    return () => picture.hold(step)
  }],
  // The difference to the first line shows how much the results change by themselves.
  ['Everything again', () => () => {}],
]
