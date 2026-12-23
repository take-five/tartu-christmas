/**
 * One heavy horse and an open carriage, in metres. The route is the way of the point between the fore feet.
 * `shafts` is the distance from there to the front axle, and `wheelbase` the one between the axles.
 */
export const SIZE = { nose: 1.05, shafts: 2.95, wheelbase: 1.95, tail: 0.95, width: 1.72, horse: 0.72, track: 1.42, front: 0.43, rear: 0.56 }
/** From the nose of the horse to the back of the carriage. */
export const LENGTH = SIZE.nose + SIZE.shafts + SIZE.wheelbase + SIZE.tail
