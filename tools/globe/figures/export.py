"""Writes the three levels and the pictures of a baked figure."""
import json
import struct
import zlib

import numpy as np
from kit import FIBRE, paint
from parts import only, swap
from shape import smooth, unit

# Positions are shares of this length, as in src/people/material.js.
REACH = 2.2
# Every n-th copy stays on a level, and each one is so much thicker.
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
                step, thick = THIN[level]
                for m, bone in piece.copies[::step]:
                    m = np.asarray(m)
                    q = (p * [thick, 1, thick]) @ m[:3, :3].T + m[:3, 3]
                    out.add(q, unit(n @ m[:3, :3].T), uv, f, weights(fig, bone if callable(bone) else only(bone), q), ink, piece.part)
                continue
            out.add(p, n, uv, f, weights(fig, piece.bones, p), ink, piece.part)
            if piece.both:
                q = p * [-1, 1, 1]
                out.add(q, n * [-1, 1, 1], uv, f[:, ::-1], weights(fig, swap(piece.bones), q), ink, piece.part)
        if level == 0:
            cards(fig, out)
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
    """The first row of the file is the lower edge, because WebGL starts there. Blender would lose the colour where alpha is 0."""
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
    # The evening in the globe is darker than the light of a studio.
    colour = half(GAIN * m['colour'] / (1 + (GAIN - 1) * m['colour']) * lit ** np.array([0.8, 1.0, 1.0]), size)
    dye = half(m['dye'][..., :1], size)
    normal = unit(half(m['normal'], size) * 2 - 1) * 0.5 + 0.5
    # The page finds the third part of a normal from the other two.
    normal[..., 2] = 0.5
    colour, dye = tuft(fig, colour, dye, size)
    save_png(folder / f'{fig.name}.png', np.concatenate([srgb(colour), dye], -1))
    save_png(folder / f'{fig.name}-n.png', normal)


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
            out.add(q, np.broadcast_to(z, (4, 3)), uv, np.array([[0, 1, 2], [0, 2, 3]]), weights(fig, side, q), [*tone[i], FIBRE], 0)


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
