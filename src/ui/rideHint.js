/** The help text is not needed while a bus or the carriage is on its way. It comes back at a stop, where the player can get off. */
export function isOnTheWay({ buses, carriage }) {
  if (buses?.ride.bus) return !buses.ride.bus.standing
  return Boolean(carriage?.ride.isOn) && carriage.ride.carriage.mode === 'drives'
}
