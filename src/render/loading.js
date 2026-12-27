import * as THREE from 'three'

/** Draws one frame while the cover of the page hides the city. Null after that. */
let drawCovered = null
let isCovered = true

const nextFrame = () => new Promise(requestAnimationFrame)
/** Lets messages and other loaders in. A timer would wait at least 4 ms each time. */
const nextTask = () => new Promise((done) => {
  const { port1, port2 } = new MessageChannel()
  port1.onmessage = () => {
    port1.close()
    done()
  }
  port2.postMessage(null)
})

/** From now on `draw` shows a material for the first time, and the player does not see it. */
export const drawBehindCover = (draw) => { drawCovered = draw }
/** The player sees the city now, so loaders have to leave time for each frame. */
export function liftCover() {
  isCovered = false
  drawCovered = null
}

/** Tells whether the cover of the page still hides the city. A late frame does not matter then. */
export const isBehindCover = () => isCovered

/** Runs between two small steps of loading. */
export const pause = () => (isCovered ? nextTask() : nextFrame())

/** Runs a generator to its end, with some milliseconds of its work in each frame. A step that yields true ends its frame. */
export async function inSteps(steps, milliseconds = 4) {
  let since = performance.now()
  for (const isLast of steps) if (isLast || performance.now() > since + milliseconds) {
    await pause()
    since = performance.now()
  }
}

/** The shaders for the screen and for a render target differ, and the city is drawn into a target. */
export async function compile(renderer, group, camera, scene) {
  const target = new THREE.WebGLRenderTarget(1, 1)
  renderer.setRenderTarget(target)
  const compiled = renderer.compileAsync(group, camera, scene)
  renderer.setRenderTarget(null)
  target.dispose()
  await compiled
}

/**
 * Draws the whole scene once, also what is hidden or outside the picture. The graphics driver prepares a material at its first draw.
 * That takes 60 to 90 ms for each one, and the page waits. Behind the cover nobody sees it.
 */
export function drawAll(scene, draw) {
  const { onBeforeRender } = scene
  const changed = []
  // The frame chooses what is visible just before it draws, so the change comes after that.
  scene.onBeforeRender = () => scene.traverse((o) => {
    // Another light would change all shaders.
    if (o.isLight) return
    const { visible, frustumCulled, count } = o
    changed.push([o, { visible, frustumCulled, ...(o.isInstancedMesh && { count }) }])
    Object.assign(o, { visible: true, frustumCulled: false }, o.isInstancedMesh && !count && { count: 1 })
  })
  draw()
  scene.onBeforeRender = onBeforeRender
  // A frame can draw the scene more than once, so the first values come last.
  for (const [o, before] of changed.reverse()) Object.assign(o, before)
}

/**
 * The driver finishes a shader at its first draw, which takes some tens of milliseconds. Meshes are drawn once with matrices
 * of zero size. Behind the cover one frame draws all of them. Later each one gets its own frame.
 */
export async function warmUp(meshes) {
  const show = (mesh) => {
    if (mesh.isInstancedMesh) mesh.count = 1
    mesh.visible = true
  }
  if (drawCovered) {
    meshes.forEach(show)
    drawCovered()
    for (const mesh of meshes) mesh.visible = false
    return
  }
  for (const mesh of meshes) {
    show(mesh)
    await nextFrame()
    mesh.visible = false
    await nextFrame()
  }
}
