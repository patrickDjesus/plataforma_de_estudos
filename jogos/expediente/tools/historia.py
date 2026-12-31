"""Histórias do Expediente (leva G): monta data/historia/<empresa>.json e valida tudo.

Uso:  python3 tools/historia.py            (todas)
      python3 tools/historia.py padaria    (uma)

O conteúdo das temporadas fica em tools/historia_dados.py (uma função por empresa).
Para cada capítulo, aplica os patches (do 1º até ele) numa cópia do banco e confere:
- cada `sol` roda e devolve linhas; pedido `write` passa nas mesmas regras do valida.py (empate, LIMIT...);
- pedido `clue`: o resultado da `sol` tem todos os valores de `find` em no máximo `max_rows` linhas;
- a `trap` (a pegadinha, um erro comum) roda e MUDA o resultado: no `write` dá outro resultado; no `clue`
  não passa na conferência;
- o nível do pedido cabe na empresa; quem pede é da empresa; pedido em até 2 frases;
- os pedidos normais da empresa continuam válidos com os patches (sem empate novo etc.);
- toda escolha tem 2 ou 3 opções e cada final dá para alcançar por algum caminho.
"""
import contextlib, io, itertools, json, os, re, sqlite3, sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import valida as V  # noqa: E402
import historia_dados as D  # noqa: E402

HIST = os.path.join(V.DATA, 'historia')
ACC = 'áàâãäéèêëíìîïóòôõöúùûüçñ'
PLAIN = 'aaaaaeeeeiiiiooooouuuucn'


# ---------------------------------------------------------------- mesma régua do jogo (scripts/story.gd)

def fold(t):
    t = str(t).strip().lower()
    return ''.join(PLAIN[ACC.index(ch)] if ch in ACC else ch for ch in t)


def as_num(v):
    if isinstance(v, bool):
        return None
    if isinstance(v, (int, float)):
        return float(v)
    try:
        return float(str(v).strip())
    except ValueError:
        return None


def key_match(v, k):
    """Uma célula bate com um valor-chave? Número: diferença até 0,01. Texto: igual (sem acento/caixa) ou,
    se a chave tem 4+ letras, a célula contém a chave."""
    if v is None:
        return False
    if isinstance(k, (int, float)) and not isinstance(k, bool):
        n = as_num(v)
        return n is not None and abs(n - float(k)) <= 0.0101
    a, b = fold(v), fold(k)
    return a == b or (len(b) >= 4 and b in a)


def clue_check(rows, find, max_rows, need=None):
    need = len(find) if need is None else need
    found = [k for k in find if any(key_match(v, k) for r in rows for v in r)]
    too_many = len(rows) > max_rows
    return {'ok': (not too_many) and len(found) >= need and len(rows) > 0, 'found': len(found),
            'total': len(find), 'too_many': too_many}


# ---------------------------------------------------------------- validação

def run(db, s):
    return V.run(db, s)


def sentences(msg):
    return len([p for p in re.split(r'(?<=[.!?])\s+', msg.strip()) if p])


def words(t):
    return len(str(t).split())


def company_meta(cid):
    for e in json.load(open(os.path.join(V.DATA, 'empresas.json'))):
        if e['id'] == cid:
            return e
    raise KeyError(cid)


def normal_tasks(cid):
    out = []
    for t in json.load(open(os.path.join(V.DATA, cid + '.json'))):
        x = dict(t)
        x['from_'] = x.pop('from')
        x.pop('ordered', None)
        x.pop('order_keys', None)
        out.append(x)
    return out


def quiet_validate(name, setup, tasks):
    buf = io.StringIO()
    with contextlib.redirect_stdout(buf):
        bad = V.validate(name, setup, tasks, write=False)
    lines = [ln for ln in buf.getvalue().splitlines() if ln.startswith('  ')]
    return bad, lines


def final_of(story, flags):
    for f in story['finals']:
        if all(flags.get(k, False) == v for k, v in f.get('if', {}).items()):
            return f['id']
    return None


def check_story(cid, story):
    meta = company_meta(cid)
    max_lvl = int(meta.get('max_lvl', 5))
    people = {p['id'] for p in meta['people']}
    base = open(os.path.join(V.DATA, cid + '.sql')).read()
    bad = 0

    def err(where, msg):
        nonlocal bad
        print(f'  [{cid}/{where}] {msg}')
        bad += 1

    norm_tasks = normal_tasks(cid)
    base_bad, _ = quiet_validate(cid, base, norm_tasks)
    patches = []
    ids = set()
    for ci, ch in enumerate(story['chapters']):
        patches.append(ch.get('patch', ''))
        setup = base + '\n' + '\n'.join(p for p in patches if p)
        db = sqlite3.connect(':memory:')
        try:
            db.executescript(setup)
        except Exception as e:
            err(ch['id'], f'PATCH QUEBRADO: {e}')
            continue
        for fld in ('id', 'title', 'recap', 'teaser', 'open', 'tasks'):
            if not ch.get(fld):
                err(ch['id'], f'falta {fld}')
        if ch['id'] in ids:
            err(ch['id'], 'id de capítulo repetido')
        ids.add(ch['id'])
        for who in [ch['open']['from'], ch['teaser']['from']] + ([ch['choice']['who']] if ch.get('choice') else []):
            if who not in people:
                err(ch['id'], f'"{who}" não é da empresa')
        if words(ch['teaser']['text']) > 26:
            err(ch['id'], f'gancho longo ({words(ch["teaser"]["text"])} palavras)')
        if not (1 <= len(ch['tasks']) <= 3):
            err(ch['id'], 'capítulo precisa de 1 a 3 pedidos')
        writes = []
        for t in ch['tasks']:
            w = ch['id'] + '/' + t['id']
            if t['id'] in ids:
                err(w, 'id repetido')
            ids.add(t['id'])
            if t['from'] not in people:
                err(w, f'from "{t["from"]}" não é da empresa')
            if int(t['lvl']) > max_lvl or int(t['lvl']) < 1:
                err(w, f'nível {t["lvl"]} fora de 1..{max_lvl}')
            if sentences(t['msg']) > 2:
                err(w, f'pedido com {sentences(t["msg"])} frases (máx. 2)')
            for fld in ('title', 'hint', 'concept', 'trap', 'sol'):
                if not t.get(fld):
                    err(w, f'falta {fld}')
            try:
                cols, rows = run(db, t['sol'])
            except Exception as e:
                err(w, f'SOLUÇÃO QUEBRADA: {e}')
                continue
            if not rows:
                err(w, 'solução sem linhas')
            try:
                tcols, trows = run(db, t['trap'])
            except Exception as e:
                err(w, f'pegadinha nem roda: {e}')
                trows = None
            if t['kind'] == 'clue':
                c = clue_check(rows, t['find'], t['max_rows'], t.get('need'))
                if not c['ok']:
                    err(w, f'solução não acha as pistas: {c} rows={rows[:4]}')
                if trows is not None and clue_check(trows, t['find'], t['max_rows'], t.get('need'))['ok']:
                    err(w, 'a pegadinha também passa (não muda nada)')
                if len(rows) > 400:
                    err(w, 'resultado grande demais')
            elif t['kind'] == 'write':
                writes.append(dict(t, from_=t['from']))
                t['ordered'] = V.order_clause(t['sol']) is not None
                t['order_keys'] = V.order_keys(t['sol'], cols) if t['ordered'] else None
                if trows is not None and V.norm(trows, False) == V.norm(rows, False) and len(tcols) == len(cols):
                    err(w, 'a pegadinha dá o mesmo resultado')
            else:
                err(w, f'kind {t["kind"]} desconhecido')
        if writes:
            wb, lines = quiet_validate(cid, setup, writes)
            if wb:
                for ln in lines:
                    print(f'  [{cid}/{ch["id"]}]' + ln)
                bad += wb
        nb, lines = quiet_validate(cid, setup, norm_tasks)
        if nb > base_bad:
            err(ch['id'], f'o patch estraga {nb - base_bad} pedido(s) normal(is):')
            for ln in lines:
                print('     ' + ln)
        if ch.get('choice'):
            opts = ch['choice']['opts']
            if not (2 <= len(opts) <= 3):
                err(ch['id'], 'escolha precisa de 2 ou 3 opções')
            for o in opts:
                if words(o['reply']) > 30:
                    err(ch['id'], f'resposta longa: {o["t"]}')
    # finais: todo final alcançável por algum caminho de escolhas
    choices = [ch['choice']['opts'] for ch in story['chapters'] if ch.get('choice')]
    reached = set()
    for path in itertools.product(*choices):
        flags = {}
        okp = True
        for o in path:
            if any(flags.get(k, False) != v for k, v in o.get('need', {}).items()):
                okp = False
                break
            flags.update(o.get('set', {}))
        if okp:
            f = final_of(story, flags)
            if f is None:
                err('finais', f'caminho sem final: {[o["id"] for o in path]}')
            reached.add(f)
    for f in story['finals']:
        if f['id'] not in reached:
            err('finais', f'final {f["id"]} não dá para alcançar')
        if f.get('from') and f['from'] not in people:
            err('finais', f'final {f["id"]}: "{f["from"]}" não é da empresa')
    n_t = sum(len(ch['tasks']) for ch in story['chapters'])
    print(f'{cid}: "{story["title"]}" {len(story["chapters"])} capítulos, {n_t} pedidos, '
          f'{len(story["finals"])} finais, {bad} problemas')
    return bad


def main():
    os.makedirs(HIST, exist_ok=True)
    only = sys.argv[1:]
    total = 0
    for cid, fn in D.STORIES.items():
        if only and cid not in only:
            continue
        story = fn()
        story['company'] = cid
        total += check_story(cid, story)
        with open(os.path.join(HIST, cid + '.json'), 'w') as f:
            json.dump(story, f, ensure_ascii=False, indent=1)
    print('TUDO CERTO' if total == 0 else f'{total} PROBLEMAS')
    sys.exit(1 if total else 0)


if __name__ == '__main__':
    main()
