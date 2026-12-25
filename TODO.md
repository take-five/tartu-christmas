# TODO

The order is by effect on a visitor, then by the number of visitors who notice it, then by effort. Finished work is in the git history. Limits that we accept for now are in `LIMITS.md`, and details that no source confirms are in `GUESSES.md`.

## 1. Urgent: can spoil a visit
1. Test on real devices. The result can change the order of this list
   - Touchpad in Firefox: the cause of the lost control is not known. The user has to test on their laptop and send `tartu.controls()` if it comes back
   - Flicker: browsers without the WebGL extension `EXT_clip_control` use the 24-bit depth, where layers with a gap of a few millimetres can still flicker from afar. Firefox and Safari were not checked
   - The sounds were not tried in Safari or on a phone
   - The touch controls were tried only in Chrome with simulated touches, not on a real tablet or phone, and not in Safari
   - The light level was measured only on a Mac with a slower processor setting. The user tried a real Android tablet before the work on loading: mostly 30 pictures per second, and 18 to 21 between parts of the city. A test after that work is missing
2. Cars wait about a minute on average at Narva mnt and Puiestee, and up to 6 minutes, because cars that turn left share a lane with cars that go straight on. Near the museum at (727, -1882) one car waited 4 minutes. Around Kalda tee about 28 % fewer cars were counted after the last change, and the reason is not known
3. The user has to listen to the new hooves (in or beside the carriage on Raekoja plats, on stone and on snow) and to the new carols near the market cabins. Also walk from the square into Küüni, from (25, 8) to (25, 30), where the houses must make the market music quieter. Nobody has heard them in the page yet

## 2. High value: visible in the main places
1. Shop windows, malls and offices: the guests in cafes are flat, do not move, and are the same three people everywhere. Heads of shop dummies are too bright, and long clothes windows repeat the same dummies. Doors have no printed opening hours. Kaubamaja, Delta and the bus station were not checked from 1 to 3 m
2. Raekoja plats: find sources for the terraces in winter, for the signs of 12 and 14, and for which windows belong to whom in 1 and 11. `data/tenants/raekoja-plats.json` has the sources
3. The player can walk into cafes. The user asked for it on 25.12.2026. Start with Cruffin at Raekoja plats 6, because its room has good photos: a door that opens, a room with a counter, tables and guests, warm light and quieter sounds from the square. The room must cost no work while the player is far from it. Then add more cafes with the same parts
4. Vehicles touch about once in three hours of simulated traffic in the centre, for example at (473, 327)
5. Raekoja plats 2 still has its look from 2012. In April 2026 it stood behind scaffolding with banners of Radhaus. It needs a new photo when the work is finished

## 3. Medium: larger work
1. Realistic ordinary houses and the space between them, block by block, with the pipeline of photos, data files, one generator and comparison. This is the main direction, and it goes on beside groups 1 and 2. Raekoja plats, Rüütli, Küüni, Ülikooli, Kompanii, Gildi and a part of Raatuse are described
2. The player can walk around inside the biggest malls. The user asked for it on 25.12.2026, in this order: Kaubamaja, Kvartal, Tasku, later Eeden, and much later Lõunakeskus. Do it after the first cafe, and use the same doors, rooms and loading. Start with the ground floor and the main hall of Kaubamaja, with shop fronts along the way, people and Christmas decoration. Then add the other floors with escalators. The inside must cost no work while the player is outside, and the city must cost little while the player is inside.
3. 30 places in the town stay blocked for the player: 13 at houses, 5 at water (2 missing piers and a river path), 3 at AHHAA, 3 railings, 3 parked cars, 2 steps and 1 bus stop. `tools/ways/check.mjs` lists them. Nobody looked at 6 of the 8 new passages at Mõisavahe
4. Pauses while the page loads
   - The first key press builds all sounds in one step, which stops the page for about 97 ms on a device 4 times slower than the Mac
   - Loading a new part of the city adds up to 6 ms to one picture on a slow device, mostly from light. Smaller steps were not worth the extra code
   - The page uses 888 MB of graphics memory, and our limit is 900 MB. Rooms for cafes and malls need space first. The sheet `shop_rooms.avif` at 75 % of its size would free about 19 MB
   - Late pictures after a jump were repaired, but this was proven only with a slowed processor and not on a real tablet
5. Flicker: some surfaces share a plane
   - About 12 m² of shared planes are left in the centre, in small corners of ledges and signs, and more with gaps of about 2 mm between houses outside the centre
   - Small spots flicker at the feet of some walls. A scan of four tiles in the centre found 81 pairs of surfaces in one plane, each up to 0.03 m²
6. More landmarks outside the old town with their real look, each with a shortcut: KGB cells, A. Le Coq brewery, Tamme stadium, Physicum and Chemicum, Karlova manor and school, Aleksandri kirik. Every building in the "Go to" menu must look close to reality

## 4. Later
- Driving a car, because the buildings come first. Unfinished work is on the local branch `worktree-agent-ac0ab48c3872389b8`, and nobody has reviewed it
