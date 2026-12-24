import * as THREE from 'three'
import { lit } from '../light/LightField.js'
import { BONES } from './skeleton.js'

/** The simple model is used from this distance. A dog fades between the two others and is not drawn beyond them. In metres. */
const [SIMPLE, FADE, GONE] = [13, 80, 100]

/** Draws a dog from Dog.js in one draw call. `levels` come from readAnimal(), and `map` is the coat. */
export class DogDrawing {
  sphere = new THREE.Sphere(new THREE.Vector3(), 0.9)
  frustum = new THREE.Frustum()
  #view = new THREE.Matrix4()

  constructor({ levels, map, field, simple = SIMPLE }) {
    Object.assign(this, { levels, simple })
    this.bones = BONES.map(() => Object.assign(new THREE.Bone(), { matrixAutoUpdate: false, matrixWorldAutoUpdate: false }))
    const inverses = BONES.map(({ at: [x, y, z] }) => new THREE.Matrix4().makeTranslation(-x, -y, -z))
    this.mesh = new THREE.SkinnedMesh(levels.near, coatMaterial(field, map))
    this.mesh.bind(new THREE.Skeleton(this.bones, inverses), new THREE.Matrix4())
    Object.assign(this.mesh, { visible: false, frustumCulled: false, receiveShadow: true })
  }

  /** Shows the first of `dogs` that the camera sees. Its owner reads `isSeen`, because the lead is drawn with the people. */
  draw(dogs, camera) {
    this.mesh.visible = false
    for (const dog of dogs) {
      dog.isSeen = !this.mesh.visible && this.#sees(dog, camera)
      if (!dog.isSeen) continue
      dog.pose()
      BONES.forEach(({ name }, i) => this.bones[i].matrixWorld.copy(dog.bones.get(name).matrixWorld))
      this.mesh.geometry = this.levels[camera.position.distanceTo(this.sphere.center) < this.simple ? 'near' : 'far']
      this.mesh.visible = true
    }
  }

  #sees({ x, z, floor, heading }, camera) {
    this.sphere.center.set(x - Math.sin(heading) * 0.25, floor + 0.35, z - Math.cos(heading) * 0.25)
    if (camera.position.distanceTo(this.sphere.center) > GONE) return false
    this.frustum.setFromProjectionMatrix(this.#view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
    return this.frustum.intersectsSphere(this.sphere)
  }
}

/** The fourth number of a colour is the gloss, as for the horse. 0 gives light, which is the lamp at the collar. */
const coatMaterial = (field, map) => lit(new THREE.MeshStandardMaterial({ map, vertexColors: true, roughness: 0.8, alphaToCoverage: true }), field, {
  surface: /* glsl */ `
    diffuseColor.rgb *= vColor.rgb;
    float gloss = vColor.a;
    roughnessFactor = 0.95 - gloss * 0.7;
    diffuseColor.a = 1.0 - smoothstep( ${FADE}.0, ${GONE}.0, distance( vWPos, cameraPosition ) );
  `,
  emissive: 'totalEmissiveRadiance += ( 1.0 - step( 0.004, gloss ) ) * vec3( 0.9, 0.42, 0.14 );',
})
