import { Outfit } from './wear/Outfit.js'
import { dressMembers } from './members.js'

/** Makes the clothes and the things of a group in small steps, and takes them off the graphics chip again. */
export class Wardrobe {
  constructor(scene, material) {
    Object.assign(this, { scene, material })
  }

  start(group, members) {
    const { scene, material } = this
    const outfit = new Outfit(members.filter(({ animal }) => !animal))
    const steps = dressMembers(outfit, group, members)
    let mesh = null
    let passed = 0
    return {
      /** Does the next part of the work. True when everything is ready. */
      step() {
        if (mesh) return true
        if (!steps.next().done) return false
        mesh = Object.assign(outfit.mesh(material), { visible: false })
        scene.add(mesh)
        return false
      },
      draw(dt, isSeen) {
        passed += dt
        if (!mesh) return
        mesh.visible = isSeen
        if (!isSeen) return
        outfit.update(passed)
        passed = 0
      },
      remove() {
        mesh?.removeFromParent()
        mesh?.geometry.dispose()
        mesh?.skeleton.dispose()
      },
    }
  }
}
