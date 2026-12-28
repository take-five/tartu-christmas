# Recordings for build.py

Put the files into one folder and pass it to `build.py`. WAV copies are made with `afconvert -f WAVE -d LEF32`.

| Path in the folder | Source | Licence |
| --- | --- | --- |
| `fleurs/` | FLEURS, Estonian, `data/et_ee`: dev.tsv, train.tsv, the clips of audio/dev.tar.gz in `dev/` and the first 230 MB of audio/train.tar.gz in `train/`. https://huggingface.co/datasets/google/fleurs | CC BY 4.0 |
| `snow/` | Walking in Snow by Corsica_S, https://opengameart.org/content/42-snow-and-gravel-footsteps | CC0 |
| `1318.wav`, `1845.wav`, `1145.wav`, `1444.wav`, `3446.wav` | Steps on concrete, steps on a pontoon, truck engine, water at a pontoon, one strike of a church bell. Joseph Sardin, https://bigsoundbank.com | CC0 |

Mozilla Common Voice needs an account, so it is not used.
The noise and the doors are made in build.py.

# Recordings for hooves.py

| File in the folder | Source | Licence |
| --- | --- | --- |
| `fs182504.mp3` | Horse Clip Clopping Downhill (stereo) by swiftoid, https://freesound.org/s/182504/. This is the preview in high quality, because the original needs an account | CC0 |
| `1854.flac` | Horse Walking on a Path by Joseph Sardin, https://bigsoundbank.com/horse-walking-on-a-path-s1854.html | CC0 |

No free recording of a single horse in snow was found. The page plays the low thud from the path together with the steps of a person in snow.

# Recordings for pieces.py

`node tools/sound/decode.mjs <recording> <folder>/<name>.s16` decodes a recording, and `pieces.py <folder> <repository>` makes the files of the page.

| File in the folder | Source | Licence |
| --- | --- | --- |
| `rose-brass.s16` | "Es ist ein Ros entsprungen" (Üks roosike on tõusnud), Michael Praetorius 1609, arranged for two trumpets and two trombones by Michel Rondeau. Played by Michel Rondeau and Marthe Jobidon (trumpets), Eric Vaillancourt and Steve Guerin (trombones). https://commons.wikimedia.org/wiki/File:Es_ist_ein_Ros_entsprungen_brass_ensemble.ogg, from Musopen. The players are named in https://imslp.org/wiki/Es_ist_ein_Ros_entsprungen_(Praetorius,_Michael), recording 271191 | CC BY-SA 3.0. IMSLP gives CC BY 3.0. We use the stricter one, so the changed recording has it too |
| `garner7.s16` | J. S. Bach, Partita No. 1, BWV 1002, "Tempo di Borea", played by John Garner. `bach-violin/audio/john-garner/` in https://github.com/salu133445/bach-violin-dataset, which has it from https://musopen.org/music/13574-violin-partita-no-1-bwv-1002/ | CC BY 3.0 |

# Recordings for carols.py

| File in the folder | Source | Licence |
| --- | --- | --- |
| `Cicha_noc_-_instrumental.wav` | "Cicha noc" (Silent Night), Franz Xaver Gruber, arranged by Marcin Kuczewski. Violin: Magdalena Laskowska. Percussion: Alicja Mazurek. Recorded by Bartłomiej Kozielski, Studio Accantus, 2014, for Stowarzyszenie Wikimedia Polska. https://commons.wikimedia.org/wiki/File:Cicha_noc_-_instrumental.wav | CC BY 3.0 |
| `20101212214500.SilentNight.mp3` | "Silent Night", Franz Xaver Gruber, played on guitars and arranged by wsams, "Christmas 2010". https://archive.org/details/Christmas2010_264 | CC BY-SA 3.0 |

Only the first two verses of each are used, because both recordings become loud after them.
The changed guitar recording keeps the licence CC BY-SA 3.0.
