import { Bell } from '../../sound/Bell.js'
import { Carriage } from '../../sound/Carriage.js'
import { Sleds } from '../../sound/Sleds.js'
import { Snow } from '../../sound/Snow.js'
import { WakeSound } from '../wake/WakeSound.js'
import { Figures } from './Figures.js'
import { GlobeAir } from './GlobeAir.js'
import { MusicBox } from './MusicBox.js'
import { Players } from './Players.js'
import { Things } from './Things.js'
import { ToyTractor } from './ToyTractor.js'
import { prepareSounds } from './prepare.js'

/**
 * The sound of the snow globe, in the form of `sounds` in src/stage.js. No recording of a person is played: no talk, no choir, no violin.
 * The parts of the city that stay are the snow, the sleds and the carriage. The bell of Jaani kirik rings at its times, but with a note of the
 * key, because it can ring while the music box plays.
 */
export const globeSounds = (wake) => ({
  leftOut: ['murmur', 'murmur2', 'engine', 'water', 'bell', 'doors'],
  prepare: prepareSounds,
  createParts: (parts, { terrain: { ground } }) => {
    const bell = new Map([['bell', parts.sounds.get('churchBell')]])
    return [new GlobeAir(parts), new MusicBox(parts, wake), new Players(parts), new Figures(parts), new Bell({ ...parts, sounds: bell }), new Things(parts, ground), new ToyTractor(parts), new Sleds(parts), new Carriage(parts), new Snow(parts), new WakeSound(parts, wake)]
  },
})
