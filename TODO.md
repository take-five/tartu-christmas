# TODO

The order is by effect on a visitor, then by the number of visitors who notice it, then by effort. Finished work is in the git history. Limits that we accept for now are in `LIMITS.md`, and details that no source confirms are in `GUESSES.md`.

## 1. Urgent: can spoil a visit
1. Test on real devices. The result can change the order of this list
   - Touchpad in Firefox: the cause of the lost control is not known. The user has to test on their laptop and send `tartu.controls()` if it comes back
   - Flicker: browsers without the WebGL extension `EXT_clip_control` use the 24-bit depth, where layers with a gap of a few millimetres can still flicker from afar. Firefox and Safari were not checked
   - The sounds were not tried in Safari or on a phone
   - The touch controls were tried only in Chrome with simulated touches, not on a real tablet or phone, and not in Safari
   - The light level was measured only on a Mac with a slower processor setting. The user tried a real Android tablet before the work on loading: mostly 30 pictures per second, and 18 to 21 between parts of the city. A test after that work is missing
2. Cars block each other for up to 27 minutes in front of the museum at (701, -1747), because the lanes of the two directions overlap. Long queues also stay at Narva mnt and Puiestee, and at Kalda tee (1485, 726)
3. Horse carriage: the sound of the hooves is very unnatural, as the user reported on 25.12.2026. `src/sound/Carriage.js` calculates it from a click and two tones. Try real recordings of single steps on stone and on snow, with a licence that allows them here, and several variants
4. The music at the market sounds unnatural, because the page calculates it and it has no visible source. An idea: free recordings from small speakers on the stalls

## 2. High value: visible in the main places
1. Shop windows, malls and offices look generic up close, and this breaks the immersion as soon as the player comes near. The user reported it on 25.12.2026. One shader in `src/city/facade/glass.js` draws the rooms behind the glass of shops and offices, and the malls have their own simple rooms. The goods often do not match the shop. Start with the shops on the main walking streets, then the malls (Tasku, Kvartal, Lõunakeskus), then the offices
2. The ground floors of Raekoja plats must be close to reality, house by house, with the real shops and cafes, their signs, windows and terraces. The user asked for it on 25.12.2026. Record the date of each source, because the tenants change
3. The player can walk into cafes. The user asked for it on 25.12.2026. Start with one real cafe on Raekoja plats: a door that opens, a room with a counter, tables and guests, warm light and quieter sounds from the square. The room must cost no work while the player is far from it. Then add more cafes with the same parts
4. Horse carriage: the driver covers about 22 % of the right half of the view, because the driver sits in front of the passengers
5. Horse carriage: people step aside late, and once in 48 test rounds a person stood 0.1 m from a wheel
6. Walking groups can block each other at a narrow place on Küüni. After 45 seconds such a group leaves, but only while the player does not see it
7. Cars touch another vehicle 2 to 3 times in an hour of simulated traffic in the centre, for example on Vabaduse puiestee near (128, -110). A few cars pass a red light
8. Raekoja plats 2 still has its look from 2012. In April 2026 it stood behind scaffolding with banners of Radhaus. It needs a new photo when the work is finished

## 3. Medium: larger work
1. Realistic ordinary houses and the space between them, block by block, with the pipeline of photos, data files, one generator and comparison. This is the main direction, and it goes on beside groups 1 and 2. Raekoja plats, Rüütli, Küüni, Ülikooli, Kompanii, Gildi and a part of Raatuse are described
2. The player can walk around inside the biggest malls. The user asked for it on 25.12.2026, in this order: Kaubamaja, Kvartal, Tasku, later Eeden, and much later Lõunakeskus. Do it after the first cafe, and use the same doors, rooms and loading. Start with the ground floor and the main hall of Kaubamaja, with shop fronts along the way, people and Christmas decoration. Then add the other floors with escalators. The inside must cost no work while the player is outside, and the city must cost little while the player is inside. Eeden also needs its real look outside first
3. 11 places in the centre and 125 in the town stay blocked for the player, mostly ways that end in houses. `tools/ways/check.mjs` lists them. The passages of 12 houses were tested but not looked at
4. Pauses while the page loads
   - About 1 jump in 30 has one picture of 33 ms, at changing places (Kassitoome, bus station, Christmas tree, Leaning House). The cause is not known
   - Loading a new part of the city still adds up to 8 ms to one picture on a slow device, mostly from reading JSON and from light. The first mitten or caretaker stops one picture for about 32 ms on a very slow device
   - A jump to a new place takes about 0.1 s longer than before, and the cars appear some frames after it
5. Flicker: some surfaces share a plane
   - About 12 m² of shared planes are left in the centre, in small corners of ledges and signs, and more with gaps of about 2 mm between houses outside the centre
   - Small spots flicker at the feet of some walls. A scan of four tiles in the centre found 81 pairs of surfaces in one plane, each up to 0.03 m²
6. Sounds go through houses, because walls don't make them quieter
7. More landmarks outside the old town with their real look, each with a shortcut: Eesti Kirjandusmuuseum, KGB cells, A. Le Coq brewery, Tartu water tower (Õpetaja 9), Tamme stadium, Physicum and Chemicum, Eeden, Karlova manor and school, Aleksandri kirik. Every building in the "Go to" menu must look close to reality

## 4. Later
- Driving a car, because the buildings come first. Unfinished work is on the local branch `worktree-agent-ac0ab48c3872389b8`, and nobody has reviewed it
