"""Transforma os quadros 4x do render_sprites.gd em pixel art e monta as folhas.
Uso: python3 -I tools/pixelize.py <pasta dos quadros> <pasta de saída>
Saída: <id>.png (folha: uma linha por animação) e sheets.json (tamanho da célula e quadros por animação)."""
import json, os, sys, re
from collections import defaultdict
from PIL import Image

SS = 4
ANIMS = ['walk', 'idle', 'talk', 'wave', 'type', 'sit', 'run']


def reduce(im):
    im = im.convert('RGBA')
    w, h = im.size
    small = im.resize((w // SS, h // SS), Image.BOX)
    px = small.load()
    for y in range(small.height):
        for x in range(small.width):
            r, g, b, a = px[x, y]
            if a < 110:
                px[x, y] = (0, 0, 0, 0)
            else:
                k = 255.0 / a
                px[x, y] = (min(255, int(r * k)), min(255, int(g * k)), min(255, int(b * k)), 255)
    return small


def quantize(frames, colors):
    """Mesma paleta para todos os quadros (não pisca)."""
    W = sum(f.width for f in frames)
    H = max(f.height for f in frames)
    strip = Image.new('RGBA', (W, H))
    xs = []
    x = 0
    for f in frames:
        strip.paste(f, (x, 0))
        xs.append(x)
        x += f.width
    rgb = Image.new('RGB', strip.size, (255, 0, 255))
    rgb.paste(strip, mask=strip.split()[3])
    q = rgb.quantize(colors=colors + 1, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).convert('RGB')
    out = []
    for f, x in zip(frames, xs):
        part = q.crop((x, 0, x + f.width, f.height)).convert('RGBA')
        part.putalpha(f.split()[3])
        out.append(part)
    return out


def outline(im):
    w, h = im.size
    src = im.load()
    res = im.copy()
    px = res.load()
    for y in range(h):
        for x in range(w):
            if src[x, y][3]:
                continue
            best = None
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                nx, ny = x + dx, y + dy
                if 0 <= nx < w and 0 <= ny < h and src[nx, ny][3]:
                    c = src[nx, ny]
                    if best is None or sum(c[:3]) < sum(best[:3]):
                        best = c
            if best:
                px[x, y] = (int(best[0] * 0.28 + 10), int(best[1] * 0.28 + 8), int(best[2] * 0.28 + 14), 255)
    return res


def main(src, dst):
    os.makedirs(dst, exist_ok=True)
    groups = defaultdict(lambda: defaultdict(dict))
    for f in os.listdir(src):
        m = re.match(r'(.+?)__([a-z_]+?)_?(\d+)?\.png$', f)
        if not m:
            continue
        gid, anim, idx = m.group(1), m.group(2), int(m.group(3) or 0)
        groups[gid][anim][idx] = os.path.join(src, f)
    meta = {}
    if os.path.exists(os.path.join(dst, 'sheets.json')):
        meta = json.load(open(os.path.join(dst, 'sheets.json')))
    for gid, anims in groups.items():
        if gid == 'prop':
            for name, d in anims.items():
                for idx, path in d.items():
                    fr = reduce(Image.open(path))
                    fr = quantize([fr], 28)[0]
                    suffix = str(idx) if len(d) > 1 or name in ('desk',) else ''
                    outline(fr).save(os.path.join(dst, 'prop_' + name + suffix + '.png'))
            continue
        rows = []
        info = {}
        for an in ANIMS:
            if an not in anims:
                continue
            frames = [reduce(Image.open(anims[an][i])) for i in sorted(anims[an])]
            rows.append((an, frames))
        allf = [f for _, fs in rows for f in fs]
        allq = quantize(allf, 30)
        k = 0
        cw = max(f.width for f in allf)
        ch = max(f.height for f in allf)
        sheet = Image.new('RGBA', (cw * 8, ch * len(rows)))
        for r, (an, fs) in enumerate(rows):
            for i in range(len(fs)):
                fr = outline(allq[k])
                k += 1
                sheet.paste(fr, (i * cw, r * ch))
            info[an] = {'row': r, 'n': len(fs), 'w': fs[0].width, 'h': fs[0].height}
        sheet.save(os.path.join(dst, gid + '.png'))
        meta[gid] = {'cw': cw, 'ch': ch, 'anims': info}
    with open(os.path.join(dst, 'sheets.json'), 'w') as f:
        json.dump(meta, f, indent=1)
    print(len(meta), 'folhas')


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
