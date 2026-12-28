import { SCENES } from '../../scenes/groups/groups.js'
import { addFolder } from '../../scenes/wear/folder.js'
import { addSack } from '../../scenes/wear/santa.js'
import { SANTA, sizeOf } from './figures/casting.js'
import { CHOIR, FIDDLE } from '../sound/pieces.js'
import { overMarket } from '../square/ways.js'

/** Left out: the wedding is about its clothes, and the balls of the family with the snowman are placed for the arms of real people. */
const LEFT_OUT = ['wedding', 'snowmanFamily']

const without = ({ dress, ...member }) => member
const as = (id, look) => (member) => ({ ...without(member), id, look: { ...member.look, ...look } })
const sized = (member) => (member.size ? { ...member, size: member.size * sizeOf(member.id) } : member)

/** Clothes that are cut for the bodies of real people go away, and the figures wear their own. Things in the hands stay. */
const CHANGES = {
  // The three women are the same figure, like dancers of one group.
  folkDress: ({ members, ...group }) => ({ ...group, members: members.map((m) => (m.hold === 'wrap' ? as('w12')(m) : as({ m4: 'm1', m9: 'm5' }[m.id] ?? m.id, { coat: '#2b3a63', noHat: false })(m))) }),
  students: ({ members, ...group }) => ({ ...group, members: members.map(without) }),
  santa: ({ members: [him, ...others], ...group }) => ({ ...group, members: [{ ...him, id: SANTA, width: 1, dress: [addSack] }, ...others] }),
  choir: ({ members, ...group }) => ({ ...group, piece: CHOIR, members: members.map((m, i) => ({ ...m, id: m.id === SANTA ? 'm1' : m.id, dress: i ? [addFolder] : [] })) }),
  dogWalker: ({ members, ...group }) => ({ ...group, members: members.map((m) => (m.id === SANTA ? { ...m, id: 'm3' } : m)) }),
  couple: ({ members: [him, her], ...group }) => ({ ...group, members: [{ ...him, id: 'm1' }, her] }),
  // The owl shows the town to the visitors.
  tour: ({ members, ...group }) => ({ ...group, members: members.map((m) => (m.id === 'm12' ? { ...m, id: 'm2' } : m)) }),
  musician: (group) => ({ ...group, piece: FIDDLE }),
}

/** The street scenes for figures of felt, in the form of src/scenes/groups/groups.js. */
export const FELT_SCENES = SCENES.filter(({ id }) => !LEFT_OUT.includes(id)).map((group) => CHANGES[group.id]?.(group) ?? group).map(({ members, ways, ...group }) => ({ ...group, ...(ways && { ways: ways.map(overMarket) }), members: members.map(sized) }))
