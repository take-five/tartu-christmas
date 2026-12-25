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
3. The user has to listen to the new hooves (in or beside the carriage on Raekoja plats, on stone and on snow) and to the new carols near the glass houses of the market. Also walk from the square into Küüni, from (25, 8) to (25, 30), where the houses must make the market music quieter. In Cruffin and Karlova Kohv the talk of the guests must sound natural, and the square must be quiet. Nobody has heard them in the page yet

## 2. High value: visible in the main places
1. Shop windows, malls and offices: the guests in cafes sit at two depths, but each one is flat and does not move. Fast food places on the streets still show a bar with wine bottles, because `src/data/shops.json` stores them as restaurants (`tools/shopWindows/shops.mjs`). Cosmetics shops have the shelves of a pharmacy, and Pizzakiosk shows burgers. All halls behind glass show the same two people on a bench. Doors have no printed opening hours
2. Raekoja plats: find sources for the terraces in winter, for the signs of 12 and 14, and for which windows belong to whom in 1 and 11. `data/tenants/raekoja-plats.json` has the sources
3. More cafes that the player can enter, with the parts in `src/rooms`. The first one is Cruffin at Raekoja plats 6. The second one is Karlova Kohv, Raekoja plats 1
4. Vehicles touch about once in three hours of simulated traffic in the centre, for example at (473, 327)
5. Raekoja plats 2 still has its look from 2012. In April 2026 it stood behind scaffolding with banners of Radhaus. It needs a new photo when the work is finished

## 3. Medium: larger work
1. Realistic ordinary houses and the space between them, block by block, with the pipeline of photos, data files, one generator and comparison. This is the main direction, and it goes on beside groups 1 and 2. Raekoja plats, Rüütli, Küüni, Ülikooli, Kompanii, Gildi, Küütri, Pepleri 34, Vallikraavi 3 to 10, Jaani 7 to 20, Munga, Lai, Magasini, Vallikraavi 11 to 17, Vabaduse pst 2 and 4, Küütri 7 and 14, Poe 6 and 8, Kitsas, Vanemuise 8 to 33, W. Struve 1, 2 and 4 and parts of Raatuse and Lutsu are described. Kitsas, Küütri 7 and Poe 6 have only aerial photos, and photos from the street would replace guesses there. Magasini 3a and Jaani 6 need a photo first. The same is done for Vallikraavi 4 (yard) and 14a, Tiigi 1, 3 and 5, Akadeemia 4, Pepleri 3, 8 and 10, Lossi 9, 24, 32 and 34, Jakobi 4 and 5, Munga 1a and Vabaduse pst 14. Next areas, with the number of houses that are not described and how many of them have a street photo since 2018: Kroonuaia and Jakobi (41, 33), Narva mnt, Raatuse, Pikk and Fortuuna (79, 65), Võru and Tähe in Karlova (48, 43), Riia, Kastani, Vanemuise, Tiigi and Pepleri within 1 km (91, 35), Roosi and Puiestee (95, 60), Herne in Supilinn (38, 13).
2. More malls that the player can walk around in, with the parts in `src/rooms/mall`. The user asked for this order on 25.12.2026: much later Lõunakeskus. Kaubamaja, Kvartal and Tasku are built with three floors each, and Eeden with two. In Kaubamaja the entrance from Uueturu street, the food floor and the outer passages upstairs are missing. In Kvartal the walkway to the car park, the escalator to the spa and the front of Sokisahtel are missing. In Tasku the bridge to the hotel, the pub, the stairs and the car park are missing. In Eeden the passage to the car park, the cinema and the gym are missing, some front windows are still pictures, and the kiosk of the watchmaker shows coffee cups
3. 30 places in the town stay blocked for the player: 13 at houses, 5 at water (2 missing piers and a river path), 3 at AHHAA, 3 railings, 3 parked cars, 2 steps and 1 bus stop. `tools/ways/check.mjs` lists them. Nobody looked at 6 of the 8 new passages at Mõisavahe
4. Pauses while the page loads
   - The first key press builds all sounds in one step, which stops the page for about 97 ms on a device 4 times slower than the Mac
   - Loading a new part of the city adds up to 6 ms to one picture on a slow device, mostly from light. Smaller steps were not worth the extra code
   - At about 0.4 % of places on the full level, `tiles.load` does not end, because `AHEAD` (700 m) in `ChunkLoader.js` misses a corner chunk. No place in the menu is affected. 740 m was enough in a calculation
   - The page uses up to about 759 MB of graphics memory (in Cruffin: 748 MB measured, and 11 MB more for new shop windows), and our limit is 900 MB. A tighter sheet of shop windows could save about 25 MB more. Each new mall and cafe uses a part of the rest
   - Late pictures after a jump were repaired, but this was proven only with a slowed processor and not on a real tablet
5. Flicker: some surfaces share a plane
   - About 12 m² of shared planes are left in the centre, in small corners of ledges and signs, and more with gaps of about 2 mm between houses outside the centre
   - Small spots flicker at the feet of some walls. A scan of four tiles in the centre found 81 pairs of surfaces in one plane, each up to 0.03 m²

## 4. Later
- Driving a car, because the buildings come first. Unfinished work is on the local branch `worktree-agent-ac0ab48c3872389b8`, and nobody has reviewed it
