# Describe a house

The space between the houses has its own guide in `tools/streets/README.md`.

One file `data/fronts/<id>.json` describes the real look of one ordinary house. `src/city/fronts/` draws it.
A house without a file gets random windows and colours. A well-known building with its own module in `src/landmarks` cannot have a file.

You need the evidence sheet of the house and the camera files, both from `tools/evidence/evidence.py`. The sheet has each wall as a straight picture with a grid of 1 m.
It shows floors, window columns, gables and colours. It does not show signs, frames, doors and ornaments, and trees or houses often hide the ground floor. Use street photos for those.

## Steps

1. Print the walls and the start of the file:

       node tools/fronts/walls.mjs "Rüütli 8"

   A house of the town outside the centre has no address on the map. Give its id, which is the number of the way in OpenStreetMap.

   `ringPoint` is the number of a wall. It is the same number as in `sheet.json`. Skip walls that stand against another house.
2. Save the printed JSON as `data/fronts/<id>.json`. Fill in the longest street wall first.
3. Check and pack. The command names each impossible value and writes `public/fronts.json` only when all files are possible:

       node tools/fronts/pack.mjs

4. Compare with the photos. One picture per house appears in the output folder:

       node tools/fronts/compare.mjs <output folder> <id>=<camera.json>,<camera.json>

   The camera files are in `reference/evidence/cameras`.
   `sheet.json` names the photos that show each wall, and the camera file has the same number.

   Without a camera, `<id>` alone gives only the picture from the street.
5. Use the straightened photo beside the camera file, not the original one. Correct what differs most, in this order: wall and roof height, number of windows, places and sizes, colours, small parts. Stop after three rounds.
6. Run `node --test 'test/fronts/*.test.js'`. Commit the file together with `public/fronts.json`.

## Measures

- `x` is in metres from the left end of the wall for a viewer in front of it. For windows, doors, signs and other parts it is the middle.
- Snap windows to a regular grid, because measured places differ by 0.3 to 1 m between two photos. Write a row at equal distances as `"x": { "from": 1.8, "to": 11.2, "count": 4 }`, and use a list of places only for an uneven row. All floors use the same columns where the photos agree.
- `y` is in metres above the base of the house, which `walls.mjs` prints. The street can be lower than the base, so a door can start below 0.
- An arch stands on top of `h`. `"arch": true` adds half of `w` to the height, and a number is the rise of a flatter arch in metres.
- Colours are `#rrggbb`. Take them from a part of the photo without sun or shadow, and correct them with the daylight picture.

## Fields

`src/city/fronts/format.js` has the full list with the allowed values. Everything is optional except fields marked with `!` there.

- House: `colour`, `surface`, `sideSurface` (of a side against another house, bricks if it is not given), `trim`, `frame`, `pipe`, `roof`, `walls`, `sources`.
- `roof`: `cover`, `colour`, `chimneys` with map places, `steps` with the `colour` and `surface` of the walls that stand on a measured roof, for example the sides of dormers. `corners` gives another height `y` to the corners of a measured roof at a map place, when the survey made a false point there. Only a house without a measured roof takes `eave`, `slope` and `rise`.
- Wall: `windows` (one entry per row, with the places in `x`), `doors`, `passages`, `zones` of colour from below, `plinth`, `bands`, `cornice`, `pilasters`, `quoins`, `gable`, `balconies`, `pipes`, `signs`, `flags`, `lamps`, `floodlights` (wide light for a car park).
- Ornaments of a wall: `panels` (raised fields, or boxes up to 1.5 m deep, with an own `surface`), `courses` (joints between large stones, from one height to another), `stripes` (painted from below to above, one at each `step` from `x0` to `x1`, for the near view only), `slats` (metal slats across the wall and in front of its windows, for the near view only), `statues`. A pilaster can have `from` and `to`, a `capital` colour and `round`, and several groups are a list. An arched opening gets a frame when it has a `surround`.
- `behind` in a row of windows or a door is the kind of the room: `office`, a kind of shop from `src/city/facade/shopKinds.js`, or `empty` for a room without a tenant. Without it, panes of the kind `shop` and doors of the kind `glass` show the shop that `src/data/shops.json` has nearest to them in the house, and gifts where it has none.
- `hours` of a door are the lines on a sheet behind its glass, for example `["E–R 10–18", "L 10–16"]`. `node tools/shopWindows/hours.mjs <town.json> <name>` prints them from OpenStreetMap. Use them only when it is certain that the door belongs to this shop.
- Windows and doors can have an `awning`. A door has one stone step, and `steps` gives it more. A door without `steps` that is more than 2 m above the ground opens to a balcony and gets no step.
- Above a wall: `attics` (a piece of wall or a stone railing on the cornice), `dormers` (`box`, `arch`, `eye` or `tri`, with `back` metres behind the wall), `mansard` (the steep part of a roof from `eave` up to the edge of the measured roof, only with a measured roof. `to` gives its upper edge where the measured roof has a hole).
- In front of a wall: `bays` (a bay with slanted sides that hangs on the wall), `canopies` (a slab, or a small gable roof with a `rise`, with or without `posts`), and `columns` under a balcony. A `gable` can have a `lunette` or an `oval` window, and a `curved` one has a round upper edge.
- `balconies` have an iron railing. A `parapet` colour gives them a closed front instead, for concrete or frosted glass.
- `"empty": true` on the house keeps all its windows dark.
- A sign with `"turned": true` has letters that are read from above to below. The kind `stacked` is a banner with upright letters below each other. It needs an `ink` for the letters, and `out` puts it in front of a column.
- `mural` is the painting of the university on Ülikooli 16, from `src/city/fronts/mural.js`. Windows in it stay free.
- `painting` is any other painting on a wall, as a list of flat shapes `{colour, points: [[x, y], …]}`. A later shape lies in front of an earlier one. It can reach into the gable, and windows stay free.
- `tower`: one more storey above the eave with a steep roof. `d` is its depth, `h` the height of the storey, `roof` the height of the roof, and `top` the width of its flat top as a share of `w`. On a cut corner, `y` and `back` set the foot of the tower and its distance behind the wall.
- `turret`: a round turret at a corner under a cone of tin. It hangs from `y` to `y + h`, and `back` is the distance of its middle behind the wall. `floors` gives the rows of windows, and `console` the height of the part below that becomes narrower.
- `parts`: a wall whose parts differ in height, or stand forward by `out` metres. Each part has `from` and `to` and any field of a wall. The parts fill the wall from left to right, and every `x` still counts from the left end of the whole wall. With `parts`, the wall itself has no other fields.
- `length` must be the length that `walls.mjs` prints. It shows later that the map has changed.

A wall with an entry shows only what its entry says. A door that is missing in the file is missing on the wall. A wall without an entry keeps its random windows in the colours of the house.

## Sources

Name each photo in `sources` with its link, author and licence. Put `"source": "<name>"` on a wall, a row of windows or any other part. Use `"source": "guess"` for a value that no photo shows. Photos themselves don't belong in the project.

## When no photo shows a wall

- A wall on a street: copy the rows of windows from the described wall of the same house, fit the number of columns to the length, and mark the entry as a guess.
- A yard wall: leave it out. The random windows are good enough there.
- A sign with `glow` has letters that shine in that colour, and without a `colour` it has no board. The kinds `round` and `roundHanging` are plates with one word on each line, and `lit` makes them shine. A `round` one with `out` stands that far in front of the wall, for example on a gable.
- A flag has the foot of its pole at `x` and `y`. Its `colours` are bands from the top, or from the pole with `upright`. With a `text` it is a banner that hangs down.
- `greens` puts spruce branches on the sill of a window or on the rail of a balcony.
- Don't invent names on signs. Leave the sign out.
- The ground floor is hidden by cars or trees: use the columns of the floor above, and mark that row as a guess.

## Good enough

- The number of floors, window columns, doors and shop windows is right on each described street wall.
- In the comparison, windows and the eave are within 0.3 m of the photo. A camera with `errorPx` above 15 cannot show this, so trust the straightened pictures more.
- The colours of wall, roof and frames look like the photo in the daylight picture.
- The house needs no more triangles than before. The six trial houses need 4,000 to 12,000 near the player and 800 to 3,100 far away. Frames, balconies and quoins cost most. Leave out a small part that nobody sees from the street.

## What the format cannot describe

- round corners of a wall
- scrolls and other free ornaments
- curved text, logos and flags

Add a field only when a house needs it. Add it to `format.js`, draw it in `describedWall.js`, and test both.
