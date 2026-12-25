# The computed light of a room and the models in it

The lamps of a room have no shadows, because each of them would cost time in each picture. Blender computes the light of a room once, with soft shadows and the light that walls and floor throw back. The page reads it from two files. `src/rooms/baked.js` says what is in them. A room with `isBaked: true` uses them, and without them its lamps light it as before.

Without models the furniture has simple forms made of boxes and tubes. `models.py` makes better ones with round edges: chairs, stools, tables, lamp shades and the goods on the counters. `cafe.js`, `bakery.js`, `roastery.js`, `confectionery.js`, `interior.js` and `lamps.js` put them in a room with `placed` of `src/rooms/models.js`.

Needs Blender 5.2 and `cwebp`. The work folder is outside the project.

    blender -b --factory-startup -P tools/rooms/models.py -- public/rooms/models.glb.gz
    node tools/rooms/export.mjs <work folder> cruffin
    nice -n 15 blender -b --factory-startup --threads 6 -P tools/rooms/bake.py -- <work folder> [samples] [side of the texture] [samples for corners]
    node tools/rooms/pack.mjs <work folder>

- Do this again after each change of the furniture, the walls or the lamps of the room. `test/rooms/baked.test.js` fails until then, because `marks.json` has a mark of the form that Blender saw.
- The first line is only needed after a change of `models.py` or `forms.py`. All rooms with `isBaked` use the same models. Put a new model at the end of `MODELS`, because the random numbers of all models after it change, and then the light of their rooms is out of date.
- A model keeps the place and the size of its simple form, because the obstacles and the seats of the guests are those of the simple forms. A test compares both.
- `export.mjs` writes the same mesh that the page draws. `charts.mjs` puts its flat and large parts on the texture. All smaller parts get their light at their corners.
- `bake.py` takes about three minutes with 6 threads. `32 1024 32` is enough for a first look.
- `WATTS`, `FILL`, `STRIP` and `STREET` in `bake.py` set how bright the lamps are. They are chosen by eye, so that the room is about as bright as with its lamps. `DISC_SOFT` keeps the wall behind a disc lamp from turning white.
- Places inside another thing are black in Blender. `bake.py` gives them the light of places beside them, because they would be dark specks where two bars meet.
- People and moving doors are not in the light. They throw no shadow on the furniture.
