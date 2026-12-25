# Rooms that the player can enter

A room is one object in `ROOMS` in `list.js`. The tile keeps a hole for its door and its windows. A picture of the closed front covers the holes until the player is within 32 m. Then `Rooms.js` draws the room.

All sizes are in metres. A place `[u, v]` is `u` to the right of the left end of the wall and `v` behind it, as a person on the street sees the wall.

    new Room({
      name: 'cafe', house: 723830,               // the id of the house on the map
      wall: [[-391.2, 1865.7], [-391.9, 1882.7]], // left and right end of the front wall on the map
      plan: [[3.5, 0.35], [13.5, 0.35], [13.5, 7], [3.5, 7]], // inner walls, at least 0.35 behind the outer ones
      rise: 0.15,                                 // floor above the street in front of the first door
      height: 2.6,
      doors: [{ u: 8.5, w: 1.1, h: 2.1, colour: '#33463d' }],
      windows: [{ u: 5.8, w: 1.7, y: 0.75, h: 1.35 }], // y counts from the floor
      colours: { floor, wall, dado, ceiling, frame },
      flooring: 'boards',                         // or 'tiles' or 'plain'
      walls: 'plaster',                           // or 'plain'
      vault: { spring: 2.25, arches: [[3.55, 4.15]] }, // optional: height of its lower ends, and brick arches from v to v
      furniture: [{ kind: 'table', at: [5, 1.5], turn: 0 }], // kinds are in furniture.js
      lamps: [{ at: [6, 5.2], y: 2.1, power: 7, reach: 9, colour: '#ffc988', shade: 'cone' }], // at most 8
      guests: [{ at: [4.35, 1.5], turn: -90, seat: 0.47, act: 'sit', isWarm: true }],
      staff: [{ at: [6, 6.1], turn: 0, act: 'serve', who: 'w5' }],
      visits: { order: { at: [6, 4.4], turn: 180 }, seats: [{ at: [5.65, 1.5], turn: 90, seat: 0.47 }] },
    })

- An opening in another wall has its own `wall`, and its `u` counts along that one. A room can have several doors.
- `slides: true` makes a door of two glass leaves, as in a mall.
- With `turn: 0` a piece or a person looks at the street. Degrees go clockwise from above.
- The floor must be above the ground of the whole plan. It can be 0.5 m above the street, or higher with steps.
- A door is at least 0.9 m wide, because the player needs 0.7 m.
- A landmark with its own obstacles adds `hollow: hollowed([ring], roomsOf(id))` to the collider with its outline `ring`. It also has to leave the wall open, and draw `measuredOpenings` with `addOpening`.
- Lamps with the shade `cone` or `spot` shine down. `paper` and a lamp without a shade shine to all sides.
- `shade.js` makes corners and the floor near furniture darker once, in the colours of the corners of the mesh. It costs nothing in each picture.
- A guest who `isWarm` has no coat and no hat. The staff have aprons, and `who` is the character of one of them. Only the characters in `BAREHEADED` in `guests.js` have hair on the whole head.
- With `visits`, one passer-by after another comes in, goes to the place `order`, sits down on one of the free `seats` or leaves with a cup, and goes back to the street. `Visits.js` works only while the room is drawn.
- `write` in `words.js` puts a word on a menu or a card. Add new words to its list. All rooms share one small picture of the words.
- The dog and all other people use the closed outline of the house.
- The lamps are not in the light field of the city, because it has no walls. A material for things in a room is made with `roomField`.

`npm run dev` with `?room` in the address has a test room in a house at -391, 1874.
