# Limits

We know these limits and accept them for now. Repair one when you work on the same place. Work that has a turn is in `TODO.md`, and details without a source are in `GUESSES.md`.

## Drawing and devices
- Flicker: thin fence bars and branches far away change when the player walks. The edge of the shadow area and the switch between near and far tiles were not checked
- Paju 2 is visible only up to about 400 m, because the fog hides everything behind the third tile
- Heat was measured in Chrome without a window. The temperature and the use of power in Firefox on the laptop were not measured
- With the battery saver the blue garlands glow less, because the smallest lights are smaller than the drawn pixels
- Light level: districts beyond about 260 m are lost in the fog from the air. The draw calls are above the aim of half, because distant tiles and people need one call for each kind. A long bus ride on this level was not checked
- On the light level the pictures for saving have the low resolution of the screen, about 340 x 450 pixels at the lowest step
- Trees on the light level change a little at 60 m from the player
- Some houses still have holes smaller than 1.2 m²
- Kerbs are a soft line on the ground
- Snow beside the bridge walls has sharp edges
- The heat check gives wrong values when other programs use the graphics chip, because it reads the power of the whole computer. Compare two builds in turns before you name a cause

## Sounds
- Kassitoome: the children have no voices, because no free recording was looked for. The sound of the sleds is calculated
- The voices of the murmur read sentences aloud, because free recordings of Estonian talk were not found
- The bus engine is a recording of a small diesel lorry at a lower pitch, and the doors are calculated
- Horse carriage: no free recording of a single horse in snow was found. A step in snow is a hoof on a soft path together with the step of a person in snow. The wheels and the small bells are calculated
- Market: the speakers play two songs in English, sung by the choir that also sings at the town hall. For other free recordings of carols the person who made the arrangement is not named, or they are played by a computer
- Houses make sounds quieter by their ground plan and height. Market stalls, fences and vehicles do not. The doors of a bus behind a house are quieter but not duller
- The ice of the rink sounds like wood. Other people and skaters have no steps

## Rooms
- Cruffin and Karlova Kohv: 19 of the 24 adults have a body without a coat and a hat. A visitor who sits down takes them off, or puts them on again, only while the player looks away, because nobody shows that motion. While the player looks, the visitor keeps sitting. Until then a visitor keeps the hat and the coat, as do guests who take their cup outside. The hands of those who sit do not hold their cups. The aprons are thin cloth without folds
- Only one passer-by at a time goes into Cruffin or Karlova Kohv, and the dog does not. In the doorway the player can walk through this person. The other guests are at their places when the player comes, and stay there
- The light of Cruffin and of Karlova Kohv is computed once. People and open doors throw no shadow in it
- Karlova Kohv: the glass case on the counter has only the edges of its glass, and the mirrors of the coffee machine show painted bands. The white walls are yellower and darker than in the photos
- Only one of the two cafes on Raekoja plats is in memory. On the way between them the page loads the next one, and one picture then takes about 30 ms
- Kaubamaja, Kvartal, Tasku and Eeden: nobody but the player goes in or out. The guests are there when the player comes. Some of them walk in circles, and the others stay at their places
- From a room the whole city in front of the camera is drawn while a window or a door is in the picture

## Traffic and buses
- At 14 of the 409 bus stops nobody waits or gets on and off, because there is no free way to the doors. The same is true for a bus that stops far behind another one
- The far model of a bus shows no passengers. They appear with the near model at 55 m
- Passengers do not hold the rails, and the hands of those who sit do not move
- A bus that is early waits at its stop for the time of the timetable, up to 7 minutes at Kesklinn II. The bus of the player does not wait and runs ahead of the timetable, and a bus in front of it leaves early too
- Night lines 21, 22 and 31R are missing, because parts of them are outside the map
- Buses touch two trees and two pieces of railing on Sõpruse bridge. The steepest road is 18 % on line 7
- Some stop signs stand up to 9 m from the front door of the bus
- With people on the streets, one bus waited 152 seconds at Riia and Turu. The reason is not known
- At Narva mnt and Puiestee cars wait about a minute on average, because cars that turn left share a lane with the ones that go straight on
- In the centre vehicles still touch at times: two lorries side by side in a turn, and a bus that turns beside a waiting car, for example at (473, 327)
- Where the map has a cycleway or a pavement inside a street, as at Raekoja plats near (149, -47), people walk on the street without looking, and slow cars touch them. This is about 1 % of the places where a path meets a lane
- Cars don't change lanes between crossings. Nobody parks or drives away
- Some narrow streets have no traffic, because a car would touch a house there
- From the back row, a tall person in the aisle hides the display while they walk past. No passenger stands during the ride
- Turu street has four lanes in places, and the traffic and the road markings have at most three in one direction
- At 29 lights cars stop on or next to the crossing or another street, and these places have no stop line
- Some arrows allow a turn that the map does not have, because the cars of the page drive that way
- The triangles of a give-way line are missing

## People and scenes
- Horse carriage: it has one horse and iron wheels in every weather, and no sleigh for deep snow. Tartu had both in other years
- Santa: the beard stands out over the edge of the collar when somebody looks from the side
- Kassitoome: a child who meets the player on the way up stops until the player moves, and does not walk around
- People turn round where a path of the map ends, and nobody goes into a house
- At a red light other people push a person over the line of the kerb at times, by up to 0.6 m
- The eight children have only four faces, and their bodies have the proportions of older children
- The picture sheet with the clothes is full. A 33rd person needs a higher sheet and a new build of all 32 people, see `tools/people/README.md`
- Snowman family: it adds about 100,000 triangles and 7 draw calls near it. The candles at Jaani kirik light only the people who carry them, not the snow or the walls
- Choir: it has one song, in English, because no free Estonian recording was found. It adds 13 draw calls near it. An open mouth is a dark shape, because the faces have no jaw
- Violinist: a falling coin has no sound
- Snowball fight: the place before the anatomical theatre is darker than the other two
- The orange lamp of the tractor lights the ground, but not the walls, the trees and the people beside it
- The caretaker stays at one place, and the cleared strip does not grow. The shovel has no sound
- Two of the folk dress men have hair in the form of their knitted hat, because their models have no head below it. It looks like combed short hair from 2 m on, but it has no loose strands
- The people of the walking groups don't turn their heads or move their hands while they talk, because there is no recording of that
- No shopper drops a parcel, because there is no recording of a person who bends down

## Map data and sources
- The low part between the houses of Riia 18 is 7 m high in our data and 4 m in the surface model. Houses that only the map has get a default height
- Ropka tee 29 is 1.8 m high in our data, but an aerial photo shows a hall there. No second source gives its height
- The licence of the Estonian Building Registry was not found at the source, and the ministry names no licence for the open bus data. `THIRD_PARTY.md` says this for both, and offers to remove the registry data on request
- Evidence sheets: walls in narrow yards and behind trees have no useful picture, and the ground floor is often in shadow. Signs, ornaments and window frames cannot be read from the aerial photos
- Sauna, Taara puiestee, Väike-Turu, Hermanni and Hezeli have no street sign, because no suitable house stands beside them
- Landmarks other than Kaluri 2 and Riia 4, and houses outside the centre, have no street signs
- No fences or playgrounds outside the centre
- Sõpruse bridge has some doubled railings
- Pedestrian tunnels below embankments cannot be walked

## Houses and places
- Vanemuise kontserdimaja: the thujas, the ramp at the back and the stone pier at the driveway are missing. The paving in front has a hard straight edge to the snow
- Heino Eller music school: the paving of the courtyard has one colour, but the real one has two. The bicycles are missing
- Tasku has no text "moe- ja vabaajakeskus" below its roof sign
- Leaning House: the posters in the two cases are our own, and the text on the small plates is missing
- Leaning House: the windows of the ground floor are empty fields, and photos show framed posters there
- Karlova, Supilinn and Annelinn: only the houses at the menu view follow photos, and some of their side walls are guesses. The yellow fence and the wooden poles with wires in Supilinn are missing
- Turu street has no street sign in the centre, because its only sign was on the plain house at the place of Swedbank
- Circle K: the asphalt shows few reflections, and the posters and the banner show plain shapes. The map had a lane through the pumps, and its new place between them is a guess
- The signs of the Kaubamaja car park at Riia street differ from the real ones. A photo on hansab.ee shows a board of about 6 m, a frame with red and white stripes, and signs for 1.9 m and 10 km/h
- The steps and the stone slope at the Uueturu door of Kaubamaja are missing, and snow shows through the pavement there
- Kaubamaja, inside: the player can enter from Küüni street alone. The doors to Uueturu are closed, because the steps there are missing. The lowest floor with the food shops, its doors to Riia and Vabaduse, and the passages of the second and third floor beyond the openings are missing. The shops are closed to the player, the lift does not move, and other people do not use the escalators
- Kvartal, inside: the moving walkway to the car park, the escalator to the spa and the shop front of Sokisahtel are missing. Units that the map of the house does not name are plain walls or windows. The black stairs at Aleksandri street and the shops are closed to the player, the lifts do not move, and other people do not use the escalators
- Tasku, inside: the bridge to the hotel, the pub above the bus station, the stairs and the car park are missing. The part below the Plasku tower has the light ceiling of the other halls, but photos show a dark ceiling with white curved bands. Floor 3 is closed, because the map of the house does not show it. The cinema, the gym, the shops and the lifts are closed to the player, but House is open as the way to Soola street. The clinic on floor 4 is behind a plain wall. From the street the floors behind the high glass front are pictures, and floor 4 is the real hall only while the player is near a door. The screen on the corner covers a part of the windows of floor 4, and the glass behind it is dark inside
- Eeden, inside: the shops, the cinema, the gym, the toilets and the lifts are closed to the player, and so is the passage from floor 2 to the car park house. The doors of Kraba, Pet City and the other shops to the street are closed too. More than 32 m from the doors the windows show a picture of a hall and not the real one, also at the window beside the cinema. The glass between the real doors and windows of the main entrance is dark inside, and the other glass fronts are pictures
- Some small or unclear names on Kvartal are missing. The rooms behind its white windows are flat pictures
- The outside stairs beside Plasku cannot be climbed
- Snow lies high against the wall inside the shed of Püssirohukelder, because the ground model has a bank there
- The playground on Toome hill shows its state of 2024. The aerial photo shows a new one
- A lantern next to that playground is not in the aerial photo of 2024
- Maarja kirik shows its state of May 2026, with the old roof and plaster of the hall. Change it when the new roof is built
- The signpost at the river end of Raekoja plats has no names, and its place is right within about 3 m
- The letters in the granite line of Küüni, the steel poster walls at its south end and the traffic signs of the three streets are missing
- The benches of Küüni come from photos of 2018. More benches can stand there today
- A hedge is a plain box with snow on it
- Yards and passages of the three streets have no description yet, because no street photo shows them
- The pattern on the glass of Eesti Rahva Muuseum is computed and is not the real cornflower pattern. The clear panes and the hall behind them are simple, and their places are guesses
- The manor ruin at Raadi has windows at even distances. The real ones differ, and old photos cover some of them
- The white pavilion, the distillery ruin and the lawn paths in Raadi park are missing
- The stairs on the Raadi tower cannot be climbed
- Rüütli 8: the real corner is cut off and has the door. Here the door is beside a sharp corner. The diamond panes in the top lights are missing, and the text on the hanging sign is small
- Ülikooli 15: the garlands are simple
- Kompanii and Gildi streets: the concrete posts of the fence at Gildi 2, the cars parked along both streets, the road signs and the letters "OTTO KABER" are missing. Four buildings in the yards and a shed have no description
- Genialistide Klubi: the frame for posters at the gate is missing, and its fronts need a photo from the street. Zeppelin: the steel frame and the stairs at the entrance are missing. Hotel Barclay: the letters of the real sign stand upright one below the other
- Raekoja plats 2 has no sign, because no source shows what is in the house now
- Vallikraavi 4: the plinth has even blocks and not field stones. The height and the slope of the roof are guesses
- Vallikraavi 6: the big painting of 2012 on the east wall is missing. Vallikraavi 5: the open balconies inside the wall are drawn as windows with a railing, and the boards have one direction. Vallikraavi 9: the brick gate beside it is one plain colour without bricks
- Vallikraavi street: the strips of round cobbles beside the road, the road signs and the grey pillars at the gate of Vallikraavi 10 are missing
- Vallikraavi 12: the glazed balconies are missing. Vallikraavi 13: the paintings on the walls are missing. Vallikraavi 14: the ramp, the railing and the white barrier in front are missing, and the stone foot has even blocks. Vallikraavi 16: the gable above the front has one wide window and not two. Vallikraavi 17: the middle storey has one window and not three
- Vanemuise 19: the entrance is a solid block with steps to three sides, and in reality an open stair with a glass roof stands there. The low garden wall in front, the arched gate and the pattern of the stones at the corners are missing
- W. Struve 1: the boards of the library have small rust spots from the picture of the surface, and the real concrete has none. The plants and the flag poles are missing. W. Struve 2: the many small panes in the top of the windows are missing. W. Struve 4: the entrance at the corner is not cut into the house, the heads of the windows are plain triangles, and the light green fence is black
- Küütri 7 and Poe 6: each house has one roof with one height. In reality Küütri 7 has two roofs, and its north wall is higher than its other walls. Poe 6 has three flat roofs of different heights
- Kitsas 3: the balconies, the row of small dormers above the wall towards Kitsas 5 and the recess in the roof are missing. The steps of the measured roof show as pieces of wall. Kitsas 5: the balconies are large windows, and the glass wall of the stairs is a plain wall with windows. The open bays of the shed of Kitsas 13 are dark doors
- Lutsu 2: the door has a plain gable and not scrolls. The two photos disagree about the height of the roof by about 0.7 m. The side towards the gate has random windows, and the notice case is missing
- Lutsu 14: the measured roof has small steps above the steep part towards the yard, and they show as pieces of wall. The gable has no half-round window, and the gate in the yard wall has no arch
- Lutsu 12: the lower edge of the real roof rises slowly along the street. The roof of the page rises in the first 6 m. The shutters have no slats. Lutsu 3: the round vent on the roof is missing. Lutsu 5: the roof windows and the banner of the guild are missing. The gate between Lutsu 3 and 5 is open, because the map has a way there
- Jaani 7: the gables have no windows, because the page has no measured roof there. The windows of the side towards the church and the board gate are missing. Jaani 8: the iron dragon of the pipe is missing, and the windows of the lowest floor have straight pilasters without grooves. Jaani 14: the dormers have wide windows, and in reality they are small windows in a wall of boards. Jaani 16: the gate at the corner is missing, and the shutters have one colour. Munga 8: the gate in the fence is missing, and the fence has upright boards
- Lai 11: the page has one low roof over the whole house. In reality the dark parts have a steep roof, and only the white tower goes up to the full height. Grey zones of the wall stand for the lower roof. The parcel machine is missing. Lai 15: the porch in the middle is two windows under a small roof, and the grey posts of the fence are missing
- Lai 37: the porch is a roof on posts, and in reality it has brick walls. The columns stand in front of a flat wall and not of a deep one. The stone foot, the flags and the posters are missing. Lai 39: the top storey is not set back at the side of the garage, and the French windows have small balconies in place of flat railings
- Magasini 1a: the kiosk has a plain roof without the round front edge and the old sign. Magasini 3a has random windows, because no photo shows it behind the high wall. That wall is one plain colour and has no small roof of boards
- Magasini 1: the stone foot of the walls is one plain kind of stone, and the damaged plaster is missing. Magasini 3: the round-topped fields in the gables are missing. Magasini 12: the corner stones are plain, the grooves lie in all floors below the top one, and the part between its two blocks at Lai has the full height. In reality that part is lower, and the garden wall hides it. The gate in this wall has no slanted boards, and the painting on the wall is missing. Magasini 12a: the paintings on the brick gable, and the painting on the wall beside it, are missing
- Vabaduse pst 2: the round tower above the corner is a square one, and its four stone spires are missing. The bay above the gate is a flat window
- Poe 8: the four terraces cut into the roof are shown as dormers. Küütri 14: the row of attic windows is four single dormers
- Munga 3: the box around the two large windows is flat, and in reality it stands out about 0.5 m. The small roof above the board gate and the sign are missing. Munga 7: the cellar window and the metal chimneys are missing. Munga 16: the panels below the windows have straight corners, and the middle cornice has no small blocks. Munga 18: the brick wall and the gate at its north side are missing
- Jaani 20: the two round fields on the walls, the small window at the top of the gable, the roof windows, and the railing and the cellar door at Lai street are missing
- Lai 23: the roof windows and the round sign are missing. Lai 24: the shutters have one colour, and two boards have no words. Lai 19: the fence has iron bars and not boards between concrete posts
- Lai 27: the iron fence has a plain form, and the balcony has straight bars. Lai 28: the relief fields between the floors are plain, and the posters behind the cellar windows, the cellar stairs and their railing are missing. Lai 29: the entrance is not set back under the upper floors. Lai 30: the frames of the windows have no ornaments, and the banner on the balcony has no words
- Lai 34: the steep roof is one plain slope, and the ornaments under its windows are missing. Lai 33: the second blind window is missing, and the capitals of its columns are plain
- Lutsu 16: the field of the stairs has no edge, and the solid wall below the house comes from the map
- Lai street: the wall of the botanical garden has no brick arches and no field stones. The board wall at the corner of Jaani has no white posts and no stone base. The bus shelter and the road signs are missing
- Rüütli 7: the roof has no flat part with solar panels and no roof windows. The joints between the panels and the flags are missing. The two inner yard walls have random windows
- Rüütli 9: the places of the two pipes are read from a slanted photo. The survey roof has a hole above the middle of the wall to the other side
- Rüütli 11: the steps to the doors and the lamps on the wall are missing
- Rüütli 13: the slope with the windows of the mansard floor is missing, because the survey has a flat roof edge there. The dormers stand for it
- Rüütli 15: the tower has no iron railing, and the steep red slope is missing for the same reason
- Rüütli 18: no sign, because GAMBRINUS is known only from 2022 and the business register does not have it. The gate beside the yard wall is missing
- Küüni 7: the tower on the right is a copy of the left one, and the glass front between them is hidden behind sunshades in all photos
- Town hall: the ground at the steps is 16 % brighter than before, the crest on the flag of Tartu is missing, and so is the red panel without a window on the back wall
- Raekoja plats 2: it shows its state of 2012. In April 2026 the house stood behind scaffolding and had a new tile roof with copper dormers. The ground floor to the south-west is a guess
- Raekoja plats 4: the wide entrance is plain glass, without the arched wooden doors in the middle
- Raekoja plats 6: the round corner is narrower than the real one, and its balcony is smaller. The north end of the wall to Küüni street is a guess
- Raekoja plats 9: the scrolls on top of the pilasters are plain blocks
- Raekoja plats 14: the hairdresser has no sign, because no source shows one
- Raekoja plats: only the terraces of the houses 10 and 12 have tables, because the other sides are not in the photos of December 2026
- Shop windows: the goods and the guests are flat pictures at three depths, and guests do not move. Nine tables with eight different people serve all cafés and restaurants, in another order in each room, and fast food has three more tables. The guest behind a table is farther away than the table, but each person is still a flat picture. A pizza place shows the same boards with burgers as the other fast food. The clothes in shop windows change only their colours, and all halls have the same two people on a bench
- Raekoja plats 16: the wreath and the garland in the gable are missing. The wall to Kompanii street is a guess after the first 16 m
- The walls to the yards on Raekoja plats have random windows
- Lõunakeskus: no stairs to the west deck and no cars on either deck. The rear and east walls were not compared with photos. The long zebra crossings before its car park are missing, because the map does not have them
- Raatuse street: the row of parked cars on the even side is missing, because the mapped footway runs where they stand. The gate between 47 and 49 is a closed panel without a door. The steel railing and the plants on the roof of 61 and a blue shop sign at 68 are missing
- Houses outside the centre that have a description have no window frames on the walls without one, mostly to yards. Nobody looked at the 13 houses outside Raatuse street
- The new steps to the river beside Kaarsild on the east bank, which opened in 2023, were not compared with our model
- Tartu Linnamuuseum: the round corner with half columns is square, the ornate piece above the door is a plain stepped wall, and the flags and the two name plates at the door are missing. The heights of the yard wall and the gate are guesses
- Statues: the faces are only roughly like the real ones, and folds in the clothes are simple. The weakest are the weapons at the foot of Barclay de Tolly, the coats of Kreutzwald and Pirogov, and the portrait of Skytte
- The statues of Karl Menning, Friedebert Tuglas and Juri Lotman, and the bronze pig, are still simple shapes
- Lossi 3: the measured roof has gaps between its parts, which are visible from above only. The low annex at its east end is only a roof on the wall
- The four low steps in the park beside Lossi 3 rise only 0.26 m, and the ground covers half of them. They look like a grey patch on the snow
