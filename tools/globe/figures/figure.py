# Usage: Blender -b --factory-startup -P tools/globe/figures/figure.py -- <joints.json> <id> look <picture.png> [view or worn piece, for example hat2 ...]
#        Blender -b --factory-startup -P tools/globe/figures/figure.py -- <joints.json> <id> build <folder>
# The first one draws the fine model. The second one bakes it and writes <id>.bin and <id>.png for build.sh.
import importlib
import json
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
sys.dont_write_bytecode = True
from kit import WORN, Figure  # noqa: E402

MAKERS = {**{name: name for name in ('hedgehog', 'townswoman', 'otter', 'helper', 'bear', 'owl', 'fox', 'student', 'townsman', 'snowman', 'tractor', 'angel', 'devil', 'fish', 'squirrel', 'monk', 'gifts', 'booth', 'leaning', 'pony', 'coach', 'ginger', 'mouse', 'porch', 'bell', 'sledges', 'square')}, 'him': 'students.him', 'her': 'students.her'}
# The height of the middle and of the face, and for a wide thing the distance of the camera. A view is the turn of the camera, its height above the place it looks at, its distance, that place, the lens and the size of the picture.
FRAMES = {'hedgehog': (0.85, 1.14), 'townswoman': (0.8, 1.21), 'otter': (0.78, 1.22), 'helper': (0.68, 0.82), 'bear': (0.85, 1.16), 'owl': (0.85, 1.14), 'fox': (0.85, 1.22), 'student': (0.8, 1.22), 'townsman': (0.85, 1.22), 'him': (1.0, 1.4), 'her': (0.8, 1.1), 'snowman': (1.0, 1.6), 'tractor': (0.75, 0.95, 5.6), 'angel': (0.75, 1.07, 4.3), 'devil': (0.75, 1.08, 4.3), 'fish': (1.12, 1.17, 4.4), 'squirrel': (0.52, 0.68, 3.1), 'monk': (0.78, 1.25, 4.4), 'gifts': (0.9, 0.5, 7.2), 'booth': (0.9, 0.9, 6.5), 'leaning': (1.0, 1.0, 4.0), 'pony': (1.05, 1.75, 7.6), 'coach': (0.95, 1.3, 7.6), 'ginger': (0.39, 0.58, 2.5), 'mouse': (0.5, 0.7, 3.2), 'porch': (0.72, 1.12, 4.0), 'bell': (0.2, 0.9, 6.8), 'sledges': (0.25, 0.3, 5.0), 'square': (0.6, 0.6, 5.6)}


def views(name, wanted):
    middle, head, *far = FRAMES[name]
    away = far[0] if far else middle * 4.2
    sides = {'front': 0.0, 'quarter': 0.62, 'side': 1.57, 'back': 3.5, 'other': -0.7}
    out = {k: (turn, 0.25, away, middle, 46) for k, turn in sides.items()}
    out['above'] = (1.2, 2.4, away, middle, 46)
    # The single models of a file stand beside each other.
    out['left'], out['right'] = ((0.3, 0.7, 2.6, (x, 0.35, 0), 46) for x in (1.38, -1.38))
    out['ginger'], out['mittens'], out['candles'], out['toys'] = ((0.25, 0.25, 1.0, (x, 0.12, z), 46) for x in (-1.6, 1.6) for z in (0.5, -0.5))
    out['face'] = (0.12, 0.06, 1.35, head, 46)
    out['cheek'] = (0.75, 0.1, 1.35, head, 46)
    out['near'] = (0.3, 0.0, 0.8, head, 46)
    return [out[k] for k in wanted]


joints, name, mode, target, *rest = sys.argv[sys.argv.index('--') + 1:]
start = time.time()
fig = Figure(name, json.loads(Path(joints).read_text())[name])
module, _, function = MAKERS[name].partition('.')
getattr(importlib.import_module(module), function or 'make')(fig)
fig.build_fine()
print(f'modelled in {time.time() - start:.0f} s')
if mode == 'look':
    wear = [w for w in rest if w in WORN or w == 'Oh']
    wanted = [w for w in rest if w not in WORN and w != 'Oh'] or ['front', 'quarter', 'side', 'back']
    fig.pictures(target, views(name, wanted), wear=wear, size=(760, 760) if set(wanted) & {'face', 'cheek', 'near'} else (760, 760) if name in ('fish', 'gifts', 'booth', 'leaning', 'pony', 'coach', 'bell', 'sledges', 'square') else (520, 760))
else:
    from export import write
    fig.bake()
    write(fig, Path(target))
print(f'done in {time.time() - start:.0f} s')
