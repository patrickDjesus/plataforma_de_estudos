"""Peças comuns dos geradores do Expediente (dados e validação dos pedidos).

Usado por tools/gerar_dados.py (Padaria, Ponto Azul, Atlas) e tools/gerar_empresas.py (as 9 novas).

Regras que a validação garante para cada pedido e cada combinação de parâmetro:
- a solução roda, devolve linhas (nem tudo NULL) e no máximo 400 linhas;
- `ordered` = a solução tem ORDER BY de topo; `order_keys` = índices (0-based) das colunas de saída que
  formam esse ORDER BY (null se alguma expressão não é coluna de saída: aí o jogo confere a ordem inteira);
- sem empate perigoso: com LIMIT, trocar a ordem dentro do empate não muda as linhas que entram; sem
  `order_keys`, a ordem inteira não muda; o resultado não muda com PRAGMA reverse_unordered_selects;
- `fix`: o SQL quebrado dá resultado diferente da solução (e, se pedido, roda);
- nada de {param} fora de msg/sol (o jogo só troca nesses dois).
"""
import json, os, re, sqlite3, datetime as dt

TODAY = '2026-12-30'
DATA = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data')

NOMES_F = ['Ana', 'Beatriz', 'Camila', 'Daniela', 'Eduarda', 'Fernanda', 'Gabriela', 'Helena', 'Isabela', 'Juliana',
           'Larissa', 'Mariana', 'Natália', 'Patrícia', 'Rafaela', 'Sofia', 'Tatiane', 'Vitória', 'Yasmin', 'Lívia',
           'Clara', 'Alice', 'Luana', 'Bruna', 'Priscila', 'Renata', 'Sabrina', 'Débora', 'Elisa', 'Joana']
NOMES_M = ['André', 'Bruno', 'Carlos', 'Diego', 'Eduardo', 'Felipe', 'Gustavo', 'Henrique', 'Igor', 'João',
           'Lucas', 'Mateus', 'Nicolas', 'Otávio', 'Paulo', 'Rafael', 'Samuel', 'Thiago', 'Vinícius', 'Wagner',
           'Arthur', 'Davi', 'Gabriel', 'Leonardo', 'Miguel', 'Pedro', 'Ricardo', 'Sérgio', 'Fábio', 'Marcelo']
SOBRENOMES = ['Silva', 'Souza', 'Oliveira', 'Santos', 'Lima', 'Pereira', 'Costa', 'Ferreira', 'Almeida', 'Ribeiro',
              'Carvalho', 'Gomes', 'Martins', 'Araújo', 'Barbosa', 'Rocha', 'Dias', 'Teixeira', 'Moreira', 'Cardoso',
              'Mendes', 'Nunes', 'Freitas', 'Pinto', 'Moura', 'Campos', 'Vieira', 'Monteiro', 'Correia', 'Batista']


# ---------------------------------------------------------------- dados

def q(v):
    if v is None:
        return 'NULL'
    if isinstance(v, (int, float)):
        return repr(round(v, 2)) if isinstance(v, float) else str(v)
    return "'" + str(v).replace("'", "''") + "'"


def inserts(table, cols, rows):
    out = []
    for i in range(0, len(rows), 200):
        chunk = rows[i:i + 200]
        out.append(f"INSERT INTO {table} ({', '.join(cols)}) VALUES\n" +
                   ',\n'.join('(' + ', '.join(q(v) for v in r) + ')' for r in chunk) + ';')
    return '\n'.join(out)


def days(start, end):
    d = start
    while d <= end:
        yield d
        d += dt.timedelta(days=1)


def pessoa(r, usados, pool=None):
    while True:
        n = r.choice(pool or (NOMES_F + NOMES_M)) + ' ' + r.choice(SOBRENOMES)
        if n not in usados:
            usados.add(n)
            return n


class Pedidos(list):
    """T = Pedidos(); T.t('id', lvl, 'quem', 'título', 'msg', 'sol', 'dica', concept=..., ...)"""
    def t(self, id, lvl, who, title, msg, sol, hint, **kw):
        self.append(dict(id=id, lvl=lvl, from_=who, title=title, msg=msg, sol=sol, hint=hint, **kw))


# ---------------------------------------------------------------- leitura do SQL de topo

def mask_top(s):
    """Mesmo tamanho de s: o que está dentro de parênteses ou de aspas vira espaço."""
    out = []
    depth = 0
    quote = None
    for ch in s:
        if quote:
            out.append(' ')
            if ch == quote:
                quote = None
            continue
        if ch in ("'", '"'):
            quote = ch
            out.append(' ')
            continue
        if ch == '(':
            depth += 1
            out.append(' ')
            continue
        if ch == ')':
            depth -= 1
            out.append(' ')
            continue
        out.append(ch if depth == 0 else ' ')
    return ''.join(out)


def split_top(s):
    m = mask_top(s)
    parts, last = [], 0
    for i, ch in enumerate(m):
        if ch == ',':
            parts.append(s[last:i])
            last = i + 1
    parts.append(s[last:])
    return [p.strip() for p in parts]


def order_clause(sql):
    """(início, fim, texto) do ORDER BY de topo, ou None. fim = antes do LIMIT de topo."""
    m = mask_top(sql)
    obs = list(re.finditer(r'\border\s+by\b', m, re.I))
    if not obs:
        return None
    ob = obs[-1]
    lim = re.search(r'\blimit\b', m[ob.end():], re.I)
    end = ob.end() + lim.start() if lim else len(sql.rstrip().rstrip(';'))
    return ob.end(), end, sql[ob.end():end]


def has_top_limit(sql):
    return bool(re.search(r'\blimit\b', mask_top(sql), re.I))


def _nx(e):
    return re.sub(r'\s+', '', e).lower()


def select_items(sql):
    m = mask_top(sql)
    sels = list(re.finditer(r'\bselect\b', m, re.I))
    if not sels:
        return []
    s0 = sels[-1].end()
    fr = re.search(r'\bfrom\b', m[s0:], re.I)
    end = s0 + fr.start() if fr else len(sql)
    body = sql[s0:end].strip()
    body = re.sub(r'^(distinct|all)\b', '', body, flags=re.I).strip()
    items = []
    for it in split_top(body):
        mm = re.search(r'\s+as\s+("?)(\w+)\1\s*$', it, re.I)
        if mm:
            items.append((_nx(it[:mm.start()]), mm.group(2).lower()))
        else:
            items.append((_nx(it), None))
    return items


def order_keys(sql, colnames):
    oc = order_clause(sql)
    if not oc:
        return None
    items = select_items(sql)
    names = [c.lower() for c in colnames]
    keys = []
    for term in split_top(oc[2]):
        t = re.sub(r'\s+nulls\s+(first|last)\s*$', '', term, flags=re.I)
        t = re.sub(r'\s+collate\s+\w+\s*$', '', t, flags=re.I)
        t = re.sub(r'\s+(asc|desc)\s*$', '', t, flags=re.I).strip()
        e = _nx(t)
        idx = None
        if re.fullmatch(r'\d+', e):
            idx = int(e) - 1
        if idx is None:
            hits = [i for i, (_, a) in enumerate(items) if a == e]
            if len(hits) == 1:
                idx = hits[0]
        if idx is None:
            hits = [i for i, (x, _) in enumerate(items) if x == e]
            if len(hits) == 1:
                idx = hits[0]
        if idx is None and '.' not in e:
            hits = [i for i, n in enumerate(names) if n == e]
            if len(hits) == 1:
                idx = hits[0]
            else:
                hits = [i for i, (x, a) in enumerate(items) if a is None and x.split('.')[-1] == e]
                if len(hits) == 1:
                    idx = hits[0]
        if idx is None or idx >= len(colnames):
            return None
        if idx not in keys:
            keys.append(idx)
    return keys


# ---------------------------------------------------------------- execução

def run(db, s):
    s = re.sub(r"'now'", "'" + TODAY + "'", s, flags=re.I)
    cur = db.execute(s)
    return [d[0] for d in cur.description], cur.fetchall()


def cell(v, dec=2):
    if v is None:
        return 0.0  # o jogo trata NULL como 0
    if isinstance(v, (int, float)):
        r = round(float(v), dec)
        return 0.0 if r == 0 else r
    t = str(v).strip()
    try:
        return round(float(t), dec)
    except ValueError:
        return t.lower()


def norm(rows, ordered, dec=2, keys=None):
    if ordered and keys is not None:
        out = [tuple(cell(r[k], dec) for k in keys) for r in rows]
    else:
        out = [tuple(cell(v, dec) for v in r) for r in rows]
    return out if ordered else sorted(out, key=repr)


PH = re.compile(r'\{(\w+)\}')


def validate(name, setup, tasks, meta=None, strict=False, write=True):
    """Roda tudo, grava data/<name>.sql e .json. Devolve o número de problemas."""
    db = sqlite3.connect(':memory:')
    db.executescript(setup)
    bad = 0
    final = []
    ids = set()
    prefix = None

    def err(t, msg, c=None):
        nonlocal bad
        print(f'  [{t["id"]}] {msg}' + (f' {c}' if c else ''))
        bad += 1

    for t in tasks:
        if t['id'] in ids:
            err(t, 'id repetido')
        ids.add(t['id'])
        if strict:
            p = t['id'][:2]
            prefix = prefix or p
            if p != prefix:
                err(t, f'prefixo diferente de {prefix}')
        params = t.get('params') or {}
        for fld in ('title', 'hint', 'given'):
            if PH.search(str(t.get(fld, ''))):
                err(t, f'{{param}} em {fld} (o jogo só troca em msg e sol)')
        for fld in ('msg', 'sol'):
            for k in PH.findall(t[fld]):
                if k not in params:
                    err(t, f'{{{k}}} sem params em {fld}')
        combos = [{}]
        for k, vals in params.items():
            combos = [dict(c, **{k: v}) for c in combos for v in vals]
        ordered = order_clause(t['sol']) is not None
        keys_all = []
        for c in combos:
            s = t['sol'].format(**c) if c else t['sol']
            try:
                cols, rows = run(db, s)
            except Exception as e:
                err(t, f'SOLUÇÃO QUEBRADA: {e}', c); continue
            if not rows or all(all(v is None for v in r) for r in rows):
                err(t, 'sem linhas', c)
            if len(rows) > 400:
                err(t, f'resultado grande demais ({len(rows)})', c)
            keys = order_keys(s, cols) if ordered else None
            keys_all.append(keys)
            lim = has_top_limit(s)
            if lim and not ordered:
                err(t, 'LIMIT sem ORDER BY', c)
            # resultado não pode depender da ordem de leitura das tabelas
            db.execute('PRAGMA reverse_unordered_selects = ON')
            _, rr = run(db, s)
            db.execute('PRAGMA reverse_unordered_selects = OFF')
            if norm(rr, ordered, keys=keys) != norm(rows, ordered, keys=keys) or \
                    (lim and norm(rr, False) != norm(rows, False)):
                err(t, 'resultado muda com a ordem de leitura (empate/ROW_NUMBER sem desempate?)', c)
            if ordered:
                a, b, _ = order_clause(s)
                for i in range(1, len(cols) + 1):
                    for d in ('ASC', 'DESC'):
                        v = s[:b].rstrip() + f', {i} {d} ' + s[b:]
                        _, vr = run(db, v)
                        if lim and norm(vr, False) != norm(rows, False):
                            err(t, 'empate no corte do LIMIT', c); break
                        if keys is None and norm(vr, True) != norm(rows, True):
                            err(t, 'empate na ordem e order_keys = null (ORDER BY com expressão fora da saída)', c); break
                    else:
                        continue
                    break
            if t.get('kind') == 'fix':
                g = t['given']
                try:
                    _, gr = run(db, g.format(**c) if c and PH.search(g) else g)
                    if norm(gr, False) == norm(rows, False):
                        err(t, 'SQL quebrado já dá certo', c)
                except Exception as e:
                    if strict:
                        err(t, f'SQL quebrado nem roda ({e})', c)
        out = dict(t)
        out['from'] = out.pop('from_')
        out['ordered'] = ordered
        ks = [k for k in keys_all]
        out['order_keys'] = ks[0] if ks and all(k == ks[0] for k in ks) else None
        out.setdefault('kind', 'write')
        final.append(out)
    if write:
        with open(os.path.join(DATA, name + '.sql'), 'w') as f:
            f.write(setup + '\n')
        with open(os.path.join(DATA, name + '.json'), 'w') as f:
            json.dump(final, f, ensure_ascii=False, indent=1)
    n_rows = sum(db.execute(f'SELECT COUNT(*) FROM "{tb}"').fetchone()[0]
                 for (tb,) in db.execute("SELECT name FROM sqlite_master WHERE type='table'").fetchall())
    lv = {}
    for t in final:
        lv[t['lvl']] = lv.get(t['lvl'], 0) + 1
    if meta:
        per = meta['per_day']
        for L in range(meta['base_lvl'], meta['max_lvl'] + 1):
            pool = sum(n for l, n in lv.items() if l <= L)
            if pool < per + 1:
                print(f'  nível {L}: só {pool} pedidos até esse nível (precisa {per + 1})'); bad += 1
            if lv.get(L, 0) < 4:
                print(f'  nível {L}: só {lv.get(L, 0)} pedidos desse nível'); bad += 1
        if max(lv) > meta['max_lvl'] or min(lv) < 1:
            print(f'  nível fora de 1..{meta["max_lvl"]}'); bad += 1
        for p in meta.get('people', []):
            pass
        froms = {p['id'] for p in meta.get('people', [])}
        for t in final:
            if froms and t['from'] not in froms:
                print(f'  [{t["id"]}] from "{t["from"]}" não é da empresa'); bad += 1
    size = len(setup.encode())
    if size > 1_500_000:
        print(f'  banco grande demais: {size} bytes'); bad += 1
    print(f'{name}: {len(final)} pedidos {dict(sorted(lv.items()))}, {n_rows} linhas no banco, '
          f'{size // 1024} KB, {bad} problemas')
    return bad
