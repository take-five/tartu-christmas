"""Writes the three levels and the pictures of a baked figure."""
import json
import struct
import zlib

import numpy as np
from kit import DYED, FIBRE, paint
from parts import only, swap
from shape import mix, smooth, unit

# Positions are shares of this length, as in src/people/material.js.
REACH = 2.2
# Of the pieces that `thins`, every n-th copy stays on a level, and each one is so much thicker.
THIN = [(1, 1.0), (2, 1.4), (7, 2.4)]
CARDS = 420
GAIN = 1.7


def srgb(c):
    c = np.clip(c, 0, 1)
    return np.where(c <= 0.0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - 0.055)


def weights(fig, bones, p):
    table = np.zeros((len(p), len(fig.names)))
    for name, w in bones(p).items():
        table[:, fig.names.index(name)] += w
    best = np.argsort(-table, axis=1)[:, :4]
    w = np.take_along_axis(table, best, 1)
    w = w / w.sum(1, keepdims=True)
    whole = np.round(w * 255).astype(int)
    whole[:, 0] += 255 - whole.sum(1)
    return np.where(whole > 0, best, 0), whole


class Level:
    def __init__(self):
        self.lists = {k: [] for k in ('position', 'normal', 'uv', 'bone', 'weight', 'ink', 'part')}
        self.index, self.count = [], 0

    def add(self, p, n, uv, faces, bones, ink, part):
        for key, value in zip(self.lists, (p, n, uv, *bones, np.broadcast_to(ink, (len(p), 4)), np.full(len(p), part))):
            self.lists[key].append(value)
        self.index.append(faces + self.count)
        self.count += len(p)

    def bytes(self):
        joined = {k: np.concatenate(v) for k, v in self.lists.items()}
        index = np.concatenate(self.index)
        # Points without a triangle go away.
        used, index = np.unique(index, return_inverse=True)
        a = {k: v[used] for k, v in joined.items()}
        n = len(used)
        assert np.abs(a['position']).max() < REACH, 'a point is too far from the middle for the numbers of the file'
        points = np.column_stack([np.round(a['position'] / REACH * 32767), a['part']]).astype('<i2')
        normal = np.column_stack([np.round(a['normal'] * 127), np.zeros(n)]).astype('i1')
        uv = np.round(np.clip(a['uv'], 0, 1) * 65535).astype('<u2')
        rows = [points, normal, uv, *(a[key].astype('u1') for key in ('bone', 'weight', 'ink'))]
        return n, len(index.ravel()) // 3, b''.join(r.tobytes() for r in rows), index.ravel().astype('<u2').tobytes()


def write(fig, folder, size=1024):
    folder.mkdir(parents=True, exist_ok=True)
    levels = []
    for level in range(3):
        out = Level()
        for piece in fig.pieces:
            if level not in piece.levels:
                continue
            p, n, t, f = piece.coarse(level)
            uv = fig.uv(piece, t)
            ink = [255, 255, 255, piece.flags]
            if piece.copies:
                step, thick = THIN[level] if piece.thins else (1, 1.0)
                for m, bone in piece.copies[::step]:
                    m = np.asarray(m)
                    q = (p * [thick, 1, thick]) @ m[:3, :3].T + m[:3, 3]
                    out.add(q, unit(n @ m[:3, :3].T), uv, f, weights(fig, bone if callable(bone) else only(bone), q), ink, piece.tag)
                continue
            out.add(p, n, uv, f, weights(fig, piece.bones, p), ink, piece.tag)
            if piece.both:
                q = p * [-1, 1, 1]
                out.add(q, n * [-1, 1, 1], uv, f[:, ::-1], weights(fig, swap(piece.bones), q), ink, piece.tag)
        if level == 0:
            cards(fig, out)
        strips(fig, out, level)
        levels.append(out.bytes())
        print(f'{fig.name}: level {level} has {levels[-1][1]} triangles and {levels[-1][0]} points')
    header = json.dumps({'levels': [{'points': a, 'triangles': b} for a, b, *_ in levels]}).encode()
    header += b' ' * (-len(header) % 4)
    body = b''
    for _, _, points, index in levels:
        body += points + index + b'\0' * (-len(index) % 4)
    (folder / f'{fig.name}.bin').write_bytes(struct.pack('<I', len(header)) + header + body)
    pictures(fig, folder, size)


def half(image, size):
    k = image.shape[0] // size
    return image.reshape(size, k, size, k, -1).mean((1, 3))


def save_png(path, pixels):
    """The first row of the file is the lower edge, because WebGL starts there."""
    data = np.round(np.clip(pixels, 0, 1) * 255).astype(np.uint8)
    h, w, n = data.shape
    rows = np.concatenate([np.zeros((h, 1), np.uint8), data.reshape(h, w * n)], 1).tobytes()
    chunk = lambda kind, body: struct.pack('>I', len(body)) + kind + body + struct.pack('>I', zlib.crc32(kind + body))
    path.write_bytes(b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, {3: 2, 4: 6}[n], 0, 0, 0)) + chunk(b'IDAT', zlib.compress(rows, 6)) + chunk(b'IEND', b''))


def pictures(fig, folder, size):
    m = fig.maps
    shade = m['ao'][..., :1]
    # Wool that is in shadow keeps its colour, so the shadow is darker and also more saturated.
    lit = 0.38 + 0.62 * smooth(0.05, 0.9, shade)
    # Light goes from one side of a hollow to the other when both are white, and snow became grey without this.
    lit = mix(lit, 1.0, 0.6 * smooth(0.55, 0.8, m['colour'][..., :3].min(-1, keepdims=True)))
    # The evening in the globe is darker than the light of a studio.
    colour = half(GAIN * m['colour'] / (1 + (GAIN - 1) * m['colour']) * lit ** np.array([0.8, 1.0, 1.0]), size)
    dye = half(m['dye'][..., :1], size)
    normal = unit(half(m['normal'], size) * 2 - 1) * 0.5 + 0.5
    colour, dye = tuft(fig, colour, dye, size)
    if fig.locks:
        colour, dye = lock_picture(fig, colour, dye, size)
    # Four squares in one picture, because a lossy file would mix the channels of one square. The page puts them together again.
    grey = lambda a: np.repeat(a, 3, -1)
    save_png(folder / f'{fig.name}.png', np.concatenate([srgb(colour), grey(dye), grey(normal[..., :1]), grey(normal[..., 1:2])]))


def cards(fig, out):
    """Tufts of single fibres along the outline: small cards that stand on the wool, see tuft()."""
    r = np.random.default_rng(3)
    pieces = [p for p in fig.pieces if p.fibres and not p.copies]
    area = np.array([p.around * p.long * (2 if p.both else 1) for p in pieces])
    x, y, w, h = fig.card
    for piece, share in zip(pieces, area / area.sum()):
        n = max(2, int(round(CARDS * share)))
        s = piece.spot(r.uniform(0, 1, (n, 4)), r.uniform(0.06, 0.94, (n, 4)))
        s.high = piece.relief(s) if piece.relief else 0 * s.u
        at, up = s.p[:, 0], unit(s.p[:, 0] - fig_centre(piece))
        tone = srgb(np.clip(paint(piece.colour, s)[:, 0] * 1.15, 0, 1)) * 255
        for i in range(n):
            if piece.both and r.random() < 0.5:
                side, flip = swap(piece.bones), np.array([-1, 1, 1])
            else:
                side, flip = piece.bones, np.ones(3)
            p, z = at[i] * flip, up[i] * flip
            a = unit(np.cross(z, r.normal(size=3)))
            wide, tall = 0.024, r.uniform(0.014, 0.024)
            z = unit(z + r.normal(size=3) * 0.35)
            q = np.array([p - a * wide / 2 - z * 0.003, p + a * wide / 2 - z * 0.003, p + a * wide / 2 + z * tall, p - a * wide / 2 + z * tall])
            k = r.integers(3) / 3
            uv = np.array([[k, 0], [k + 1 / 3, 0], [k + 1 / 3, 1], [k, 1]]) * [w, h] + [x, y]
            out.add(q, np.broadcast_to(z, (4, 3)), uv, np.array([[0, 1, 2], [0, 2, 3]]), weights(fig, side, q), [*tone[i], FIBRE | (DYED if piece.is_dyed else 0)], piece.tag & ~7)


def strips(fig, out, level):
    for i, (points, normals, wide, colour, bones, levels, flags, tag) in enumerate(fig.locks):
        if level not in levels or level and i % 2:
            continue
        points, normals = (points, normals) if level == 0 else (points[[0, len(points) // 2, -1]], normals[[0, len(points) // 2, -1]])
        n = len(points)
        x, y, w, h = fig.lock_card
        side = unit(np.cross(np.gradient(points, axis=0), normals)) * wide * (1 if level == 0 else 1.6) / 2
        p = np.stack([points - side, points + side], 1).reshape(-1, 3)
        k, t = i % 3 / 3, np.linspace(0, 1, n)
        uv = np.stack([np.tile([k + 0.004, k + 1 / 3 - 0.004], n), np.repeat(t, 2)], -1) * [w, h] + [x, y]
        a = np.arange(n - 1) * 2
        faces = np.concatenate([np.stack([a, a + 1, a + 3], -1), np.stack([a, a + 3, a + 2], -1)])
        if (np.cross(p[1] - p[0], p[3] - p[0]) @ normals[0]) < 0:
            faces = faces[:, ::-1]
        out.add(p, np.repeat(normals, 2, 0), uv, faces, weights(fig, bones, p), [*np.round(srgb(colour) * 255), flags], tag)


def fig_centre(piece):
    v, u = np.meshgrid(np.linspace(0, 1, 9), np.linspace(0, 1, 9))
    return piece.surface(u, v).reshape(-1, 3).mean(0)


def tuft(fig, colour, dye, size):
    """Draws three tufts in a free corner. Their alpha is the shape of the fibres."""
    x, y, w, h = (np.array(fig.card) * size).astype(int)
    r = np.random.default_rng(8)
    alpha = np.zeros((h * 4, w * 4))
    for k in range(3):
        for _ in range(15):
            foot = (k + r.uniform(0.2, 0.8)) * w * 4 / 3
            lean, bend, tall = r.normal() * 0.35, r.normal() * 0.5, r.uniform(0.5, 0.97)
            t = np.linspace(0, 1, h * 8)
            px = foot + (lean * t + bend * t * t) * w * 4 / 3 * 0.45
            low, high = k * w * 4 / 3 + 2, (k + 1) * w * 4 / 3 - 3
            py = t * tall * (h * 4 - 1)
            for d in (-1, 0, 1):
                ok = (px + d > low) & (px + d < high) & (abs(d) < 1.4 - t * 0.6)
                alpha[py[ok].astype(int), (px[ok] + d).astype(int)] = 1
    dye[y:y + h, x:x + w, 0] = alpha.reshape(h, 4, w, 4).mean((1, 3))
    colour[y:y + h, x:x + w] = 1
    return colour, dye


def lock_picture(fig, colour, dye, size):
    """Three locks of wavy hair. The alpha is their shape, and the colour is the light and the shadow on single hairs."""
    x, y, w, h = (np.array(fig.lock_card) * size).astype(int)
    r = np.random.default_rng(12)
    fine = 4
    alpha, tone = np.zeros((h * fine, w * fine)), np.ones((h * fine, w * fine))
    wide = w * fine / 3
    row = np.arange(h * fine)
    t = row / (h * fine)
    for k in range(3):
        bend, turn = r.normal() * 0.6, r.uniform(0, 6)
        # The hairs that are drawn last lie on top and are lighter.
        for i in range(70):
            foot, end = r.uniform(-0.36, 0.36), r.uniform(0.62, 0.99)
            narrow = 1 - 0.72 * smooth(0.35, 1.0, t)
            wave = 0.075 * np.sin(t * 9 + turn) * smooth(0, 0.3, t) + 0.03 * np.sin(t * 17 + r.uniform(0, 6))
            line = (k + 0.5 + foot * narrow + wave + 0.05 * bend * t * t) * wide
            half = r.uniform(1.6, 3.2) * (1 - 0.7 * smooth(end - 0.25, end, t))
            own = mix(0.45, 1.0, i / 69) * r.uniform(0.85, 1.1)
            for d in range(-3, 4):
                ok = (np.abs(d) <= half) & (t < end) & (line + d > k * wide + 3) & (line + d < (k + 1) * wide - 4)
                at = (line[ok] + d).astype(int)
                alpha[row[ok], at] = 1
                tone[row[ok], at] = own * (1 - 0.35 * np.abs(d) / 3.2)
    small = lambda a: a.reshape(h, fine, w, fine).mean((1, 3))
    share = small(alpha)
    dye[y:y + h, x:x + w, 0] = share
    colour[y:y + h, x:x + w] = (small(tone * alpha) / np.maximum(share, 0.05) * (share > 0.05) + (share <= 0.05) * 0.6)[..., None]
    return colour, dye
