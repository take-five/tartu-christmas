# The inside of the bus

`models.py` makes `public/bus/cabin.glb.gz` in Blender: the seats, poles, straps, walls, ceiling, the place of the driver and the light of the lamps in the ceiling. The page shows it in the bus of the player, or in the bus that the player stands beside. All other buses keep the simple cabin of `src/bus/model/cabin.js`, and so does every bus when the file is missing.

Needs Blender 5.2. The plan is a file outside the project.

    node tools/bus/plan.mjs > <plan.json>
    nice -n 15 blender -b --factory-startup -P tools/bus/models.py -- <plan.json> public/bus/cabin.glb.gz

- Do this again after a change of the seats, rails, doors or displays in `src/bus/model`. `plan.mjs` gives their places to Blender. `test/bus/model.test.js` fails when a seat of the file is not where people sit, or when something covers a display or stands in a door.
- The file has one seat and the places of all 27. The page joins all parts to one mesh, because one draw call costs less than one for each kind of part.
- The colours hold the light, so the shader adds only the pattern of the fabric and the lamps that smooth surfaces mirror. All seats have the light of one seat in the middle of the bus.
- The displays with the next stop and the handles on the doors are not in the file, because they change or move.
