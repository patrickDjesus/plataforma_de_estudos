"""Móveis e objetos em pixel, no mesmo traço dos bonecos (3 tons + contorno seletivo).

Uso: python3 -I tools/gen_props.py [--out=sprites]
Cada prop mantém o tamanho antigo; a base (chão) fica na linha h-3, como o office.gd espera.
"""
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pixkit import Canvas, Mask, capsule, disk, ellipse, line, mix, poly, ramp, rect  # noqa: E402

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


def oven():
    W, H = 56, 72
    cv = Canvas(W, H)
    g = H - 3
    box(cv, 7, 10, 48, g - 3, STEEL)
    cv.put(rect(8, 10, 47, 10), STEEL[0])
    for y0 in (14, 37):
        box(cv, 10, y0, 45, y0 + 19, METAL)
        cv.part(rect(14, y0 + 4, 41, y0 + 15), ramp("f08c38"), "flat", sep=True)
        cv.put(rect(15, y0 + 5, 40, y0 + 6), ramp("f8c470")[1])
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


def plant(big):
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


def printer():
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
    cv.part(disk(31, 17, 1.0), GREEN)
    cv.put(rect(26, 16, 29, 17), ramp("5fb8f5")[2])
    cv.outline()
    return cv.image()


def server():
    W, H = 44, 80
    cv = Canvas(W, H)
    g = H - 3
    box(cv, 8, 8, 35, g, BLACK)
    cv.put(rect(9, 8, 34, 8), DARK[0])
    rng = random.Random(7)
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


def coffee():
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
    cv.outline()
    return cv.image()


def cooler():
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


def vending():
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
    cv.put(rect(33, 15, 36, 16), ramp("5fe0b0")[1])
    for y in (23, 26, 29):
        cv.put(rect(33, y, 36, y), METAL[0])
    box(cv, 12, 62, 30, 68, ramp("2a2f38"))
    cv.put(rect(15, 64, 27, 64), DARK[0])
    cv.outline()
    return cv.image()


PROPS = {
    "desk0": lambda: desk(0), "desk1": lambda: desk(1), "desk2": lambda: desk(2), "chair": chair,
    "counter": counter, "meeting": meeting, "oven": oven, "plant_big": lambda: plant(True),
    "plant_mid": lambda: plant(False), "printer": printer, "server": server, "cabinet": cabinet,
    "coffee": coffee, "cooler": cooler, "boxes": boxes, "bread": bread, "shelf": shelf, "sofa": sofa,
    "tree": tree, "vending": vending,
}


def main():
    out = os.path.join(ROOT, "sprites")
    for a in sys.argv[1:]:
        if a.startswith("--out="):
            out = a[6:]
    os.makedirs(out, exist_ok=True)
    for name, fn in PROPS.items():
        fn().save(os.path.join(out, "prop_%s.png" % name))
    print("ok", len(PROPS))


if __name__ == "__main__":
    main()
