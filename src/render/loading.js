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

/** A short wait for the graphics driver. */
const rest = () => new Promise((done) => setTimeout(done, 4))

/** Lets the browser draw the page between two long parts of the start. After `pause` it can take the next part first. */
export const breath = () => new Promise((done) => setTimeout(done, 16))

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

/** The work of `compile` between two pauses, behind the cover and later. */
const STEP_MS = { covered: 30, open: 4 }
/** Shaders that the graphics driver links now: { program, isReady() }. */
const linking = []
/** The last link of a browser that links one shader after the other. */
let queue = Promise.resolve()

/** A fence behind the last command tells when the driver has done it. */
function fenceOf(gl) {
  const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)
  gl.flush()
  return () => gl.getSyncParameter(fence, gl.SYNC_STATUS) !== gl.UNSIGNALED
}

/** Waits for all shaders that a loader has sent to the driver. The first use of a shader that is not ready stops the page, for up to 1.4 s. */
async function linked() {
  while (linking.length) {
    const [first] = linking
    while (linking[0] === first && !first.isReady()) await rest()
    // Another loader can wait for the same shader.
    if (linking[0] !== first) continue
    linking.shift()
    // The driver answers questions about the shader here and not in the first frame with it.
    first.program.getUniforms()
    await pause()
  }
}

/**
 * Links the shaders of a group while the page goes on. Firefox does not have KHR_parallel_shader_compile. compileAsync() of three.js
 * takes each shader as ready there, and the next command of the page waits for all of them. So Firefox gets one shader at a time.
 * `onShare` gets the finished share of the group.
 */
export async function compile(renderer, group, camera, scene, onShare = () => {}) {
  const gl = renderer.getContext()
  const { programs } = renderer.info
  const isParallel = renderer.extensions.has('KHR_parallel_shader_compile')
  const objects = []
  group.traverse((object) => { if (object.material) objects.push(object) })
  // The shaders for the screen and for a render target differ, and the city is drawn into a target.
  const target = new THREE.WebGLRenderTarget(1, 1)
  const link = async (object) => {
    const known = new Set(programs)
    renderer.setRenderTarget(target)
    renderer.compile({ traverse: (visit) => visit(object), traverseVisible() {} }, camera, scene)
    renderer.setRenderTarget(null)
    const isDone = fenceOf(gl)
    for (const program of programs) if (!known.has(program)) linking.push({ program, isReady: () => program.isReady() && isDone() })
    if (!isParallel) await linked()
  }
  let since = performance.now()
  for (const [i, object] of objects.entries()) {
    await (isParallel ? link(object) : (queue = queue.then(() => link(object))))
    if (performance.now() < since + (isCovered ? STEP_MS.covered : STEP_MS.open)) continue
    onShare(i / objects.length)
    await pause()
    since = performance.now()
  }
  await linked()
  target.dispose()
}

/** Sends textures to the GPU, each one in its own step. */
export async function upload(renderer, textures) {
  for (const texture of textures) {
    renderer.initTexture(texture)
    await pause()
  }
}

/** Waits for all promises of { name: promise }, but not after the deadline. Returns the names of those that did not come. */
export async function missingAfter(deadline, promises) {
  const missing = new Set(Object.keys(promises))
  await Promise.race([deadline, Promise.all(Object.entries(promises).map(([name, promise]) => promise.then(() => missing.delete(name), (error) => console.warn(`An error in ${name}:`, error))))])
  return [...missing]
}

/** Things of the scene in one picture of `drawAll`, and materials that the graphics driver does not know yet. */
const [MOST_THINGS, MOST_MATERIALS] = [80, 5]

/**
 * Draws the whole scene once, also what is hidden or outside the picture. The graphics driver prepares a material at its first draw,
 * and the next command waits for that. All materials in one picture take 1.5 s, so each picture has only some new ones, and the page goes on meanwhile.
 * `draw()` makes one picture. `drawn` is a set for the things and materials of earlier calls, which are not drawn again.
 */
export async function drawAll(renderer, scene, draw, { drawn = new WeakSet(), onShare = () => {} } = {}) {
  const things = []
  scene.traverse((o) => { if (o.material && !drawn.has(o)) things.push(o) })
  let now = new Set()
  let fresh = 0
  const show = async () => {
    drawOnly(now, scene, draw)
    const isDone = fenceOf(renderer.getContext())
    now = new Set()
    fresh = 0
    while (!isDone()) await rest()
    await pause()
  }
  for (const [i, thing] of things.entries()) {
    drawn.add(thing)
    now.add(thing)
    for (const material of [thing.material].flat()) if (!drawn.has(material)) {
      drawn.add(material)
      fresh++
    }
    if (now.size === MOST_THINGS || fresh >= MOST_MATERIALS) {
      await show()
      onShare(i / things.length)
    }
  }
  if (now.size) await show()
}

function drawOnly(things, scene, draw) {
  const { onBeforeRender } = scene
  const changed = []
  // The frame chooses what is visible just before it draws, so the change comes after that.
  scene.onBeforeRender = () => scene.traverse((o) => {
    // Another light would change all shaders.
    if (o.isLight) return
    const { visible, frustumCulled, count, layers: { mask } } = o
    changed.push([o, { visible, frustumCulled, ...(o.isInstancedMesh && { count }) }, mask])
    Object.assign(o, { visible: true, frustumCulled: false }, o.isInstancedMesh && !count && { count: 1 })
    // A hidden thing would hide its children too.
    if (o.material && !things.has(o)) o.layers.mask = 0
  })
  draw()
  scene.onBeforeRender = onBeforeRender
  // A frame can draw the scene more than once, so the first values come last.
  for (const [o, before, mask] of changed.reverse()) {
    Object.assign(o, before)
    o.layers.mask = mask
  }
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
    await linked()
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
