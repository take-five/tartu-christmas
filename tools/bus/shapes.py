"""Shapes for models.py: tubes with round bends, boxes with round edges and curved sheets. They are forms of tools/rooms/forms.py in the
axes of the bus: x to the right, y up and z to the back, in metres."""
import numpy as np

from forms import Form, grid


def bodies(form):
    """The faces as triangles of corner numbers."""
    return np.array([(f[0], f[i], f[i + 1]) for f in form.faces for i in range(1, len(f) - 1)])


def welded(form):
    """One corner for all corners at one place, so that light runs smoothly over an edge."""
    _, first, back = np.unique(np.round(form.places, 5), axis=0, return_index=True, return_inverse=True)
    back = back.ravel()
    faces = []
    for f in form.faces:
        ring = [back[i] for i in f]
        ring = [v for k, v in enumerate(ring) if v != ring[k - 1]]
        if len(ring) > 2:
            faces.append(tuple(ring))
    out = Form(form.places[first], faces, form.colour[first], uv=form.uv[first])
    out.cover = form.cover[first]
    return out


def closed(form):
    """Turns the faces of a closed body to the outside."""
    a, b, c = (form.places[bodies(form)[:, k]] for k in range(3))
    if np.einsum("ij,ij->i", a, np.cross(b, c)).sum() < 0:
        form.faces = [f[::-1] for f in form.faces]
    return form


def facing(form, way):
    """Turns the faces of an open sheet to the side of `way`."""
    t = bodies(form)
    a, b, c = (form.places[t[:, k]] for k in range(3))
    if (np.cross(b - a, c - a) @ np.asarray(way, float)).sum() < 0:
        form.faces = [f[::-1] for f in form.faces]
    return form


def ticks(low, high, r, n, cell):
    """Places along one side of a box: close together at the round edges, and at most `cell` apart between them."""
    edge = r * np.arange(n + 1) / n
    middle = np.linspace(low + r, high - r, max(2, int(np.ceil((high - low - 2 * r) / cell)) + 1))
    return np.concatenate([low + edge[:-1], middle, high - r + edge[1:]])


def box(x, y, z, colour, kind, r=0.015, n=2, cell=0.5, skip=""):
    """A box with round edges between two corners. `skip` leaves out sides that nobody sees, such as "-y"."""
    lows, highs = np.array([x[0], y[0], z[0]], float), np.array([x[1], y[1], z[1]], float)
    r = min(r, (highs - lows).min() / 2 - 1e-4)
    axes = [ticks(lows[k], highs[k], r, n, cell) for k in range(3)]
    out = None
    for axis in range(3):
        i, k = [(1, 2), (2, 0), (0, 1)][axis]
        for sign in (-1, 1):
            if f"{'-' if sign < 0 else '+'}{'xyz'[axis]}" in skip:
                continue
            u, v = np.meshgrid(axes[i], axes[k], indexing="ij")
            p = np.empty((u.size, 3))
            p[:, i], p[:, k], p[:, axis] = u.ravel(), v.ravel(), (highs if sign > 0 else lows)[axis]
            core = np.clip(p, lows + r, highs - r)
            way = p - core
            p = core + way * (r / np.linalg.norm(way, axis=1))[:, None]
            way = np.zeros(3)
            way[axis] = sign
            side = facing(Form(p, grid(len(axes[i]), len(axes[k])), colour, kind, p[:, [i, k]]), way)
            out = side if out is None else out + side
    return welded(out)


def bent(points, bend, steps=4):
    """A line with an arc of about the radius `bend` in place of each corner."""
    points = [np.array(p, float) for p in points]
    out = [points[0]]
    for a, p, b in zip(points, points[1:-1], points[2:]):
        to_a, to_b = a - p, b - p
        la, lb = np.linalg.norm(to_a), np.linalg.norm(to_b)
        reach = min(bend, la * 0.48, lb * 0.48)
        p0, p1 = p + to_a / la * reach, p + to_b / lb * reach
        out += [(1 - t) ** 2 * p0 + 2 * t * (1 - t) * p + t * t * p1 for t in np.linspace(0, 1, steps + 1)]
    return np.array(out + [points[-1]])


def tube(points, r, colour, kind, bend=0.09, sides=8, flat=1.0, cell=0.45, loop=False):
    """A round tube. `r` is one radius or one for each point, and then the points have no bends. `flat` makes the section a band."""
    line = bent(points, bend) if np.isscalar(r) and bend and len(points) > 2 else np.array(points, float)
    if np.isscalar(r):
        # The light is stored at the corners, so a long tube needs some between its ends.
        more = [line[0]]
        for a, b in zip(line, line[1:]):
            n = max(1, int(np.ceil(np.linalg.norm(b - a) / cell)))
            more += [a + (b - a) * k / n for k in range(1, n + 1)]
        line = np.array(more)
    radii = np.broadcast_to(r, len(line)).astype(float)
    way = np.gradient(line, axis=0)
    if loop:
        way[0] = way[-1] = line[1] - line[-2]
    way /= np.linalg.norm(way, axis=1)[:, None]
    side = np.cross(way[0], (0, 1, 0) if abs(way[0][1]) < 0.8 else (0, 0, 1))
    a = np.arange(sides) * 2 * np.pi / sides
    rings = []
    for p, w, radius in zip(line, way, radii):
        side = side - w * (side @ w)
        side /= np.linalg.norm(side)
        up = np.cross(side, w)
        rings.append(p + radius * (np.cos(a)[:, None] * side + flat * np.sin(a)[:, None] * up))
    places, faces = np.vstack(rings), grid(len(line), sides, closed=True)
    if not loop:
        n = len(places)
        places = np.vstack([places, line[[0, -1]]])
        faces += [(n, i, (i + 1) % sides) for i in range(sides)] + [(n + 1, n - sides + (i + 1) % sides, n - sides + i) for i in range(sides)]
    return closed(Form(places, faces, colour, kind))


def sheet(us, vs, at, colour, kind, way):
    """A curved sheet through `at(u, v)` that is seen from the side of `way`."""
    u, v = np.meshgrid(us, vs, indexing="ij")
    places = np.array([at(a, b) for a, b in zip(u.ravel(), v.ravel())])
    return facing(Form(places, grid(len(us), len(vs)), colour, kind), way)


def cushion(us, vs, at, front, back, colour, kind):
    """A body around the sheet `at(u, v)` with u and v from 0 to 1. `front` and `back` are its thickness to both sides, and it ends in a thin edge."""
    u, v = np.meshgrid(us, vs, indexing="ij")
    u, v = u.ravel(), v.ravel()
    p = np.array([at(a, b) for a, b in zip(u, v)])
    e = 1e-3
    n = np.array([np.cross(np.subtract(at(a + e, b), at(a - e, b)), np.subtract(at(a, b + e), at(a, b - e))) for a, b in zip(u, v)])
    n /= np.linalg.norm(n, axis=1)[:, None]
    edge = np.clip(np.minimum(np.minimum(u, 1 - u) / 0.09, np.minimum(v, 1 - v) / 0.05), 0, 1)
    thick = np.sqrt(1 - (1 - edge) ** 2)[:, None]
    net = grid(len(us), len(vs))
    places = np.vstack([p + n * thick * front, p - n * thick * back])
    # Metres along the surface, so that a pattern has the same size on the seat and on the back.
    long = np.array([at(0.5, t) for t in np.linspace(0, 1, 101)])
    long = np.interp(v, np.linspace(0, 1, 101), np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(long, axis=0), axis=1))]))
    uv = np.column_stack([p[:, 0], long])
    return closed(welded(Form(places, net + [tuple(i + len(p) for i in f[::-1]) for f in net], colour, kind, np.vstack([uv, uv]))))


def ring(centre, r, thick, colour, kind, tilt=0.0, count=24, sides=6):
    """A ring that lies flat, tilted to the back by `tilt` radians."""
    a = np.linspace(0, 2 * np.pi, count + 1)
    c, s = np.cos(tilt), np.sin(tilt)
    line = [(centre[0] + r * np.cos(t), centre[1] - r * np.sin(t) * s, centre[2] + r * np.sin(t) * c) for t in a]
    return tube(line, np.full(count + 1, thick), colour, kind, sides=sides, loop=True)


def disc(centre, r, thick, colour, kind, way, sides=16):
    """A round plate with a soft edge, seen from the side of `way`."""
    way = np.asarray(way, float) / np.linalg.norm(way)
    side = np.cross(way, (0, 1, 0) if abs(way[1]) < 0.8 else (0, 0, 1))
    side /= np.linalg.norm(side)
    up = np.cross(side, way)
    a = np.arange(sides) * 2 * np.pi / sides
    circle = np.cos(a)[:, None] * side + np.sin(a)[:, None] * up
    centre = np.asarray(centre, float)
    places = np.vstack([centre + circle * r, centre + circle * r + way * thick * 0.6, centre + circle * (r - thick * 0.4) + way * thick, centre + way * thick])
    faces = grid(3, sides, closed=True) + [(3 * sides, 2 * sides + (i + 1) % sides, 2 * sides + i) for i in range(sides)]
    out = Form(places, faces, colour, kind)
    return facing(out, way)
