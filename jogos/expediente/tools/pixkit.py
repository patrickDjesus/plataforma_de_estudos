"""Kit de pixel art: máscaras, rampas de 3 tons + contorno, pintura por partes.

Luz vem de cima e da FRENTE (direita, para onde o boneco olha): sombra na esquerda/embaixo,
brilho em cima/direita. Contorno final seletivo (tom escuro da cor vizinha).
"""
import colorsys
import math

from PIL import Image, ImageDraw

INK = (24, 18, 34)


def hexc(s):
    s = s.lstrip("#")
    return tuple(int(s[i:i + 2], 16) for i in (0, 2, 4))


def mix(a, b, t):
    return tuple(int(round(a[i] + (b[i] - a[i]) * t)) for i in range(3))


def _shift_h(h, target, amt):
    d = (target - h + 0.5) % 1.0 - 0.5
    return (h + max(-amt, min(amt, d))) % 1.0


def ramp(c):
    """(brilho, base, sombra, escuro) com troca de matiz: sombra puxa para azul/roxo, brilho para amarelo."""
    if isinstance(c, str):
        c = hexc(c)
    r, g, b = [v / 255 for v in c]
    h, s, v = colorsys.rgb_to_hsv(r, g, b)

    def mk(h2, s2, v2):
        rr, gg, bb = colorsys.hsv_to_rgb(h2 % 1, max(0, min(1, s2)), max(0, min(1, v2)))
        return (int(rr * 255), int(gg * 255), int(bb * 255))

    hi = mk(_shift_h(h, 0.13, 0.025), s * 0.82, v * 1.12 + 0.06)
    sh = mk(_shift_h(h, 0.70, 0.04), s * 1.08 + 0.06, v * 0.74)
    dk = mk(_shift_h(h, 0.72, 0.06), s * 1.05 + 0.1, v * 0.45)
    return (hi, c, sh, dk)


# ------------------------------------------------------------------ máscaras

class Mask:
    __slots__ = ("px",)

    def __init__(self, px=None):
        self.px = set(px or ())

    def __or__(self, o):
        return Mask(self.px | o.px)

    def __sub__(self, o):
        return Mask(self.px - o.px)

    def __and__(self, o):
        return Mask(self.px & o.px)

    def add(self, o):
        self.px |= o.px
        return self

    def where(self, fn):
        return Mask(p for p in self.px if fn(*p))

    def shift(self, dx, dy):
        return Mask((x + dx, y + dy) for x, y in self.px)

    def flip_x(self, axis):
        return Mask((2 * axis - x, y) for x, y in self.px)

    def dilate(self, diag=False):
        out = set(self.px)
        nb = [(1, 0), (-1, 0), (0, 1), (0, -1)]
        if diag:
            nb += [(1, 1), (1, -1), (-1, 1), (-1, -1)]
        for x, y in self.px:
            for dx, dy in nb:
                out.add((x + dx, y + dy))
        return Mask(out)

    def bbox(self):
        xs = [p[0] for p in self.px]
        ys = [p[1] for p in self.px]
        return min(xs), min(ys), max(xs), max(ys)


def _from_draw(fn, w=200, h=200, off=50):
    im = Image.new("1", (w, h), 0)
    d = ImageDraw.Draw(im)
    fn(d, off)
    px = im.load()
    out = set()
    for y in range(h):
        for x in range(w):
            if px[x, y]:
                out.add((x - off, y - off))
    return Mask(out)


def rect(x0, y0, x1, y1):
    return Mask((x, y) for x in range(int(x0), int(x1) + 1) for y in range(int(y0), int(y1) + 1))


def ellipse(x0, y0, x1, y1):
    """Elipse cheia dentro da caixa (inclusiva), feita à mão para ficar simétrica."""
    cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
    rx, ry = (x1 - x0 + 1) / 2, (y1 - y0 + 1) / 2
    out = set()
    for y in range(int(math.floor(y0)), int(math.ceil(y1)) + 1):
        for x in range(int(math.floor(x0)), int(math.ceil(x1)) + 1):
            if ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1.0 + 0.08:
                out.add((x, y))
    return Mask(out)


def disk(cx, cy, r):
    out = set()
    for y in range(int(math.floor(cy - r)) - 1, int(math.ceil(cy + r)) + 2):
        for x in range(int(math.floor(cx - r)) - 1, int(math.ceil(cx + r)) + 2):
            if (x - cx) ** 2 + (y - cy) ** 2 <= r * r + 0.3:
                out.add((x, y))
    return Mask(out)


def capsule(p0, p1, r):
    """Segmento grosso: discos ao longo da linha (pixel limpo)."""
    out = Mask()
    d = math.dist(p0, p1)
    n = max(1, int(d * 2))
    for i in range(n + 1):
        t = i / n
        out.add(disk(p0[0] + (p1[0] - p0[0]) * t, p0[1] + (p1[1] - p0[1]) * t, r))
    return out


def line(p0, p1):
    """Linha de 1 px (Bresenham)."""
    x0, y0 = int(round(p0[0])), int(round(p0[1]))
    x1, y1 = int(round(p1[0])), int(round(p1[1]))
    out = set()
    dx, dy = abs(x1 - x0), -abs(y1 - y0)
    sx, sy = (1 if x0 < x1 else -1), (1 if y0 < y1 else -1)
    err = dx + dy
    while True:
        out.add((x0, y0))
        if x0 == x1 and y0 == y1:
            break
        e2 = 2 * err
        if e2 >= dy:
            err += dy
            x0 += sx
        if e2 <= dx:
            err += dx
            y0 += sy
    return Mask(out)


def poly(pts):
    return _from_draw(lambda d, o: d.polygon([(x + o, y + o) for x, y in pts], fill=1))


# ------------------------------------------------------------------ pintura

class Canvas:
    def __init__(self, w, h):
        self.w, self.h = w, h
        self.c = {}  # (x,y) -> rgb

    def inside(self, p):
        return 0 <= p[0] < self.w and 0 <= p[1] < self.h

    def put(self, mask, color):
        for p in mask.px:
            if self.inside(p):
                self.c[p] = color

    def part(self, mask, rp, mode="std", sep=False, hi=True):
        """Pinta uma parte com 3 tons. mode: std | back (toda em sombra) | flat | dark."""
        px = {p for p in mask.px if self.inside(p)}
        if not px:
            return
        if sep:
            ring = Mask(px).dilate().px - px
            sepc = mix(rp[3], INK, 0.35)
            for p in ring:
                if p in self.c:
                    self.c[p] = sepc
        for (x, y) in px:
            if mode == "flat":
                col = rp[1]
            elif mode == "back":
                col = rp[2]
                if (x, y - 1) not in px and (x + 1, y) in px and (x - 1, y) in px:
                    col = rp[1] if hi else rp[2]
            elif mode == "dark":
                col = rp[3]
            else:
                col = rp[1]
                if (x - 1, y) not in px or (x, y + 1) not in px:
                    col = rp[2]
                elif hi and ((x, y - 1) not in px or (x + 1, y) not in px) and (x - 1, y) in px and (x - 2, y) in px:
                    col = rp[0]
            self.c[(x, y)] = col

    def outline(self, ink=INK, amt=0.72):
        add = {}
        for (x, y), col in self.c.items():
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                q = (x + dx, y + dy)
                if q not in self.c and self.inside(q):
                    # prefere a cor mais escura vizinha
                    cand = mix(col, ink, amt)
                    if q not in add or sum(cand) < sum(add[q]):
                        add[q] = cand
        self.c.update(add)

    def image(self):
        im = Image.new("RGBA", (self.w, self.h), (0, 0, 0, 0))
        px = im.load()
        for (x, y), col in self.c.items():
            px[x, y] = (col[0], col[1], col[2], 255)
        return im
