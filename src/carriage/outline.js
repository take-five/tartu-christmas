import { beside } from '../bus/place.js'
import { SIZE } from './size.js'

const box = (place, half, ahead, behind) => [[-half, -ahead], [half, -ahead], [half, behind], [-half, behind]].map(([right, back]) => beside(place, right, back))

/** The corners of the horse with its shafts, and of the carriage, with some room around them. */
export function outlines({ horse, coach }, room = 0) {
  const axle = SIZE.wheelbase / 2
  return [
    box(horse, SIZE.horse / 2 + room, SIZE.nose + room, SIZE.shafts),
    box(coach, SIZE.width / 2 + room, axle + SIZE.front + room, axle + SIZE.tail + room),
  ]
}
