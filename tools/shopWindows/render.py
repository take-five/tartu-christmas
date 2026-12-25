"""Renders the pictures of scenes.py and streetFood.py. Usage: blender -b --factory-startup -P render.py -- <models folder> <people folder> <folder for the pictures> [name ...]"""
import pathlib
import sys

sys.path.insert(0, str(pathlib.Path(__file__).parent))
from scenes import BACKS, DUMMIES, FRONTS, MIDDLES, SEATS, lamps, soft_lamps  # noqa: E402
from studio import Studio  # noqa: E402
import streetFood  # noqa: E402

models, people, out, *names = sys.argv[sys.argv.index("--") + 1:]

# Name of the group: the scenes, width and height in metres, height of the lower edge, pixels, tilt of the camera, clear background.
GROUPS = {
    "front": (FRONTS, 2.4, 1.2, -0.12, (1024, 512), 8, True),
    "dummies": (DUMMIES, 2.0, 2.0, -0.1, (1024, 1024), 3, True),
    "middle": (MIDDLES | streetFood.MIDDLES, 4.8, 2.4, -0.12, (1024, 512), 6, True),
    "seats": (SEATS, 4.8, 1.6, -0.05, (1152, 384), 6, True),
    "back": (BACKS | streetFood.BACKS, 5.6, 2.8, 0.0, (1024, 512), 0, False),
}
for group, (scenes, width, height, low, pixels, tilt, clear) in GROUPS.items():
    for k, (name, build) in enumerate(scenes.items()):
        if names and f"{group}-{name}" not in names:
            continue
        studio = Studio(models, people, seed=k * 7 + len(group))
        build(studio)
        if group == "back":
            for x in (-1.8, 0, 1.8):
                studio.light(x, -3.2, 2.3, 1.8, 62, "#fff4e6", (x, 0, 0.9))
        elif group == "dummies":
            soft_lamps(studio)
        else:
            lamps(studio, width * 0.38, {"front": 45, "middle": 110, "seats": 80}[group])
        studio.picture(pathlib.Path(out) / f"{group}-{name}.png", width, height, low, pixels, tilt, clear, floor=name not in ("garland", "stars"))
        print("DONE", group, name, flush=True)
