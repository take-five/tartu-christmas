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
      flooring: 'boards',                         // or 'tiles', 'stone', 'herringbone' or 'plain'
      walls: 'plaster',                           // or 'plain'
      vault: { spring: 2.25, arches: [[3.55, 4.15]] }, // optional: height of its lower ends, and brick arches from v to v
      furniture: [{ kind: 'table', at: [5, 1.5], turn: 0 }], // kinds are in furniture.js
      lamps: [{ at: [6, 5.2], y: 2.1, power: 7, reach: 9, colour: '#ffc988', shade: 'cone' }], // at most 8
      guests: [{ at: [4.35, 1.5], turn: -90, seat: 0.47, act: 'sit', isWarm: true, meal: ['cup', 'cake'] }],
      staff: [{ at: [6, 6.1], turn: 0, act: 'serve', who: 'w5' }],
      visits: { meal: ['cup'], order: { at: [6, 4.4], turn: 180 }, seats: [{ at: [5.65, 1.5], turn: 90, seat: 0.47 }] },
    })

- An opening in another wall has its own `wall`, and its `u` counts along that one. A room can have several doors.
- `slides: true` makes a door of two glass leaves, as in a mall. `solid: true` makes a painted leaf without glass.
- `colours.back` is the colour of the wall opposite the front wall, if it is not that of the others.
- `colours.dado` is the colour of the lowest metre of the walls. With `null` the walls are one piece, because the computed light of two pieces shows a faint line between them.
- `well: { u0, v0, v1, front }` is an opening in the ceiling above stairs at the right wall: from `u0` to the wall and from `v0` to `v1`. The space above goes on towards the street up to `front`. The room needs four straight walls.
- With `turn: 0` a piece or a person looks at the street. Degrees go clockwise from above.
- `porch` is how far the snow stays away behind the plan, for a closed gallery that a landmark draws there.
- The floor must be above the ground of the whole plan. It can be 0.5 m above the street, or higher with steps.
- A room with `isSunk` lies lower than the street, or lower than the ground that the survey has below its house. The ground gets a hole there.
- `y` of a door is the height of its sill above the floor of the room. The door can lead to an upper floor of a hall or to a slope.
- A door is at least 0.9 m wide, because the player needs 0.7 m.
- A landmark with its own obstacles adds `hollow: hollowed([ring], roomsOf(id))` to the collider with its outline `ring`. It also has to leave the wall open, and draw `measuredOpenings` with `addOpening`.
- A room can go on into other houses. `also` has their ids, and `crossings` are the gaps in the walls between two houses, each as two places. Both landmarks draw that wall with `wallAcross`. One landmark adds the obstacle around all the houses, and the others have `hollow: []`. A wall of a house that stands in the room is a figure, see `asFigure`.
- Lamps with the shade `cone`, `cup`, `spot` or `disc` shine down. `disc` and `sconce` are on an arm, and their `turn` is that of a piece at the wall. All other lamps shine to all sides.
- `shade.js` makes corners and the floor near furniture darker once, at the corners of the mesh. It costs nothing in each picture. A hall does not use it.
- `isBaked: true` lights the room with the files that `tools/rooms` made in Blender, in place of the lamps and `shade.js`. Its furniture has the forms of `public/rooms/models.glb.gz`. After a change of the room they have to be made again. Such a room does not use `shade.js`. When a file is missing or takes longer than 4 seconds, the lamps light the room and the furniture has simple forms.
- A guest who `isWarm` has no coat and no hat. The staff have aprons, and `who` is the character of one of them. People with `indoors` in `public/people/manifest.json` have a second body for this, and those with `apron` can be staff. `people/Wardrobe.js` gets the files when the page prepares the room, and frees the memory with the room.
- A guest with a `meal` eats and drinks. The names of the things are in `people/tableware/things.js`. They stand 0.47 and 0.51 m before the middle of the chair, so the edge of the table must be 0.26 to 0.35 m away from there. `table` is the height of the table when it is not 0.76 m. The table itself has no cups then. `people/dining.js` chooses the moments, and `people/moves/dining.js` has the movements.
- With `visits`, one passer-by after another comes in, goes to the place `order`, sits down on one of the free `seats` or leaves with a cup, and goes back to the street. The visitor is an obstacle for the player, also in the doorway. When the player stands in the doorway, the visitor steps back and waits. `Visits.js` works only while the room is drawn.
- `write` in `shapes.js` puts a word on a menu or a card, with the letters of `landmarks/parts/glyphs.js`. The signs in a hall use the same letters.
- The dog and all other people use the closed outline of the house.
- The lamps are not in the light field of the city, because it has no walls. A material for things in a room is made with `roomField`.

## A hall of a mall

A room with a `hall` has shops around it and can have several floors. `kaubamaja.js`, `kvartal.js`, `tasku.js` and `eeden.js` are the halls, and their parts are in `mall/`.

    hall: {
      top: 16.6,                                  // the highest point of the glass roof above the floor
      openings: [[41.6, 29.4, 48.6, 36.8]],       // holes in the upper floors, [u0, v0, u1, v1]. The first one gets the glass roof
      storeys: [{ y: 0, sides: [{ from: [41, 0.5], name: 'SPRINGFIELD', kind: 'clothes', board: '#1c1a19', sign: '#ffffff' }] }],
      escalators: [{ storey: 0, at: [45.3, 39.2], run: 10.8, rise: 5.07 }], // the foot, and they go up along v
    },
    walkers: [{ way: [[47, 4], [47, 24], [43, 24]], far: 0, storey: 0 }],

- Each side goes from its `from` to the `from` of the next one, clockwise from above. The `plan` of the room is the outline of all floors together.
- A side with no `kind` is a stone wall. One with a `kind` but no `name` is a window. `isExit` makes closed doors, `isStreet` marks the wall with the doors of the room, and `isNight` is a high window with the evening behind it.
- The kinds of shops are in `src/city/facade/shopKinds.js`. Their pictures are those of the windows on the street.
- All floors must lie within the `plan`.
- An opening can also be `{ storeys: [1], ring }`, a polygon in the floors with these numbers. The `ring` goes clockwise. `skylight: { at: [u0, v0, u1, v1], eaves }` then gives the place of the glass roof. With `storey` it stands on the ceiling of that storey and not of the last one. `skylight: null` is a hall without one. With `turn` the box is in axes that are turned like an escalator with this `turn`, and `bars` is the number of its beams less one.
- `turn` of an escalator turns its way up. With 0 it goes up along `v`. `isOpenBelow` lets people walk below its high part, and `body` is the colour of its lower side.
- `isStairs: true` makes fixed stairs in place of an escalator. They carry nobody.
- `annexes` of a storey are the outlines of parts that no passage connects with the rest of it, for example a landing. Each one is a list like `sides`.
- `islands` of a storey are shops that stand free in the hall. Their sides go the other way round.
- The first door is on the storey with `y: 0`. Storeys below it come first in the list and have a negative `y`, and such a room is `isSunk`. `height` of a storey is for one with another ceiling than the room.
- The page draws only the storeys that the player can see. `hallParts` makes a mesh for each storey, and `storeysSeen` in `mall/sight.js` looks through the holes in the floors.
- `slopes: [{ ring, from, to, rise }]` of a storey are passages that go up to a door, or down with a negative `rise`. An escalator with a negative `rise` goes down such a passage and stays on its storey. `flat` is the outline of the floor without them.
- `shafts: [{ storey, top, sides }]` are parts of a hall that are higher than one floor.
- `look` is the name of the colours and surfaces in `mall/looks.js`: `warm` for Kaubamaja, `white` for Kvartal, `raw` for Tasku and `garden` for Eeden. With `raw` an opening has an edge of concrete and a railing of wires.
- `tone` of a side is one of the wall colours in the `tones` of its look. `box` is the colour of a lit box behind the name of a shop, in a look where the name stands above the glass.
- The light of the lamps is computed once for a grid of points, so a hall can have hundreds of them. `ceilingLamps` puts them at the panels that `mall/surfaces.js` draws.
- `storey` puts a piece, a guest or a walker on an upper floor. A piece that is `tall` is an obstacle on all floors.

`npm run dev` with `?city&room` in the address has a test room in a house at -391, 1874.
