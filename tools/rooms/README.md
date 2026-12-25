# The computed light of a room

The lamps of a room have no shadows, because each of them would cost time in each picture. Blender computes the light of a room once, with soft shadows and the light that walls and floor throw back. The page reads it from two files. `src/rooms/baked.js` says what is in them. A room with `isBaked: true` uses them, and without them its lamps light it as before.

Needs Blender 5.2 and `cwebp`. The work folder is outside the project.

    node tools/rooms/export.mjs <work folder> cruffin
    nice -n 15 blender -b --factory-startup --threads 6 -P tools/rooms/bake.py -- <work folder> [samples] [side of the texture] [samples for corners]
    node tools/rooms/pack.mjs <work folder>

- Do this again after each change of the furniture, the walls or the lamps of the room. `test/rooms/baked.test.js` fails until then, because `marks.json` has a mark of the form that Blender saw.
- `export.mjs` writes the same mesh that the page draws. `charts.mjs` puts its flat and large parts on the texture. All smaller parts get their light at their corners.
- `bake.py` takes about three minutes with 6 threads. `32 1024 32` is enough for a first look.
- `WATTS`, `STRIP` and `STREET` in `bake.py` set how bright the lamps are. They are chosen by eye, so that the room is about as bright as with its lamps.
- People and moving doors are not in the light. They throw no shadow on the furniture.
