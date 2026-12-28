import { compile, pause } from '../../../render/loading.js'

/** Returns the `prepare` of FeltPuppet.js, which sends a figure to the GPU. Each step of the work has its own frame, because the player can be in the town already. */
export function sender({ renderer, camera, scene }) {
  return async (group, textures) => {
    for (const texture of textures) {
      renderer.initTexture(texture)
      await pause()
    }
    await compile(renderer, group, camera, scene)
  }
}
