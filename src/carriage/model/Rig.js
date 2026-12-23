import * as THREE from 'three'
import { axesOf, within } from '../../bus/pose.js'
import { matrixOf } from '../../vehicles/pose.js'
import { Horse } from '../horse/Horse.js'
import { SIZE } from '../size.js'
import { BONES, HANDS } from './coach.js'

/** The hinge of the shafts at the front axle, and the place where the harness of the horse holds them, in metres. */
const [HINGE, TUG] = [[0, 0.62, -0.05], [0, 1.02, 0.42]]
/** The lap blanket lies here in the body. Without passengers it has no size. */
const LAP = [0, 0.62, 0.42]
const HALF = SIZE.track / 2
const wheels = { wheelFL: [-HALF, SIZE.front], wheelFR: [HALF, SIZE.front], wheelRL: [-HALF, SIZE.rear], wheelRR: [HALF, SIZE.rear] }

const [moved, wheelStand] = [new THREE.Matrix4(), new THREE.Matrix4()]
const [ahead, up, right, from, to] = Array.from({ length: 5 }, () => new THREE.Vector3())

/** Sets the matrix of a bone that stands on the ground. */
const put = (matrix, place, pose) => matrix.fromArray(matrixOf(place, pose))

/** The skeleton of the horse and of the carriage in one list, and the matrices of all its bones in the world. */
export class Rig {
  constructor(bones) {
    this.horse = new Horse(bones)
    this.coach = new Map(BONES.map((name) => [name, new THREE.Bone()]))
    const list = [...this.horse.bones.values(), ...this.coach.values()]
    for (const bone of list) bone.matrixWorldAutoUpdate = false
    this.first = this.horse.bones.size
    const inverses = [...bones.map(({ at }) => new THREE.Matrix4().makeTranslation(...at.map((v) => -v))), ...BONES.map(() => new THREE.Matrix4())]
    this.skeleton = new THREE.Skeleton(list, inverses)
  }

  /** `places` come from Track.at(), `poses` from standOn(), and `rolled` is the way of the wheels in metres. */
  place(places, poses, rolled, isLapCovered) {
    const { horse, coach } = this
    put(horse.root.matrixWorld, places.horse, poses.horse)
    for (const child of horse.root.children) this.#follow(child, horse.root.matrixWorld)
    const world = (name) => coach.get(name).matrixWorld
    put(world('body'), places.coach, poses.body)
    put(world('axle'), places.axle, poses.axle)
    moved.makeTranslation(...HANDS)
    horse.bones.get('hands').matrixWorld.multiplyMatrices(world('body'), moved)
    const size = isLapCovered ? 1 : 0
    world('lap').multiplyMatrices(world('body'), moved.makeScale(size, size, size).setPosition(...LAP))

    const axle = axesOf(places.axle, poses.axle)
    from.set(...within(axle, { x: HINGE[0], y: HINGE[1], z: HINGE[2] }))
    to.set(...within(axesOf(places.horse, poses.horse), { x: TUG[0], y: TUG[1], z: TUG[2] }))
    ahead.subVectors(to, from).normalize()
    right.crossVectors(ahead, up.set(...axle.up)).normalize()
    up.crossVectors(right, ahead)
    world('shafts').makeBasis(right, up, ahead.negate()).setPosition(from)

    put(wheelStand, places.coach, poses.wheels)
    for (const [name, [x, radius]] of Object.entries(wheels)) {
      const isFront = name[5] === 'F'
      moved.makeRotationX(-rolled / radius).setPosition(x, radius, isFront ? 0 : SIZE.wheelbase / 2)
      world(name).multiplyMatrices(isFront ? world('axle') : wheelStand, moved)
    }
  }

  #follow(bone, parent) {
    bone.updateMatrix()
    bone.matrixWorld.multiplyMatrices(parent, bone.matrix)
    for (const child of bone.children) this.#follow(child, bone.matrixWorld)
  }
}
