"""Gera as texturas das pessoas (cabelo, pele, camisa, calça, detalhe) a partir da skin-c da Kenney.
Uso: python3 -I tools/variants.py   (grava art/people/<id>.png e art/people/variants.json)"""
import json, os, sys
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'art', 'skin-c.png')
OUT = os.path.join(ROOT, 'art', 'people')

def hx(s):
    s = s.lstrip('#')
    return tuple(int(s[i:i + 2], 16) for i in (0, 2, 4))

SKIN = {'clara': '#f6c7a6', 'media': '#e8a47c', 'morena': '#c27d55', 'parda': '#9c5f3c', 'negra': '#6b3e26'}
HAIR = {'preto': '#17110f', 'castanho': '#3d2516', 'claro': '#7a4f2c', 'loiro': '#d2a95c', 'grisalho': '#9a9ea6', 'ruivo': '#8e3a1f', 'azul': '#2c4a8c'}

# id: (modelo, pele, cabelo, camisa, calça, detalhe)
PEOPLE = {
    'player':  ('large',    'morena',  'preto',    '#2f6fd6', '#2a3142', '#f4c542'),
    'lucia':   ('feminine', 'media',   'grisalho', '#fbf7ef', '#6b4b3a', '#e0893a'),
    'jorge':   ('large',    'parda',   'preto',    '#f4f1ea', '#3b3b3b', '#d9a441'),
    'carla':   ('feminine', 'clara',   'ruivo',    '#e57aa0', '#2c3550', '#ffffff'),
    'bia':     ('feminine', 'morena',  'preto',    '#7b5cc4', '#23262e', '#f1d36b'),
    'caio':    ('large',    'clara',   'castanho', '#9cc6ee', '#2b3a5c', '#1f4e8c'),
    'duda':    ('feminine', 'negra',   'preto',    '#2fb38a', '#ece3cf', '#ffffff'),
    'rafa':    ('large',    'media',   'loiro',    '#3d4552', '#5c6e8a', '#38bdf8'),
    'leo':     ('large',    'parda',   'castanho', '#f08a3c', '#273042', '#ffffff'),
    'helena':  ('feminine', 'clara',   'castanho', '#1f2a3d', '#1f2a3d', '#34d399'),
    'marcos':  ('large',    'negra',   'preto',    '#5b6bd6', '#2a2d36', '#c7d2fe'),
    'julia':   ('feminine', 'media',   'loiro',    '#f3b6c8', '#3a4a6b', '#be185d'),
    'pedro':   ('large',    'clara',   'ruivo',    '#f2c94c', '#3a4a6b', '#1f2937'),
    'kenji':   ('large',    'media',   'grisalho', '#2b2f38', '#2b2f38', '#b91c1c'),
    'priya':   ('feminine', 'parda',   'preto',    '#14b8a6', '#2a2d36', '#fde68a'),
}
SHIRTS = ['#ffffff', '#a9cfee', '#2c3e66', '#7d9a6b', '#c94f4f', '#e6b84a', '#6f5aa8', '#3f8f8a', '#e79bb3', '#8b9099', '#f0e6d2', '#26282c', '#e07a3f', '#4c78c8']
PANTS = ['#202020', '#2c3550', '#6b5a45', '#c8b48a', '#3a3f47', '#1e3a5f', '#4a3a30']
ACC = ['#ef4444', '#f59e0b', '#10b981', '#3b82f6', '#ffffff', '#111827', '#a855f7']

def extras(n):
    import random
    r = random.Random(7)
    out = {}
    skins, hairs = list(SKIN), [h for h in HAIR if h != 'azul']
    for i in range(n):
        out['x%02d' % i] = ('feminine' if i % 2 else 'large', r.choice(skins), r.choice(hairs), r.choice(SHIRTS), r.choice(PANTS), r.choice(ACC))
    return out

BASE_SKIN = hx('#f58c6a')
BASE_HAIR = hx('#220f0f')

def recolor(src, skin, hair, shirt, pants, acc):
    im = src.copy()
    px = im.load()
    w, h = im.size
    cache = {}
    for y in range(h):
        for x in range(w):
            p = px[x, y]
            legs = x >= 0.6 * w and y >= 0.8 * h
            q = cache.get((p, legs))
            if q is None:
                q = classify(p, skin, hair, shirt, pants, acc, legs)
                cache[(p, legs)] = q
            px[x, y] = q
    return im

def mul(c, k):
    return tuple(max(0, min(255, int(round(v * k)))) for v in c)

def classify(p, skin, hair, shirt, pants, acc, legs=False):
    r, g, b = p[:3]
    a = p[3] if len(p) > 3 else 255
    mx, mn = max(r, g, b), min(r, g, b)
    sat = (mx - mn) / mx if mx else 0
    # pele: laranja-rosado claro
    if r > 170 and r - g > 40 and g > 90 and sat > 0.25 and r - b > 60:
        k = (r + g + b) / sum(BASE_SKIN)
        return mul(skin, k) + (a,)
    # verde do detalhe
    if g > r + 40 and g > 90:
        k = mx / 159.0
        return mul(acc, k) + (a,)
    # cabelo: escuro e avermelhado
    if mx < 90 and r > b + 6:
        k = (r + g + b + 6) / (sum(BASE_HAIR) + 6)
        return mul(hair, min(2.2, k)) + (a,)
    # sapato/cinto: escuro neutro
    if mx < 110 and sat < 0.25:
        k = (mx + 10) / (32 + 10)
        return mul(mul(pants, 0.45), min(2.0, k)) + (a,)
    # claro neutro: calça (região das pernas) ou camisa
    if sat < 0.2 and mx > 140:
        k = mx / 255.0
        return mul(pants if legs else shirt, k) + (a,)
    return p if len(p) == 4 else p + (a,)

def main():
    os.makedirs(OUT, exist_ok=True)
    src = Image.open(SRC).convert('RGBA').resize((512, 512), Image.NEAREST)
    allp = dict(PEOPLE)
    allp.update(extras(int(sys.argv[1]) if len(sys.argv) > 1 else 24))
    meta = {}
    for pid, (model, sk, hr, sh, pa, ac) in allp.items():
        im = recolor(src, hx(SKIN[sk]), hx(HAIR[hr]), hx(sh), hx(pa), hx(ac))
        im.save(os.path.join(OUT, pid + '.png'))
        meta[pid] = {'model': model}
    with open(os.path.join(OUT, 'variants.json'), 'w') as f:
        json.dump(meta, f, indent=1)
    print(len(meta), 'variantes')

if __name__ == '__main__':
    main()
