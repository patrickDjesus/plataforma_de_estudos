"""Móveis e objetos em pixel, no mesmo traço dos bonecos (3 tons + contorno seletivo).

Uso: python3 -I tools/gen_props.py [--out=sprites]
Cada prop mantém o tamanho antigo; a base (chão) fica na linha h-3, como o office.gd espera.
"""
import json
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from PIL import Image  # noqa: E402
from pixkit import INK, Canvas, Mask, capsule, disk, ellipse, line, mix, poly, ramp, rect  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

WOOD = ramp("a8703e")
WOOD_L = ramp("d9a86a")
WOOD_D = ramp("6e4528")
METAL = ramp("9aa3ad")
STEEL = ramp("c9d0d6")
DARK = ramp("3a3f4b")
BLACK = ramp("262a33")
WHITE = ramp("eef0ee")
SCREEN = ramp("5fb8f5")
GREEN = ramp("4caf6a")
LEAF = ramp("3f9e55")
LEAF2 = ramp("6cc070")
POT = ramp("c8693f")
CARD = ramp("c99a5e")
RED = ramp("e05a4f")
BLUE = ramp("3b82f6")
YEL = ramp("f2c94c")
BREAD = ramp("d38b45")


# ------------------------------------------------------------------ animação (quadros)

def steam(im, x, y, f, n, puffs=3, rise=14, col=(238, 242, 246)):
    """Vapor com transparência subindo de (x,y): cada fiapo nasce num quadro diferente."""
    px = im.load()
    W, H = im.size
    for k in range(puffs):
        t = ((f + k * n / puffs) % n) / n
        yy = int(round(y - 2 - t * rise))
        xx = int(round(x + math.sin((t + k) * math.pi * 1.6) * 1.6)) + (k - 1)
        a = int(200 * (1 - t))
        for dx, dy in ((0, 0), (1, 0), (0, -1)) if k != 1 else ((0, 0), (0, -1)):
            q = (xx + dx, yy + dy)
            if 0 <= q[0] < W and 0 <= q[1] < H and px[q][3] == 0:
                px[q] = (col[0], col[1], col[2], a)


def sway(im, y_base, f, n, amp=1.4):
    """Balança as linhas acima de y_base (planta): topo anda até amp px, base parada."""
    W, H = im.size
    out = im.copy()
    src = im.load()
    dst = out.load()
    rows = [y for y in range(H) if any(src[x, y][3] for x in range(W))]
    if not rows:
        return out
    top = rows[0]
    s = math.sin(f / n * 2 * math.pi)
    for y in range(top, y_base):
        dx = int(round(s * amp * (y_base - y) / max(1, y_base - top)))
        if dx == 0:
            continue
        for x in range(W):
            dst[x, y] = (0, 0, 0, 0)
        for x in range(W):
            nx = x + dx
            if 0 <= nx < W and src[x, y][3]:
                dst[nx, y] = src[x, y]
    return out


def box(cv, x0, y0, x1, y1, rp, mode="std", sep=True):
    cv.part(rect(x0, y0, x1, y1), rp, mode, sep=sep)


def monitor(cv, x, y, rng, wide=False):
    """Monitor 3/4 com código na tela. (x,y) = canto de cima esquerdo da tela."""
    w = 15 if wide else 13
    box(cv, x - 1, y - 1, x + w, y + 10, BLACK)
    cv.part(rect(x, y, x + w - 1, y + 9), SCREEN, "flat", sep=False)
    cv.put(rect(x, y, x + w - 1, y), ramp("2a3d6b")[1])
    cols = [ramp("f2c94c")[1], ramp("e46fa8")[1], ramp("eef0ee")[1], ramp("8be08b")[1]]
    for i, yy in enumerate(range(y + 2, y + 9, 2)):
        ind = 1 + (i % 2) * 2
        ln = rng.randrange(4, w - 3)
        cv.put(rect(x + ind, yy, x + ind + ln, yy), mix(cols[rng.randrange(4)], SCREEN[1], 0.25))
    cv.put(rect(x + w - 3, y + 1, x + w - 2, y + 1), (235, 250, 255))
    box(cv, x + w // 2 - 1, y + 11, x + w // 2, y + 13, DARK)
    box(cv, x + w // 2 - 4, y + 14, x + w // 2 + 3, y + 14, DARK)


def keyboard(cv, x, y):
    box(cv, x, y, x + 8, y + 1, ramp("d8dbe0"))
    cv.put(Mask([(x + 2, y), (x + 4, y), (x + 6, y)]), ramp("d8dbe0")[2])


def mug(cv, x, y, c):
    box(cv, x, y, x + 2, y + 3, c)
    cv.put(Mask([(x + 3, y + 1), (x + 3, y + 2)]), c[2])


def desk(variant):
    W, H = 100, 72
    cv = Canvas(W, H)
    g = H - 3
    rng = random.Random(10 + variant)
    top_y = 50
    x0, x1 = 64, 98
    if variant == 0:  # madeira escura com gaveteiro
        tr, br = WOOD, WOOD_D
    elif variant == 1:  # branca moderna, pés de metal
        tr, br = WHITE, ramp("cfd5dc")
    else:  # madeira clara
        tr, br = WOOD_L, WOOD
    # tampo
    box(cv, x0, top_y, x1, top_y + 2, tr)
    cv.put(rect(x0 + 1, top_y, x1 - 1, top_y), tr[0])
    if variant == 1:
        box(cv, x0 + 2, top_y + 3, x0 + 3, g, METAL)
        box(cv, x1 - 3, top_y + 3, x1 - 2, g, METAL)
        box(cv, x0 + 2, top_y + 3, x1 - 2, top_y + 4, METAL)
        # gaveteiro com rodinha
        box(cv, x1 - 14, top_y + 6, x1 - 5, g - 2, ramp("dfe3e8"))
        for yy in (top_y + 9, top_y + 14):
            cv.put(rect(x1 - 11, yy, x1 - 8, yy), METAL[2])
        cv.put(Mask([(x1 - 13, g - 1), (x1 - 6, g - 1)]), DARK[1])
    else:
        box(cv, x0 + 1, top_y + 3, x0 + 3, g, br)  # perna
        box(cv, x1 - 13, top_y + 3, x1 - 1, g, br)  # gaveteiro
        for yy in (top_y + 4, top_y + 9, top_y + 14):
            box(cv, x1 - 12, yy, x1 - 2, yy + 3, br, "std", sep=True)
            cv.put(rect(x1 - 8, yy + 1, x1 - 6, yy + 1), YEL[1] if variant == 0 else WOOD_D[2])
        box(cv, x0 + 4, top_y + 3, x1 - 14, top_y + 6, br, "back")  # painel do fundo
    # coisas em cima
    monitor(cv, 80, top_y - 16, rng, wide=(variant == 2))
    keyboard(cv, 69, top_y - 2)
    if variant == 0:
        mug(cv, 96, top_y - 4, RED)
        # papéis
        box(cv, 74, top_y - 1, 79, top_y - 1, WHITE, "flat")
    elif variant == 1:
        # vasinho
        box(cv, 96, top_y - 4, 98, top_y - 1, POT)
        cv.part(disk(97, top_y - 7, 2.5), LEAF)
    else:
        # luminária
        cv.part(capsule((97, top_y - 1), (95, top_y - 10), 0.6), DARK)
        cv.part(poly([(92, top_y - 13), (97, top_y - 12), (96, top_y - 9), (92, top_y - 10)]), YEL)
        mug(cv, 65, top_y - 4, BLUE)
    cv.outline()
    return cv.image()


def chair():
    W, H = 100, 72
    cv = Canvas(W, H)
    g = H - 3
    c = ramp("3d4250")
    cus = ramp("4a5466")
    # encosto
    cv.part(poly([(49, 39), (53, 37), (54, 38), (54, 55), (50, 55), (49, 53)]), cus, "std", sep=True)
    cv.put(line((51, 40), (51, 52)), cus[0])
    cv.part(capsule((52, 55), (55, 57), 0.8), c)
    # assento
    cv.part(poly([(52, 56), (66, 56), (67, 57), (66, 59), (52, 59)]), cus, "std", sep=True)
    # braço
    cv.part(rect(57, 51, 64, 52), c, "std", sep=True)
    cv.part(rect(58, 53, 58, 55), c)
    # coluna e base
    cv.part(rect(58, 60, 60, g - 4), METAL, "std", sep=True)
    cv.part(poly([(50, g - 3), (68, g - 3), (68, g - 2), (50, g - 2)]), c, "std", sep=True)
    for wx in (51, 59, 67):
        cv.part(disk(wx, g - 0.5, 1.2), BLACK)
    cv.outline()
    return cv.image()


def counter():
    W, H = 96, 56
    cv = Canvas(W, H)
    g = H - 3
    # base de madeira
    box(cv, 6, 32, 89, g, WOOD)
    for x in range(10, 88, 8):
        cv.put(line((x, 34), (x, g - 2)), WOOD[2])
    box(cv, 5, 30, 90, 32, WOOD_D)
    cv.put(rect(6, 30, 89, 30), WOOD_D[0])
    # faixa vermelha
    cv.put(rect(7, 42, 88, 43), RED[1])
    cv.put(rect(7, 44, 88, 44), RED[2])
    # vitrine de vidro com pães
    glass = ramp("cfeaf2")
    cv.part(rect(8, 17, 62, 29), glass, "flat", sep=True)
    for x in range(10, 60, 7):
        cv.part(ellipse(x, 24, x + 5, 28), BREAD, "std", sep=True)
        cv.put(Mask([(x + 2, 25), (x + 4, 25)]), BREAD[0])
    for x in range(12, 60, 9):
        cv.part(ellipse(x, 20, x + 4, 23), ramp("e7b46a"), "std", sep=True)
    cv.put(line((10, 18), (16, 18)), (255, 255, 255))
    cv.put(line((9, 19), (9, 27)), (245, 252, 255))
    box(cv, 8, 16, 62, 16, WOOD_D)
    # caixa registradora
    box(cv, 70, 22, 86, 29, DARK)
    box(cv, 72, 15, 83, 21, ramp("2a2f38"))
    cv.put(rect(74, 17, 81, 19), ramp("5fe0b0")[1])
    cv.put(Mask([(74, 24), (76, 24), (78, 24), (80, 24), (74, 26), (76, 26), (78, 26)]), METAL[0])
    cv.outline()
    return cv.image()


def meeting():
    W, H = 120, 56
    cv = Canvas(W, H)
    g = H - 3
    cus = ramp("4a5466")
    # cadeiras atrás da mesa
    for cx in (34, 60, 86):
        cv.part(poly([(cx - 6, 18), (cx + 6, 18), (cx + 7, 20), (cx + 7, 36), (cx - 7, 36), (cx - 7, 20)]), cus, "std", sep=True)
        cv.put(line((cx - 4, 21), (cx + 4, 21)), cus[0])
    # tampo
    box(cv, 12, 34, 108, 37, WOOD_L)
    cv.put(rect(13, 34, 107, 34), WOOD_L[0])
    box(cv, 14, 38, 106, 39, WOOD, "back")
    # pés
    for lx in (16, 103):
        box(cv, lx, 40, lx + 2, g, DARK)
    box(cv, 56, 40, 63, g - 1, DARK)
    box(cv, 50, g - 1, 69, g, DARK)
    # coisas na mesa
    box(cv, 26, 31, 33, 33, ramp("2a2f38"))  # notebook
    cv.part(poly([(28, 25), (34, 26), (33, 31), (27, 31)]), ramp("2a2f38"), "std", sep=True)
    cv.put(rect(29, 27, 32, 30), SCREEN[1])
    mug(cv, 46, 30, YEL)
    box(cv, 70, 32, 80, 33, WHITE, "flat")
    cv.put(rect(71, 32, 76, 32), ramp("b9c3cf")[1])
    box(cv, 90, 30, 92, 33, ramp("7fc4e8"))
    cv.outline()
    return cv.image()


def oven(f=0):
    W, H = 56, 72
    cv = Canvas(W, H)
    g = H - 3
    box(cv, 7, 10, 48, g - 3, STEEL)
    cv.put(rect(8, 10, 47, 10), STEEL[0])
    for y0 in (14, 37):
        box(cv, 10, y0, 45, y0 + 19, METAL)
        glow = ["f08c38", "f39a42", "f6a84e", "f39a42"][(f + (y0 > 20)) % 4]
        cv.part(rect(14, y0 + 4, 41, y0 + 15), ramp(glow), "flat", sep=True)
        cv.put(rect(15, y0 + 5, 40, y0 + 6), ramp("f8c470")[1])
        # chama que dança no fundo do forno
        for k in range(4):
            fx = 16 + k * 7 + (f + k) % 3
            cv.put(Mask([(fx, y0 + 15), (fx + 1, y0 + 15)]), ramp("fde68a")[1] if (f + k) % 2 else ramp("f8c470")[0])
        # pães lá dentro
        for x in (17, 25, 33):
            cv.part(ellipse(x, y0 + 11, x + 5, y0 + 14), ramp("a8592a"), "std")
        cv.put(rect(14, y0 + 2, 41, y0 + 2), DARK[1])
        cv.put(rect(18, y0 + 2, 37, y0 + 2), STEEL[0])
    # painel
    for i, c in enumerate((RED, YEL, GREEN)):
        cv.part(disk(14 + i * 5, 11.5, 1.0), c)
    box(cv, 9, g - 2, 12, g, DARK)
    box(cv, 43, g - 2, 46, g, DARK)
    cv.outline()
    return cv.image()


def plant(big, f=0):
    W, H = 56, 72
    cv = Canvas(W, H)
    g = H - 3
    rng = random.Random(3 if big else 5)
    if big:
        pot = ramp("eef0ee")
        cv.part(poly([(19, 54), (37, 54), (35, g), (21, g)]), pot, "std", sep=True)
        cv.put(rect(19, 54, 37, 55), pot[2])
        cv.put(rect(20, 54, 36, 54), ramp("6b4a33")[1])
        cv.part(capsule((28, 54), (27, 30), 0.8), WOOD_D)
        cv.part(capsule((27, 42), (21, 34), 0.6), WOOD_D)
        # folhas grandes em leque
        leaves = [(28, 13, 8), (19, 21, 7), (36, 21, 7), (15, 33, 6), (40, 33, 6), (27, 25, 8), (22, 43, 5), (34, 42, 5)]
        for x, y, r in leaves:
            cv.part(ellipse(x - r, y - r * 0.8, x + r, y + r * 0.8), LEAF, "std", sep=True)
        for x, y, r in leaves:
            cv.put(line((x - r + 2, y + 1), (x + r - 3, y - 2)), LEAF[2])
            cv.put(Mask([(x + r // 2, y - int(r * 0.5))]), LEAF2[0])
    else:
        pot = POT
        cv.part(poly([(21, 58), (35, 58), (33, g), (23, g)]), pot, "std", sep=True)
        cv.put(rect(20, 57, 36, 58), pot[0])
        for a in range(-60, 61, 30):
            ang = math.radians(a - 90)
            tip = (28 + 11 * math.cos(ang), 57 + 13 * math.sin(ang))
            cv.part(poly([(27, 57), (29, 57), tip]).dilate(), LEAF if a % 60 else LEAF2, "std", sep=True)
    cv.outline()
    return cv.image()


def printer(f=0):
    W, H = 44, 48
    cv = Canvas(W, H)
    g = H - 3
    box(cv, 10, 30, 34, g, ramp("6b7280"))  # móvel
    box(cv, 12, 33, 32, 38, ramp("6b7280"))
    cv.put(rect(19, 35, 25, 35), METAL[0])
    box(cv, 9, 14, 35, 29, ramp("e5e7eb"))
    box(cv, 11, 10, 33, 13, ramp("cfd3d9"))
    box(cv, 13, 22, 31, 24, DARK)
    cv.part(rect(15, 19, 29, 21), WHITE, "flat", sep=True)
    cv.put(rect(16, 20, 24, 20), ramp("b9c3cf")[1])
    cv.part(disk(31, 17, 1.0), GREEN if f % 2 == 0 else ramp("2f7a46"))
    cv.put(rect(26, 16, 29, 17), ramp("5fb8f5")[2])
    # folha saindo pela frente: cresce nos quadros 1..4 e cai na bandeja no 5
    if 1 <= f <= 4:
        ln = f * 2
        cv.part(rect(15, 25, 29, 25 + ln), WHITE, "flat", sep=True)
        for k in range(0, ln, 2):
            cv.put(rect(17, 26 + k, 17 + 8 - (k % 3) * 2, 26 + k), ramp("9aa6b4")[1])
    elif f == 5:
        cv.part(rect(14, 28, 30, 29), WHITE, "flat", sep=True)
    cv.outline()
    return cv.image()


def server(f=0):
    W, H = 44, 80
    cv = Canvas(W, H)
    g = H - 3
    box(cv, 8, 8, 35, g, BLACK)
    cv.put(rect(9, 8, 34, 8), DARK[0])
    rng = random.Random(7 + f * 31)
    for y in range(12, g - 4, 6):
        box(cv, 10, y, 33, y + 4, ramp("343a46"))
        for x in range(12, 25, 2):
            cv.put(Mask([(x, y + 2)]), ramp("1d2028")[1])
        for i in range(3):
            c = [ramp("5fe08a"), ramp("5fb8f5"), ramp("f2c94c")][rng.randrange(3)]
            cv.put(Mask([(28 + i * 2, y + 2)]), c[0])
    cv.outline()
    return cv.image()


def cabinet():
    W, H = 36, 56
    cv = Canvas(W, H)
    g = H - 3
    c = ramp("7d8a96")
    box(cv, 8, 10, 27, g, c)
    cv.put(rect(9, 10, 26, 10), c[0])
    for y in (13, 26, 39):
        box(cv, 10, y, 25, y + 10, c)
        box(cv, 15, y + 2, 20, y + 3, ramp("e7d3b0"), "flat")
        cv.put(rect(15, y + 6, 20, y + 6), METAL[3])
    # pasta e papel em cima
    box(cv, 11, 6, 17, 9, YEL)
    box(cv, 19, 7, 25, 9, WHITE)
    cv.outline()
    return cv.image()


def coffee(f=0):
    W, H = 40, 64
    cv = Canvas(W, H)
    g = H - 3
    box(cv, 8, 38, 31, g, WOOD)
    box(cv, 7, 36, 32, 37, WOOD_D)
    box(cv, 10, 40, 29, 48, WOOD, "std")
    cv.put(rect(18, 43, 21, 43), YEL[1])
    # máquina
    m = ramp("2f3540")
    box(cv, 11, 14, 28, 35, m)
    box(cv, 11, 14, 28, 18, ramp("c0392b"))
    box(cv, 14, 24, 25, 25, METAL)
    cv.put(rect(18, 26, 21, 27), METAL[2])
    mug(cv, 17, 31, WHITE)
    cv.put(Mask([(18, 29), (19, 28)]), (230, 230, 235))
    cv.part(rect(14, 20, 18, 21), ramp("5fe0b0"), "flat")
    cv.part(disk(24, 20.5, 1.2), YEL)
    # gota caindo na caneca
    cv.put(Mask([(19, 27 + f % 4)]), ramp("6b3e22")[1])
    cv.outline()
    im = cv.image()
    steam(im, 19, 27, f, 4)
    return im


def cooler(f=0):
    W, H = 56, 72
    cv = Canvas(W, H)
    g = H - 3
    body = WHITE
    box(cv, 21, 44, 35, g, body)
    box(cv, 22, 46, 34, 49, ramp("dfe3e8"))
    cv.part(rect(24, 50, 25, 51), RED, "flat")
    cv.part(rect(31, 50, 32, 51), BLUE, "flat")
    box(cv, 26, 54, 30, 55, METAL)
    # galão
    jug = ramp("8fd0f5")
    cv.part(ellipse(20, 26, 36, 44), jug, "std", sep=True)
    cv.part(rect(26, 22, 30, 26), jug, "std", sep=True)
    cv.put(line((32, 30), (33, 39)), (235, 250, 255))
    cv.put(rect(22, 36, 34, 37), jug[2])
    # bolha subindo no galão
    by = 41 - f * 4
    cv.put(Mask([(26 + f % 2, by), (27 + f % 2, by)]), (240, 252, 255))
    if f > 0:
        cv.put(Mask([(29, by + 5)]), (220, 244, 255))
    cv.outline()
    return cv.image()


def boxes():
    W, H = 56, 72
    cv = Canvas(W, H)
    g = H - 3
    for (x0, y0, x1, y1) in ((10, 54, 30, g), (31, 50, 47, g), (14, 40, 31, 53)):
        box(cv, x0, y0, x1, y1, CARD)
        mx = (x0 + x1) // 2
        cv.put(rect(mx - 1, y0, mx + 1, y0 + 3), ramp("e8d4a8")[1])
        cv.put(rect(x0 + 1, y0, x1 - 1, y0), CARD[0])
        cv.put(rect(x0 + 2, y1 - 3, x0 + 5, y1 - 2), ramp("8a5a32")[1])
    cv.outline()
    return cv.image()


def bread():
    W, H = 72, 72
    cv = Canvas(W, H)
    g = H - 3
    box(cv, 7, 10, 64, g, WOOD_D)
    box(cv, 9, 12, 62, g - 2, ramp("5a3a22"), "back", sep=False)
    rng = random.Random(11)
    for sy in (26, 42, 58):
        box(cv, 8, sy, 63, sy + 2, WOOD)
        cv.put(rect(9, sy, 62, sy), WOOD[0])
        x = 10
        while x < 58:
            kind = rng.randrange(3)
            if kind == 0:  # baguete
                cv.part(ellipse(x, sy - 5, x + 10, sy - 1), BREAD, "std", sep=True)
                for k in range(3):
                    cv.put(Mask([(x + 3 + k * 3, sy - 4)]), BREAD[0])
                x += 12
            elif kind == 1:  # pão redondo
                cv.part(ellipse(x, sy - 7, x + 7, sy - 1), ramp("b86a32"), "std", sep=True)
                cv.put(line((x + 2, sy - 5), (x + 5, sy - 4)), ramp("e8b070")[1])
                x += 9
            else:  # pãezinhos
                for k in range(2):
                    cv.part(ellipse(x + k * 5, sy - 5, x + k * 5 + 4, sy - 1), ramp("e2a456"), "std", sep=True)
                x += 11
    # placa
    box(cv, 22, 4, 49, 9, YEL)
    cv.put(rect(26, 6, 45, 7), ramp("8a5a32")[1])
    cv.outline()
    return cv.image()


def shelf():
    W, H = 72, 72
    cv = Canvas(W, H)
    g = H - 3
    box(cv, 7, 8, 64, g, WOOD)
    box(cv, 9, 10, 62, g - 2, WOOD_D, "back", sep=False)
    rng = random.Random(13)
    cols = ["e05a4f", "3b82f6", "f2c94c", "6abf69", "8b5cf6", "f08c38", "2e9e8f", "eef0ee", "7b2d3b"]
    for sy in (24, 40, 56, g - 2):
        box(cv, 8, sy, 63, sy + 1, WOOD)
        x = 10
        while x < 60:
            w = rng.choice([2, 3, 3, 4])
            h = rng.randrange(9, 13)
            if rng.random() < 0.12:
                x += 3
                continue
            if x + w > 61:
                break
            c = ramp(rng.choice(cols))
            if rng.random() < 0.1 and x + 8 < 61:  # livro deitado
                cv.part(rect(x, sy - 3, x + 7, sy - 1), c, "std", sep=True)
                x += 9
                continue
            cv.part(rect(x, sy - h, x + w - 1, sy - 1), c, "std", sep=True)
            cv.put(rect(x, sy - h + 2, x + w - 1, sy - h + 2), c[0])
            x += w + 1
    cv.outline()
    return cv.image()


def sofa():
    W, H = 80, 48
    cv = Canvas(W, H)
    g = H - 3
    c = ramp("4a7fb8")
    cv.part(poly([(10, 14), (70, 14), (71, 16), (71, 30), (9, 30), (9, 16)]), c, "std", sep=True)  # encosto
    for x in (12, 40):
        box(cv, x, 16, x + 27, 29, c)
    box(cv, 9, 30, 71, 37, c)  # assento
    box(cv, 11, 30, 39, 33, c)
    box(cv, 41, 30, 69, 33, c)
    box(cv, 5, 22, 11, 38, c)  # braços
    box(cv, 69, 22, 75, 38, c)
    cv.put(rect(6, 22, 10, 22), c[0])
    cv.put(rect(70, 22, 74, 22), c[0])
    for x in (8, 71):
        box(cv, x, 39, x + 1, g, WOOD_D)
    # almofada
    cv.part(poly([(15, 19), (25, 18), (26, 28), (14, 29)]), YEL, "std", sep=True)
    cv.put(Mask([(20, 23)]), YEL[2])
    cv.outline()
    return cv.image()


def tree():
    W, H = 56, 88
    cv = Canvas(W, H)
    g = H - 3
    cv.part(poly([(16, 72), (40, 72), (38, g), (18, g)]), ramp("8a8f98"), "std", sep=True)
    cv.put(rect(16, 72, 40, 73), ramp("8a8f98")[0])
    cv.part(capsule((28, 72), (27, 40), 1.6), WOOD_D)
    cv.part(capsule((27, 50), (20, 40), 0.9), WOOD_D)
    cv.part(capsule((28, 46), (35, 36), 0.9), WOOD_D)
    blobs = [(28, 18, 11), (17, 28, 9), (39, 27, 9), (28, 32, 10), (20, 39, 7), (37, 38, 7)]
    for x, y, r in blobs:
        cv.part(disk(x, y, r), LEAF, "std", sep=True)
    for x, y, r in blobs:
        cv.part(disk(x + r * 0.3, y - r * 0.35, r * 0.45), LEAF2, "flat")
    rng = random.Random(4)
    for _ in range(14):
        x, y, r = blobs[rng.randrange(len(blobs))]
        px = (int(x + rng.uniform(-r, r) * 0.7), int(y + rng.uniform(-r, r) * 0.7))
        cv.put(Mask([px]), LEAF[2])
    cv.outline()
    return cv.image()


def vending(f=0):
    W, H = 48, 80
    cv = Canvas(W, H)
    g = H - 3
    c = ramp("d6453d")
    box(cv, 8, 8, 39, g, c)
    cv.put(rect(9, 8, 38, 8), c[0])
    glass = ramp("2a3448")
    cv.part(rect(11, 12, 30, 58), glass, "flat", sep=True)
    rng = random.Random(9)
    cols = ["f2c94c", "3b82f6", "6abf69", "e46fa8", "f08c38", "eef0ee"]
    for sy in (20, 30, 40, 50):
        cv.put(rect(11, sy + 1, 30, sy + 1), METAL[2])
        for x in range(12, 29, 4):
            cc = ramp(rng.choice(cols))
            cv.part(rect(x, sy - 5, x + 2, sy), cc, "std")
    cv.put(line((13, 13), (13, 22)), ramp("5a6a88")[1])
    box(cv, 32, 14, 37, 20, DARK)
    cv.put(rect(33, 15, 36, 16), ramp("5fe0b0")[1] if f == 0 else ramp("2f8a6a")[1])
    if f == 1:
        cv.put(line((12, 13), (12, 57)), ramp("4a5a78")[1])
        cv.put(Mask([(34, 18), (35, 18)]), ramp("f2c94c")[0])
    for y in (23, 26, 29):
        cv.put(rect(33, y, 36, y), METAL[0])
    box(cv, 12, 62, 30, 68, ramp("2a2f38"))
    cv.put(rect(15, 64, 27, 64), DARK[0])
    cv.outline()
    return cv.image()


# ------------------------------------------------------------------ cenografia por tipo de andar (leva K)

def fridge():
    W, H = 40, 80
    cv = Canvas(W, H)
    g = H - 3
    body = ramp("e9edf1")
    box(cv, 8, 12, 31, g, body)
    cv.put(rect(9, 12, 30, 12), body[0])
    cv.put(rect(9, 34, 30, 34), body[2])  # divisão freezer
    cv.part(rect(27, 18, 28, 29), METAL, "std")
    cv.part(rect(27, 38, 28, 54), METAL, "std")
    # ímãs e bilhete
    cv.put(rect(12, 40, 17, 46), ramp("fff1a6")[1])
    cv.put(rect(13, 42, 16, 42), ramp("8a8f98")[1])
    cv.put(rect(13, 44, 15, 44), ramp("8a8f98")[1])
    cv.part(disk(14.5, 39.5, 0.8), RED, "flat")
    cv.part(disk(20, 24, 1.2), BLUE, "flat")
    cv.part(disk(23, 21, 1.0), YEL, "flat")
    box(cv, 9, g - 1, 30, g, DARK)
    cv.outline()
    return cv.image()


def kitchenette(f=0):
    W, H = 80, 64
    cv = Canvas(W, H)
    g = H - 3
    box(cv, 6, 38, 73, g, WOOD_L)
    box(cv, 5, 36, 74, 37, ramp("d3d8de"))
    cv.put(rect(6, 36, 73, 36), ramp("eef2f5")[1])
    for x0 in (8, 30, 52):
        box(cv, x0, 40, x0 + 19, g - 2, WOOD_L)
        cv.put(rect(x0 + 8, 43, x0 + 11, 43), WOOD_D[1])
    # pia e torneira
    cv.put(rect(46, 36, 62, 36), ramp("9aa3ad")[2])
    cv.part(capsule((56, 35), (56, 29), 0.6), STEEL)
    cv.part(capsule((56, 29), (52, 29), 0.6), STEEL)
    # micro-ondas
    m = ramp("3a3f4b")
    box(cv, 10, 22, 34, 35, m)
    cv.part(rect(12, 24, 26, 33), ramp("1c2129") if f == 0 else ramp("6a5a2c"), "flat", sep=True)
    if f == 1:
        cv.part(ellipse(15, 29, 22, 32), ramp("e2a456"), "std")
    cv.put(rect(28, 24, 32, 25), ramp("5fe0b0")[1] if f == 0 else ramp("f2c94c")[1])
    for y in (27, 29, 31):
        cv.put(rect(28, y, 32, y), METAL[0])
    # garrafa térmica e potes
    box(cv, 38, 27, 41, 35, RED)
    box(cv, 66, 30, 70, 35, ramp("f2c94c"))
    cv.outline()
    return cv.image()


def stove(f=0):
    W, H = 64, 72
    cv = Canvas(W, H)
    g = H - 3
    st = STEEL
    box(cv, 6, 42, 57, g, st)
    cv.put(rect(7, 42, 56, 42), st[0])
    box(cv, 9, 47, 54, g - 3, METAL)
    cv.put(rect(12, 50, 51, 50), DARK[1])
    for x in (14, 24, 34, 44):
        cv.part(disk(x, 45, 1.0), BLACK)
    # panelão e frigideira
    pot = ramp("8a929c")
    box(cv, 12, 30, 30, 41, pot)
    cv.put(rect(13, 30, 29, 30), pot[0])
    box(cv, 10, 32, 11, 33, pot)
    box(cv, 31, 32, 32, 33, pot)
    cv.part(ellipse(36, 38, 52, 41), BLACK)
    cv.part(capsule((52, 39), (58, 37), 0.6), WOOD_D)
    cv.part(ellipse(40, 37, 47, 39), ramp("f2c94c"), "std")
    # fogo
    for k, x in enumerate((15, 19, 23, 27)):
        if (f + k) % 2 == 0:
            cv.put(Mask([(x, 42)]), ramp("3b82f6")[0])
    cv.outline()
    im = cv.image()
    steam(im, 21, 30, f, 4, puffs=4, rise=18)
    return im


def grill(f=0):
    W, H = 72, 72
    cv = Canvas(W, H)
    g = H - 3
    box(cv, 6, 40, 65, g, STEEL)
    cv.put(rect(7, 40, 64, 40), STEEL[0])
    box(cv, 9, 45, 62, g - 3, METAL)
    for x in (12, 28, 44):
        cv.put(rect(x, 49, x + 12, 49), DARK[1])
    # chapa
    box(cv, 6, 36, 65, 39, BLACK)
    cv.put(rect(7, 36, 64, 36), ramp("4a4f5c")[0])
    # hambúrgueres
    for k, x in enumerate((10, 22, 34, 46)):
        cv.part(ellipse(x, 32, x + 8, 35), ramp("6b3a1f"), "std", sep=True)
        if (f + k) % 4 == 0:
            cv.put(Mask([(x + 3, 31)]), ramp("f2c94c")[0])
    # pães em cima da chapa (prateleira)
    box(cv, 52, 18, 66, 19, STEEL)
    for x in (53, 60):
        cv.part(ellipse(x, 13, x + 5, 17), BREAD, "std", sep=True)
    cv.outline()
    im = cv.image()
    for k, x in enumerate((14, 26, 38, 50)):
        steam(im, x, 31, (f + k) % 4, 4, puffs=2, rise=16, col=(196, 200, 206))
    return im


def rack_pallet():
    W, H = 88, 96
    cv = Canvas(W, H)
    g = H - 3
    beam = ramp("e07a2f")
    post = ramp("3b6fb8")
    for x in (8, 78):
        box(cv, x, 10, x + 2, g, post)
        for y in range(14, g - 2, 6):
            cv.put(Mask([(x + 1, y)]), post[3])
    rng = random.Random(21)
    for sy in (36, 64, g - 1):
        box(cv, 6, sy, 82, sy + 2, beam)
        cv.put(rect(7, sy, 81, sy), beam[0])
        # palete
        box(cv, 11, sy - 3, 77, sy - 1, WOOD, "std")
        for x in (13, 42, 71):
            cv.put(rect(x, sy - 2, x + 3, sy - 2), WOOD_D[2])
        x = 12
        while x < 72:
            w = rng.choice([12, 16, 18])
            h = rng.choice([10, 14, 18])
            if x + w > 76:
                break
            c = CARD if rng.random() < 0.7 else ramp("b98a52")
            box(cv, x, sy - 3 - h, x + w, sy - 4, c)
            cv.put(rect(x + 1, sy - 3 - h, x + w - 1, sy - 3 - h), c[0])
            cv.put(rect(x + w // 2 - 1, sy - 3 - h, x + w // 2 + 1, sy - 3 - h + 3), ramp("e8d4a8")[1])
            if rng.random() < 0.5:
                cv.put(rect(x + 2, sy - 8, x + 5, sy - 7), ramp("eef0ee")[1])
            x += w + 2
    box(cv, 6, 8, 82, 9, beam)
    cv.outline()
    return cv.image()


def forklift():
    W, H = 72, 64
    cv = Canvas(W, H)
    g = H - 3
    y = ramp("f2b632")
    # mastro e garfo
    box(cv, 52, 12, 55, g - 4, DARK)
    box(cv, 56, 12, 57, g - 4, BLACK)
    box(cv, 56, g - 5, 70, g - 4, METAL)
    # corpo
    cv.part(poly([(10, 34), (46, 34), (51, 40), (51, g - 6), (10, g - 6)]), y, "std", sep=True)
    box(cv, 8, 30, 20, g - 8, ramp("3a3f4b"))  # contrapeso
    # cabine
    cv.part(capsule((22, 33), (24, 12), 0.6), DARK)
    cv.part(capsule((47, 33), (45, 12), 0.6), DARK)
    box(cv, 22, 11, 47, 12, DARK)
    box(cv, 28, 26, 38, 33, ramp("2a2f38"))  # banco
    cv.part(capsule((44, 28), (40, 22), 0.8), BLACK)  # volante
    # faixa e giroflex
    cv.put(rect(12, 44, 49, 45), BLACK[1])
    for x in range(12, 49, 4):
        cv.put(rect(x, 44, x + 1, 45), y[1])
    cv.part(disk(34, 9, 1.4), ramp("f97316"))
    for wx, r in ((18, 6), (44, 5)):
        cv.part(disk(wx, g - 4, r), BLACK)
        cv.part(disk(wx, g - 4, 2), METAL)
    cv.outline()
    return cv.image()


def tires():
    W, H = 36, 48
    cv = Canvas(W, H)
    g = H - 3
    for k in range(4):
        yy = g - 2 - k * 8
        cv.part(ellipse(6, yy - 7, 29, yy), ramp("2a2d33"), "std", sep=True)
        cv.put(rect(9, yy - 4, 26, yy - 4), ramp("3e434c")[1])
        cv.put(rect(14, yy - 3, 21, yy - 3), ramp("15171b")[1])
    cv.outline()
    return cv.image()


def toolbox():
    W, H = 40, 56
    cv = Canvas(W, H)
    g = H - 3
    r = ramp("d4372c")
    box(cv, 7, 14, 32, g - 2, r)
    cv.put(rect(8, 14, 31, 14), r[0])
    for y in range(18, g - 4, 7):
        box(cv, 9, y, 30, y + 5, r)
        cv.put(rect(15, y + 2, 24, y + 2), STEEL[1])
    box(cv, 7, g - 1, 9, g, BLACK)
    box(cv, 30, g - 1, 32, g, BLACK)
    # ferramentas em cima
    cv.part(capsule((10, 13), (20, 10), 0.6), METAL)
    cv.part(capsule((22, 13), (30, 12), 0.7), ramp("f2c94c"))
    cv.outline()
    return cv.image()


def car_lift():
    W, H = 128, 80
    cv = Canvas(W, H)
    g = H - 3
    # colunas do elevador
    for x in (10, 112):
        box(cv, x, 10, x + 5, g, ramp("d4372c"))
        cv.put(rect(x + 1, 10, x + 1, g - 1), ramp("d4372c")[0])
    box(cv, 8, g - 1, 118, g, DARK)
    # braços
    box(cv, 14, 44, 113, 45, ramp("3a3f4b"))
    # carro erguido
    car = ramp("3b82f6")
    cv.part(poly([(18, 34), (34, 33), (46, 22), (82, 22), (96, 33), (110, 35), (110, 43), (18, 43)]), car, "std", sep=True)
    cv.part(poly([(48, 24), (63, 24), (63, 32), (40, 32)]), ramp("bfe1f5"), "flat")
    cv.part(poly([(66, 24), (80, 24), (90, 32), (66, 32)]), ramp("bfe1f5"), "flat")
    cv.put(rect(20, 38, 108, 38), car[2])
    for wx in (36, 92):
        cv.part(disk(wx, 44, 6), BLACK)
        cv.part(disk(wx, 44, 2.5), METAL)
    cv.part(rect(107, 36, 109, 37), YEL, "flat")
    # gota de óleo pingando
    cv.put(Mask([(70, 50), (70, 51)]), ramp("2a2d33")[1])
    cv.outline()
    return cv.image()


def bathtub(f=0):
    W, H = 72, 56
    cv = Canvas(W, H)
    g = H - 3
    tub = ramp("eef4f7")
    cv.part(poly([(8, 28), (64, 28), (62, g - 4), (10, g - 4)]), tub, "std", sep=True)
    cv.put(rect(8, 28, 64, 29), tub[0])
    for x in (12, 58):
        box(cv, x, g - 3, x + 2, g, METAL)
    # cachorro na espuma
    dog = ramp("c89055")
    cv.part(ellipse(28, 16, 42, 28), dog, "std", sep=True)
    cv.part(ellipse(24, 18, 30, 26), ramp("9a6a3a"), "std", sep=True)  # orelha
    cv.put(Mask([(35, 21), (39, 21)]), INK)
    cv.part(ellipse(37, 23, 43, 27), ramp("e8c9a0"), "std")
    cv.put(Mask([(41, 24)]), INK)
    # espuma
    rng = random.Random(30 + f)
    for k in range(14):
        x = 11 + k * 4 + rng.randrange(-1, 2)
        cv.part(disk(x, 27 + rng.randrange(-1, 2), 2.2), ramp("ffffff"), "std")
    # chuveirinho
    cv.part(capsule((62, 28), (66, 12), 0.7), STEEL)
    cv.part(capsule((66, 12), (58, 10), 0.9), STEEL)
    cv.outline()
    im = cv.image()
    px = im.load()
    for k in range(3):
        t = ((f + k * 1.4) % 4) / 4
        yy = int(24 - t * 16)
        xx = 20 + k * 14 + int(math.sin(t * 6) * 2)
        for q in ((xx, yy), (xx + 1, yy), (xx, yy - 1), (xx + 1, yy - 1)):
            if px[q][3] == 0:
                px[q] = (220, 238, 255, 210)
        px[(xx + 1, yy - 1)] = (255, 255, 255, 255)
    return im


def cat(f=0):
    W, H = 28, 28
    cv = Canvas(W, H)
    g = H - 3
    c = ramp("8a8f98") if False else ramp("e0923a")
    cv.part(ellipse(7, 12, 19, g), c, "std", sep=True)  # corpo sentado
    cv.part(ellipse(8, 5, 17, 13), c, "std", sep=True)  # cabeça
    cv.part(poly([(8, 7), (9, 2), (12, 6)]), c, "std")
    cv.part(poly([(13, 6), (16, 2), (17, 7)]), c, "std")
    blink = f == 2
    if not blink:
        cv.put(Mask([(10, 9), (15, 9)]), ramp("2f7a46")[1])
    else:
        cv.put(Mask([(10, 9), (11, 9), (14, 9), (15, 9)]), c[3])
    cv.put(Mask([(12, 11), (13, 11)]), ramp("e88a9a")[1])
    for x in (9, 12, 15):
        cv.put(Mask([(x, 15 + (x % 2))]), c[2])
    # rabo que balança
    tip = [(24, 12), (25, 14), (24, 16), (23, 14)][f % 4]
    cv.part(capsule((18, g - 1), (22, g - 4), 1.0), c)
    cv.part(capsule((22, g - 4), tip, 1.0), c)
    cv.outline()
    return cv.image()


def treadmill(f=0):
    W, H = 72, 64
    cv = Canvas(W, H)
    g = H - 3
    d = ramp("2f343e")
    cv.part(poly([(6, g - 8), (60, g - 12), (62, g - 8), (62, g - 4), (6, g - 3)]), d, "std", sep=True)
    # esteira com faixas andando
    for x in range(8, 60, 4):
        xx = x + (f % 4)
        if xx < 60:
            cv.put(Mask([(xx, g - 8 - (xx - 6) // 14)]), ramp("4a5060")[0])
    box(cv, 56, 20, 58, g - 8, METAL)
    box(cv, 48, 18, 62, 22, d)
    cv.put(rect(50, 19, 56, 20), ramp("5fe08a")[1] if f % 2 == 0 else ramp("3fb06a")[1])
    cv.part(capsule((57, 24), (46, 26), 0.6), METAL)
    box(cv, 6, g - 2, 62, g, BLACK)
    cv.outline()
    return cv.image()


def dumbbells():
    W, H = 56, 44
    cv = Canvas(W, H)
    g = H - 3
    box(cv, 6, 16, 49, 18, DARK)
    box(cv, 6, 28, 49, 30, DARK)
    for x in (7, 47):
        box(cv, x, 16, x + 1, g, DARK)
    cols = ["e05a4f", "f2c94c", "3b82f6", "4caf6a", "8b5cf6"]
    for row, y in enumerate((14, 26)):
        for k in range(5):
            x = 10 + k * 8
            c = ramp(cols[(k + row) % 5])
            cv.part(rect(x, y - 3, x + 1, y), c, "std")
            cv.part(rect(x + 4, y - 3, x + 5, y), c, "std")
            cv.put(rect(x + 2, y - 2, x + 3, y - 2), METAL[1])
    cv.outline()
    return cv.image()


def mannequin():
    W, H = 32, 80
    cv = Canvas(W, H)
    g = H - 3
    skin = ramp("e9dfd2")
    cv.part(disk(16, 9, 4), skin, "std", sep=True)
    cv.part(rect(15, 13, 17, 15), skin)
    cv.part(poly([(9, 16), (23, 16), (24, 30), (21, 44), (11, 44), (8, 30)]), ramp("d946ef"), "std", sep=True)  # vestido
    cv.part(poly([(10, 44), (22, 44), (25, 56), (7, 56)]), ramp("a21caf"), "std", sep=True)
    cv.put(rect(10, 22, 22, 22), ramp("f0abfc")[1])
    cv.part(rect(15, 57, 16, g - 2), METAL)
    cv.part(ellipse(9, g - 2, 22, g), DARK)
    cv.outline()
    return cv.image()


def clothes_rack():
    W, H = 72, 72
    cv = Canvas(W, H)
    g = H - 3
    box(cv, 8, 12, 63, 13, STEEL)
    for x in (8, 62):
        box(cv, x, 12, x + 1, g - 2, STEEL)
        box(cv, x - 3, g - 1, x + 4, g, DARK)
    cols = ["f472b6", "60a5fa", "fbbf24", "34d399", "e11d48", "eef0ee", "a78bfa"]
    for k in range(7):
        x = 11 + k * 7
        c = ramp(cols[k])
        cv.put(Mask([(x + 3, 14), (x + 3, 15)]), METAL[2])
        cv.part(poly([(x, 17), (x + 6, 17), (x + 7, 40 + (k % 3) * 4), (x - 1, 40 + (k % 3) * 4)]), c, "std", sep=True)
        cv.put(rect(x + 2, 17, x + 4, 18), c[2])
    cv.outline()
    return cv.image()


def atm(f=0):
    W, H = 36, 72
    cv = Canvas(W, H)
    g = H - 3
    b = ramp("5b21b6")
    box(cv, 7, 10, 28, g, ramp("4b5563"))
    box(cv, 7, 10, 28, 16, b)
    cv.put(rect(10, 12, 25, 13), ramp("e9d5ff")[1])
    box(cv, 10, 20, 25, 31, BLACK)
    cv.part(rect(11, 21, 24, 30), ramp("38bdf8") if f == 0 else ramp("22a3e0"), "flat")
    cv.put(rect(13, 23, 21, 23), ramp("eef0ee")[1])
    cv.put(rect(13, 26, 18, 26), ramp("eef0ee")[1])
    for y in range(34, 42, 3):
        for x in range(12, 22, 3):
            cv.put(rect(x, y, x + 1, y + 1), STEEL[1])
    cv.put(rect(23, 35, 25, 36), ramp("5fe08a")[1] if f == 0 else ramp("2f7a46")[1])
    box(cv, 11, 45, 24, 47, BLACK)
    cv.outline()
    return cv.image()


def safe():
    W, H = 44, 56
    cv = Canvas(W, H)
    g = H - 3
    s = ramp("4b5563")
    box(cv, 6, 14, 37, g - 2, s)
    cv.put(rect(7, 14, 36, 14), s[0])
    box(cv, 9, 17, 34, g - 5, s)
    cv.part(disk(22, 31, 5), STEEL)
    cv.part(disk(22, 31, 2), DARK)
    for a in range(0, 360, 45):
        cv.put(Mask([(int(22 + 4 * math.cos(math.radians(a))), int(31 + 4 * math.sin(math.radians(a))))]), DARK[1])
    cv.part(capsule((29, 40), (33, 40), 0.8), ramp("f2c94c"))
    box(cv, 7, g - 1, 10, g, BLACK)
    box(cv, 33, g - 1, 36, g, BLACK)
    cv.outline()
    return cv.image()


def luggage():
    W, H = 44, 72
    cv = Canvas(W, H)
    g = H - 3
    gold = ramp("d4a537")
    box(cv, 6, g - 4, 37, g - 2, gold)
    cv.part(capsule((8, g - 4), (8, 10), 0.8), gold)
    cv.part(capsule((35, g - 4), (35, 10), 0.8), gold)
    cv.part(capsule((8, 10), (21, 4), 0.8), gold)
    cv.part(capsule((35, 10), (22, 4), 0.8), gold)
    box(cv, 11, 42, 31, g - 5, ramp("7b2d3b"))
    box(cv, 13, 26, 29, 41, ramp("2563eb"))
    box(cv, 15, 15, 26, 25, ramp("16a34a"))
    for y, c in ((44, "f2c94c"), (30, "eef0ee")):
        cv.put(rect(18, y, 22, y), ramp(c)[1])
    for wx in (9, 34):
        cv.part(disk(wx, g - 0.5, 1.6), BLACK)
    cv.outline()
    return cv.image()


def pingpong():
    W, H = 96, 48
    cv = Canvas(W, H)
    g = H - 3
    t = ramp("1f7a4d")
    box(cv, 6, 26, 89, 28, t)
    cv.put(rect(7, 26, 88, 26), ramp("eef0ee")[1])
    cv.put(rect(47, 27, 48, 27), ramp("eef0ee")[1])
    box(cv, 46, 19, 49, 25, ramp("eef0ee"), "flat")
    for x in (10, 84):
        box(cv, x, 29, x + 1, g, DARK)
    cv.part(ellipse(14, 20, 19, 24), RED)
    cv.part(capsule((19, 23), (22, 25), 0.6), WOOD)
    cv.part(disk(60, 14, 1.0), ramp("ffffff"), "flat")
    cv.outline()
    return cv.image()


def arcade(f=0):
    W, H = 40, 80
    cv = Canvas(W, H)
    g = H - 3
    b = ramp("7c3aed")
    cv.part(poly([(8, 8), (31, 8), (31, g), (8, g)]), b, "std", sep=True)
    box(cv, 9, 9, 30, 14, ramp("f2c94c"))
    cv.put(rect(12, 11, 27, 12), ramp("e46fa8")[1])
    box(cv, 10, 17, 29, 34, BLACK)
    scr = ["1e3a8a", "312e81", "1e3a8a", "3b0764"][f % 4]
    cv.part(rect(11, 18, 28, 33), ramp(scr), "flat")
    # navinha e inimigos
    cv.put(rect(18 + (f % 3), 30, 20 + (f % 3), 31), ramp("5fe08a")[0])
    for k in range(3):
        cv.put(rect(13 + k * 5, 20 + (f % 2), 14 + k * 5, 21 + (f % 2)), ramp("f472b6")[0])
    cv.put(Mask([(19 + (f % 3), 26 - f)]), ramp("fde047")[0])
    box(cv, 8, 36, 31, 41, ramp("2a2f38"))
    cv.part(disk(14, 38, 1.2), RED)
    cv.part(disk(22, 38, 1.0), YEL)
    cv.part(disk(26, 38, 1.0), BLUE)
    cv.outline()
    return cv.image()


def globe():
    W, H = 32, 56
    cv = Canvas(W, H)
    g = H - 3
    sea = ramp("3b82f6")
    land = ramp("4caf6a")
    cv.part(disk(16, 18, 9), sea, "std", sep=True)
    cv.part(poly([(10, 12), (15, 11), (16, 16), (12, 19), (9, 16)]), land, "std")
    cv.part(poly([(18, 18), (23, 15), (24, 22), (19, 25)]), land, "std")
    cv.put(line((7, 18), (25, 18)), sea[2])
    cv.part(capsule((6, 22), (10, 30), 0.6), ramp("d4a537"))
    cv.part(capsule((26, 14), (24, 9), 0.6), ramp("d4a537"))
    cv.part(rect(15, 28, 16, g - 3), WOOD_D)
    cv.part(ellipse(9, g - 3, 22, g), WOOD)
    cv.outline()
    return cv.image()


def bell_counter():
    """Balcão de recepção do hotel com sino e chaves."""
    W, H = 96, 56
    cv = Canvas(W, H)
    g = H - 3
    wd = ramp("7b4a2c")
    box(cv, 6, 30, 89, g, wd)
    cv.put(rect(7, 30, 88, 30), WOOD_L[0])
    for x in range(12, 88, 12):
        cv.put(line((x, 33), (x, g - 2)), wd[2])
    box(cv, 4, 27, 91, 29, ramp("d4a537"))
    # sino
    cv.part(ellipse(70, 21, 78, 27), ramp("e8c45a"), "std", sep=True)
    cv.put(Mask([(74, 20)]), ramp("e8c45a")[2])
    box(cv, 68, 26, 80, 26, ramp("8a6a2a"))
    # livro de registros
    box(cv, 20, 24, 34, 26, ramp("2563eb"))
    cv.put(rect(21, 24, 33, 24), WHITE[1])
    cv.outline()
    return cv.image()


PROPS = {
    "desk0": lambda: desk(0), "desk1": lambda: desk(1), "desk2": lambda: desk(2), "chair": chair,
    "counter": counter, "meeting": meeting, "oven": oven, "plant_big": lambda f=0: plant(True, f),
    "plant_mid": lambda f=0: plant(False, f), "printer": printer, "server": server, "cabinet": cabinet,
    "coffee": coffee, "cooler": cooler, "boxes": boxes, "bread": bread, "shelf": shelf, "sofa": sofa,
    "tree": tree, "vending": vending,
    # leva K: cenografia por tipo de andar e objeto único por empresa
    "fridge": fridge, "kitchenette": kitchenette, "stove": stove, "grill": grill, "rack_pallet": rack_pallet,
    "forklift": forklift, "tires": tires, "toolbox": toolbox, "car_lift": car_lift, "bathtub": bathtub,
    "cat": cat, "treadmill": treadmill, "dumbbells": dumbbells, "mannequin": mannequin,
    "clothes_rack": clothes_rack, "atm": atm, "safe": safe, "luggage": luggage, "pingpong": pingpong,
    "arcade": arcade, "globe": globe, "bell_counter": bell_counter,
}

# quadros por prop animado (folha em tira: quadros lado a lado). O office.gd lê sprites/props.json.
ANIM = {
    "plant_big": 4, "plant_mid": 4, "printer": 6, "coffee": 4, "cooler": 4, "oven": 4, "vending": 2,
    "server": 4, "kitchenette": 2, "stove": 4, "grill": 4, "bathtub": 4, "cat": 4, "treadmill": 4,
    "atm": 2, "arcade": 4,
}
SWAY = {"plant_big": 54, "plant_mid": 57}  # linha da boca do vaso: acima dela a planta balança


def render(name):
    fn = PROPS[name]
    n = ANIM.get(name, 1)
    if n == 1:
        return fn()
    if name in SWAY:
        base = fn()
        frames = [sway(base, SWAY[name], f, n) for f in range(n)]
    else:
        frames = [fn(f) for f in range(n)]
    w, h = frames[0].size
    strip = Image.new("RGBA", (w * n, h), (0, 0, 0, 0))
    for k, im in enumerate(frames):
        strip.paste(im, (k * w, 0))
    return strip


def main():
    out = os.path.join(ROOT, "sprites")
    for a in sys.argv[1:]:
        if a.startswith("--out="):
            out = a[6:]
    os.makedirs(out, exist_ok=True)
    for name in PROPS:
        render(name).save(os.path.join(out, "prop_%s.png" % name))
    with open(os.path.join(out, "props.json"), "w") as fh:
        json.dump(ANIM, fh, indent=1, sort_keys=True)
    print("ok", len(PROPS), "animados", len(ANIM))


if __name__ == "__main__":
    main()
