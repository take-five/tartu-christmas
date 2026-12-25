"""Joins the rendered pictures to public/tex/shop_fronts.avif and shop_rooms.avif in the order of src/city/facade/shopCells.json.
Usage: python3 pack.py <folder with pictures> [folder ...]   (needs numpy and Pillow with AVIF)"""
import json
import pathlib
import sys

import numpy as np
from PIL import Image, ImageFilter

ROOT = pathlib.Path(__file__).resolve().parents[2]
FOLDERS = [pathlib.Path(folder) for folder in sys.argv[1:]]
ORDER = json.loads((ROOT / "src/city/facade/shopCells.json").read_text())
COLUMNS = 4


def spread(picture):
    """Gives the colour of the nearest things to the transparent pixels, because smaller copies of the picture mix neighbours."""
    alpha = picture.getchannel("A")
    out = picture.copy()
    for radius in (64, 24, 8, 3, 1):
        soft = np.asarray(picture.convert("RGBa").filter(ImageFilter.GaussianBlur(radius)), dtype=float)
        a = soft[..., 3:]
        colour = np.where(a > 2, soft[..., :3] * 255 / np.maximum(a, 1), np.asarray(out, dtype=float)[..., :3])
        out = Image.fromarray(np.clip(colour, 0, 255).astype("uint8"))
    out = Image.composite(picture.convert("RGB"), out, alpha.point(lambda v: 255 if v > 200 else 0))
    out.putalpha(alpha)
    return out


def cell(name):
    """The picture from the first folder that has it."""
    return next(file for folder in FOLDERS if (file := folder / f"{name}.png").exists())


def seats(tail):
    """Four rows of tables and benches in one picture that is three cells high, the first row at the top."""
    rows = [Image.open(cell(f"seats-{name}{tail}")).convert("RGBA") for name in "abcd"]
    out = Image.new("RGBA", (rows[0].width, rows[0].width * 3 // 2))
    for k, row in enumerate(rows):
        out.paste(row, (0, k * row.height))
    return out


def sheet(names, find, size, rows, file, quality):
    w, h = size
    image = Image.new("RGBA", (COLUMNS * w, rows * h))
    for k, name in enumerate(names):
        if name in names[:k]:
            continue
        picture = seats(name[5:]) if name.startswith("seats") else Image.open(find(name)).convert("RGBA")
        # A cell is twice as wide as high. Some pictures take several cells, one below the other.
        picture = picture.resize((w, h * round(2 * picture.height / picture.width)), Image.LANCZOS)
        x, y = place(names, k)
        image.paste(spread(picture), (x * w, y * h))
    image.save(file, quality=quality, speed=3)
    print(file.name, image.size, file.stat().st_size)


def place(names, k):
    if not names[k].startswith(("clothes", "garland", "stars")):
        return k % COLUMNS, k // COLUMNS
    # The last pictures stand in the lower right corner: see `frontCell` in shopKinds.js.
    return {"clothes_a": (2, 5), "clothes_b": (3, 5), "garland": (0, 6), "stars": (1, 6)}[names[k]]


sheet(ORDER["fronts"], lambda n: cell(f"{'dummies' if n.startswith('clothes') else 'front'}-{n}"), (1024, 512), 7, ROOT / "public/tex/shop_fronts.avif", 44)
sheet(ORDER["rooms"], cell, (576, 288), len(ORDER["rooms"]) // COLUMNS, ROOT / "public/tex/shop_rooms.avif", 44)
