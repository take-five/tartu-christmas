import * as THREE from 'three'
import { LANTERNS } from '../../../../carriage/model/coach.js'
import { REACH } from '../../../../people/material.js'
import { pause } from '../../../../render/loading.js'
import { loadFigure } from '../../figures/load.js'
import { dyesOf, figureMaterial } from '../../figures/material.js'
import { keyAt } from '../toyTractor.js'
import { COACH_REST, PONY, PONY_REST, rigName } from './bones.js'

/** From these distances the simpler models are enough, in metres. */
const [NEAR, MIDDLE] = [9, 40]
/** The lanterns are as bright as the round lamp of the toy tractor, see material.js. */
const GLOW = new THREE.Vector3(1.6, 0, 0)
/** The models look along +z and the bones along -z. */
const TURN = new THREE.Matrix4().makeScale(-1, 1, -1)

/** What brings the points of a model from its file to a bone that stands at `rest` there. The places in the file are shares of REACH. */
export const inverseOf = (rest) => TURN.clone().multiply(new THREE.Matrix4().makeTranslation(-rest.x, -rest.y, -rest.z)).scale(new THREE.Vector3(REACH, REACH, REACH))

/** The horse of felt and the painted carriage, for loadCarriage(). They move on the same bones as those of the city, see src/carriage/realCarriage.js. */
export async function toyCarriage({ field, renderer }) {
  const glow = { value: GLOW }
  const files = await Promise.all([['pony', PONY_REST], ['coach', COACH_REST]].map(async ([file, rest]) => ({ rest, ...await loadFigure(file) })))
  for (const texture of files.flatMap(({ colour, relief }) => [colour, relief])) {
    renderer.initTexture(texture)
    await pause()
  }
  const key = new THREE.Bone()
  const parts = files.map(({ rest, levels, colour, relief }) => {
    // It is seen from as far away as the carriage of the city.
    const material = figureMaterial(field, { colour, relief, dyes: dyesOf(), glow, fades: false })
    const meshes = levels.map((geometry) => Object.assign(new THREE.SkinnedMesh(geometry, material), { frustumCulled: false, receiveShadow: true }))
    return { rest, meshes }
  })
  return {
    bones: PONY,
    dress(rig) {
      const boneOf = (name) => rig.horse.bones.get(rigName(name)) ?? rig.coach.get(rigName(name)) ?? key
      for (const { rest, meshes } of parts) {
        const skeleton = new THREE.Skeleton(Object.keys(rest).map(boneOf), Object.values(rest).map(inverseOf))
        for (const mesh of meshes) mesh.bind(skeleton, new THREE.Matrix4())
      }
      const body = rig.coach.get('body').matrixWorld
      const { x, y, z } = COACH_REST.Key
      const place = new THREE.Matrix4()
      return {
        // All levels are visible at first, because loadCarriage() draws them once behind the cover.
        mesh: new THREE.Group().add(...parts.flatMap(({ meshes }) => meshes)),
        lanterns: LANTERNS.map(() => new THREE.Vector3(0, -100, 0)),
        show({ away, driven }) {
          const best = away < NEAR ? 0 : away < MIDDLE ? 1 : 2
          for (const { meshes } of parts) meshes.forEach((mesh, level) => { mesh.visible = level === best })
          key.matrixWorld.multiplyMatrices(body, place.makeRotationZ(keyAt(driven)).setPosition(-x, y, -z))
        },
      }
    },
  }
}
