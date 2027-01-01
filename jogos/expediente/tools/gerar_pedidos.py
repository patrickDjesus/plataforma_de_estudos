# -*- coding: utf-8 -*-
"""Gera muitos pedidos por empresa a partir do banco dela (data/<co>.sql) e do mapa (pedidos_mapa.py).

Cada molde vira SQL + mensagem em português; todo pedido roda no banco antes de entrar e só fica se:
  - roda sem erro, traz de 1 a 40 linhas, nenhuma coluna toda vazia;
  - não repete o resultado de outro pedido (gerado ou escrito à mão);
  - LIMIT não corta no meio de um empate.
Saída: data/gerados/<co>.json (mesmo formato dos pedidos escritos à mão). Rode: python3 tools/gerar_pedidos.py
"""
import json, os, random, sqlite3, sys, hashlib

sys.path.insert(0, os.path.dirname(__file__))
from pedidos_mapa import MAPA  # noqa: E402

ROOT = os.path.join(os.path.dirname(__file__), "..")
DATA = os.path.join(ROOT, "data")
OUT = os.path.join(DATA, "gerados")
MAX_ROWS = 40
SILLY = __import__("re").compile(r"SUM\((f\.)?(nota\d|estrelas|ano|score)")  # somar nota/estrela não faz sentido
PER_LEVEL = 140  # teto por nível e empresa

OPEN = ["Oi!", "Bom dia!", "Ei, tudo bem?", "Rapidinho:", "Me ajuda numa coisa?", "Opa!", "Preciso de uma força:", "Olha só:",
        "Pode ver uma coisa pra mim?", "Urgente-ish:", "Sem pressa, mas hoje:", "Fala!"]
CLOSE = ["Valeu!", "Obrigado(a)!", "Brigadão!", "Fico no aguardo.", "Tô precisando hoje.", "", "", ""]


def art(e, plural=True):
    return ("os" if e["g"] == "o" else "as") if plural else e["g"]


def todos(e):
    return "todos os" if e["g"] == "o" else "todas as"


def quantos(e):
    return "Quantos" if e["g"] == "o" else "Quantas"


def money(v):
    return ("%.2f" % v).replace(".", ",")


def fmt_num(v, unit):
    if unit == "R$":
        return "R$ " + money(v)
    if isinstance(v, float) and not v.is_integer():
        return ("%.1f" % v).replace(".", ",")
    return str(int(v))


def sq(v):
    return "'" + str(v).replace("'", "''") + "'"


class Gen:
    def __init__(self, co, conf, comp, fixed_tasks):
        self.co = co
        self.m = conf
        self.comp = comp
        self.db = sqlite3.connect(":memory:")
        self.db.executescript(open(os.path.join(DATA, co + ".sql"), encoding="utf-8").read())
        self.rng = random.Random(hashlib.md5(co.encode()).hexdigest())
        self.people = [p["id"] for p in comp["people"]]
        self.base = int(comp["base_lvl"])
        self.max = int(comp.get("max_lvl", 5))
        self.out = []
        self.seen_res = set()
        self.seen_sql = set()
        self.n = 0
        for t in fixed_tasks:  # não repetir pedido escrito à mão
            r = self.run(t.get("sol", ""))
            if r is not None:
                self.seen_res.add(self.key(r[0], r[1], bool(t.get("ordered"))))
        self.ents = {e["t"]: e for e in conf["ents"]}

    # ---------------------------------------------------------------- banco
    def run(self, sql):
        try:
            cur = self.db.execute(sql)
            rows = cur.fetchall()
            cols = [d[0] for d in cur.description] if cur.description else []
            return cols, rows
        except Exception:
            return None

    def key(self, cols, rows, ordered):
        def c(v):
            if v is None:
                return "0.0"
            if isinstance(v, (int, float)):
                return str(round(float(v), 2))
            return str(v).strip().lower()
        rs = ["|".join(c(v) for v in r) for r in rows]
        if not ordered:
            rs.sort()
        return str(len(cols)) + "#" + "\n".join(rs)

    def has_time(self, t, col):
        r = self.run('SELECT "%s" FROM "%s" WHERE "%s" IS NOT NULL LIMIT 1' % (col, t, col))
        return bool(r and r[1] and len(str(r[1][0][0])) > 10)

    def dcol(self, t, col, alias=None):
        ref = ('%s.%s' % (alias, col)) if alias else col
        return "date(%s)" % ref if self.has_time(t, col) else ref

    def distinct(self, t, col, lo=2, hi=12):
        r = self.run('SELECT "%s", COUNT(*) FROM "%s" WHERE "%s" IS NOT NULL GROUP BY 1 ORDER BY 2 DESC' % (col, t, col))
        if not r:
            return []
        vals = r[1]
        if not (lo <= len(vals) <= hi):
            return []
        return vals

    def months(self, t, col):
        r = self.run("SELECT substr(%s,1,7) AS m, COUNT(*) FROM %s WHERE %s IS NOT NULL GROUP BY 1 HAVING COUNT(*) >= 3 ORDER BY 1" % (col, t, col))
        return [x[0] for x in r[1]] if r else []

    def uniq_name(self, e):
        if e.get("noname") or e.get("nouniq"):
            return False
        r = self.run('SELECT COUNT(DISTINCT "%s") = COUNT(*) FROM "%s"' % (e["name"], e["t"]))
        return bool(r and r[1][0][0])

    # ---------------------------------------------------------------- pedido
    def who(self):
        return self.rng.choice(self.people)

    def msg(self, body, ctx=True):
        parts = [self.rng.choice(OPEN), body]
        if ctx and self.rng.random() < 0.6:
            parts.insert(1, "É " + self.rng.choice(self.m["ctx"]) + ".")
        end = self.rng.choice(CLOSE)
        if end:
            parts.append(end)
        return " ".join(parts)

    def add(self, lvl, title, body, sql, hint, concept, ordered=False, keys=None, limit=False, max_rows=MAX_ROWS):
        if lvl < self.base and self.rng.random() < 0.6:
            return False  # empresa grande: só um pouco do bem fácil
        lvl = max(self.base, lvl)
        if lvl > self.max:
            return False
        norm_sql = " ".join(sql.split()).lower()
        if norm_sql in self.seen_sql:
            return False
        r = self.run(sql)
        if r is None:
            return False
        cols, rows = r
        if not (1 <= len(rows) <= max_rows) or not cols:
            return False
        for i in range(len(cols)):
            if all(rw[i] is None for rw in rows):
                return False
        if limit and not self.limit_ok(sql, keys):
            return False
        k = self.key(cols, rows, ordered)
        if k in self.seen_res:
            return False
        self.seen_res.add(k)
        self.seen_sql.add(norm_sql)
        self.n += 1
        self.out.append({
            "id": "g%s%03d" % (self.co[:3], self.n), "lvl": lvl, "title": title, "msg": self.msg(body), "sol": sql, "hint": hint,
            "concept": concept, "from": self.who(), "ordered": ordered, "order_keys": keys if ordered else None, "kind": "write", "gen": True,
        })
        return True

    def limit_ok(self, sql, keys):
        # sem LIMIT: a linha seguinte não pode empatar com a última (senão a resposta depende da sorte)
        base = sql.rsplit(" LIMIT ", 1)
        n = int(base[1])
        r = self.run(base[0] + " LIMIT %d" % (n + 1))
        if r is None or len(r[1]) <= n:
            return True
        ki = [k - 1 for k in (keys or [1])]
        a = tuple(r[1][n - 1][i] for i in ki)
        b = tuple(r[1][n][i] for i in ki)
        return a != b

    # ================================================================ moldes
    def gen_all(self):
        for e in self.m["ents"]:
            self.ent_basic(e)
        for f in self.m["facts"]:
            self.fact_tasks(f)
        self.rng.shuffle(self.out)
        by = {}
        keep = []
        for t in self.out:
            by[t["lvl"]] = by.get(t["lvl"], 0) + 1
            if by[t["lvl"]] <= PER_LEVEL:
                keep.append(t)
        keep = [t for t in keep if not SILLY.search(t["sol"])]
        keep.sort(key=lambda t: (t["lvl"], t["id"]))
        return keep

    # ---------------------------------------------------------------- cadastro (nível 1–3)
    def ent_basic(self, e):
        t, nm = e["t"], e["name"]
        pl, sg = e["pl"], e["sg"]
        named = not e.get("noname")
        for cc, cn in e.get("cats", {}).items():
            vals = self.distinct(t, cc, 2, 14)
            for v, c in vals[:6]:
                if named and c <= MAX_ROWS:
                    extra = list(e.get("nums", {}).keys())[:1]
                    cols = [nm] + extra
                    what = "o nome" + ("" if not extra else " e o " + e["nums"][extra[0]][0])
                    self.add(1, "%s: %s" % (pl.capitalize(), v),
                             "Me passa %s de %s %s com %s \"%s\"?" % (what, todos(e), pl, cn, v),
                             'SELECT %s FROM %s WHERE %s = %s' % (", ".join(cols), t, cc, sq(v)),
                             "SELECT colunas FROM %s WHERE %s = '%s'" % (t, cc, v), "WHERE")
                self.add(1, "%s com %s %s" % (quantos(e), cn, v),
                         "%s %s a gente tem com %s \"%s\"? Só o número." % (quantos(e), pl, cn, v),
                         "SELECT COUNT(*) AS total FROM %s WHERE %s = %s" % (t, cc, sq(v)),
                         "COUNT(*) conta as linhas; o WHERE escolhe quais.", "COUNT")
            if len(vals) >= 3:
                a, b = vals[0][0], vals[-1][0]
                if named:
                    self.add(1, "%s de dois tipos" % pl.capitalize(),
                             "Quero o nome d%s %s com %s \"%s\" ou \"%s\". Só o nome." % (art(e), pl, cn, a, b),
                             "SELECT %s FROM %s WHERE %s IN (%s, %s)" % (nm, t, cc, sq(a), sq(b)),
                             "IN ('a', 'b') é o mesmo que = 'a' OR = 'b'.", "IN", max_rows=MAX_ROWS)
                self.add(1, "Quais %s existem" % cn if not cn.endswith("s") else "Lista de %s" % cn,
                         "Quais %s diferentes aparecem em %s? Uma coluna, sem repetir." % (cn if cn.endswith("s") else cn + "s", pl),
                         "SELECT DISTINCT %s FROM %s" % (cc, t), "DISTINCT tira as repetições.", "DISTINCT")
                # GROUP BY
                self.add(2, "%s por %s" % (pl.capitalize(), cn),
                         "%s %s tem em cada %s? Duas colunas: %s e quantidade, de quem tem mais pra quem tem menos." % (quantos(e), pl, cn, cn),
                         "SELECT %s, COUNT(*) AS qtd FROM %s GROUP BY %s ORDER BY qtd DESC" % (cc, t, cc),
                         "GROUP BY %s junta por grupo; COUNT(*) conta cada grupo." % cc, "GROUP BY", ordered=True, keys=[2])
        cats = [(cc, cn) for cc, cn in e.get("cats", {}).items() if self.distinct(t, cc, 2, 14)]
        for cc, cn in cats:
            vals = self.distinct(t, cc, 2, 14)
            for v, c in vals[:3]:
                self.add(1, "Fora de %s" % v,
                         "%s %s NÃO são de %s \"%s\"? Só o número." % (quantos(e), pl, cn, v),
                         "SELECT COUNT(*) AS total FROM %s WHERE %s <> %s" % (t, cc, sq(v)), "<> é 'diferente de'.", "WHERE")
            for nc, (nn, unit) in e.get("nums", {}).items():
                if named:
                    self.add(1, "%s por %s e %s" % (pl.capitalize(), cn, nn),
                             "Lista %s %s com %s, nome e %s, ordenado por %s (A a Z) e, dentro de cada um, do maior valor de %s pro menor." % (todos(e), pl, cn, nn, cn, nn),
                             "SELECT %s, %s, %s FROM %s ORDER BY %s, %s DESC" % (cc, nm, nc, t, cc, nc),
                             "ORDER BY pode ter duas colunas: ORDER BY %s, %s DESC." % (cc, nc), "ORDER BY", ordered=True, keys=[1, 3])
                    r = self.run("SELECT AVG(%s) FROM %s" % (nc, t))
                    th = round(r[1][0][0], 0) if r and r[1][0][0] is not None else None
                    for v, c in vals[:3]:
                        if th is None:
                            break
                        self.add(1, "%s de %s acima de %s" % (pl.capitalize(), v, fmt_num(th, unit)),
                                 "Quais %s de %s \"%s\" têm %s acima de %s? Nome e %s." % (pl, cn, v, nn, fmt_num(th, unit), nn),
                                 "SELECT %s, %s FROM %s WHERE %s = %s AND %s > %s" % (nm, nc, t, cc, sq(v), nc, th),
                                 "Duas condições juntas: WHERE a AND b.", "AND")
                        self.add(2, "Média de %s em %s" % (nn, v),
                                 "Qual a média de %s d%s %s de %s \"%s\"? Um número com 2 casas." % (nn, art(e), pl, cn, v),
                                 "SELECT ROUND(AVG(%s), 2) AS media FROM %s WHERE %s = %s" % (nc, t, cc, sq(v)), "AVG() com WHERE.", "AVG")
        if len(cats) >= 2:
            (c1, n1), (c2, n2) = cats[0], cats[1]
            v1 = self.distinct(t, c1, 2, 14)[0][0]
            v2 = self.distinct(t, c2, 2, 14)[0][0]
            if named:
                self.add(1, "%s ou %s" % (v1, v2),
                         "Quero o nome d%s %s que são de %s \"%s\" OU de %s \"%s\" (qualquer um dos dois)." % (art(e), pl, n1, v1, n2, v2),
                         "SELECT %s FROM %s WHERE %s = %s OR %s = %s" % (nm, t, c1, sq(v1), c2, sq(v2)), "OR: basta uma das condições.", "OR")
            self.add(2, "%s por %s e %s" % (pl.capitalize(), n1, n2),
                     "%s %s tem em cada combinação de %s e %s? %s, %s e quantidade, em qualquer ordem." % (quantos(e), pl, n1, n2, n1.capitalize(), n2),
                     "SELECT %s, %s, COUNT(*) AS qtd FROM %s GROUP BY %s, %s" % (c1, c2, t, c1, c2), "GROUP BY com duas colunas.", "GROUP BY")
        for nc, (nn, unit) in e.get("nums", {}).items():
            r = self.run("SELECT MIN(%s), MAX(%s), AVG(%s) FROM %s" % (nc, nc, nc, t))
            if not r or r[1][0][0] is None:
                continue
            lo, hi, avg = r[1][0]
            ths = sorted(set([round(avg, 0), round((avg + hi) / 2, 0), round((lo + avg) / 2, 0)]))
            for th in ths:
                if named:
                    self.add(1, "%s com %s acima de %s" % (pl.capitalize(), nn, fmt_num(th, unit)),
                             "Quais %s têm %s acima de %s? Nome e %s, do maior pro menor." % (pl, nn, fmt_num(th, unit), nn),
                             "SELECT %s, %s FROM %s WHERE %s > %s ORDER BY %s DESC" % (nm, nc, t, nc, th if unit != "R$" else th, nc),
                             "WHERE %s > valor e ORDER BY %s DESC (DESC = do maior pro menor)." % (nc, nc), "ORDER BY", ordered=True, keys=[2])
                self.add(1, "%s com %s até %s" % (quantos(e), nn, fmt_num(th, unit)),
                         "%s %s têm %s de no máximo %s? Só o número." % (quantos(e), pl, nn, fmt_num(th, unit)),
                         "SELECT COUNT(*) AS total FROM %s WHERE %s <= %s" % (t, nc, th),
                         "'No máximo' é <= (menor ou igual).", "WHERE")
            if named:
                for n in (3, 5, 10):
                    self.add(1, "Top %d em %s" % (n, nn),
                             "Quero %s %d %s com maior valor de %s. Nome e %s, do maior pro menor." % (art(e), n, pl, nn, nn),
                             "SELECT %s, %s FROM %s ORDER BY %s DESC LIMIT %d" % (nm, nc, t, nc, n),
                             "ORDER BY %s DESC e LIMIT %d pega só os primeiros." % (nc, n), "LIMIT", ordered=True, keys=[2], limit=True)
                    self.add(1, "%d menores em %s" % (n, nn),
                             "Quais são %s %d %s com menor valor de %s? Nome e %s, do menor pro maior." % (art(e), n, pl, nn, nn),
                             "SELECT %s, %s FROM %s ORDER BY %s LIMIT %d" % (nm, nc, t, nc, n),
                             "ORDER BY sem DESC já é do menor pro maior; LIMIT corta.", "LIMIT", ordered=True, keys=[2], limit=True)
                a, b = round((lo + avg) / 2, 0), round((avg + hi) / 2, 0)
                if a < b:
                    self.add(1, "%s entre %s e %s" % (nn.capitalize(), fmt_num(a, unit), fmt_num(b, unit)),
                             "Me lista %s %s com %s entre %s e %s (pode incluir os dois). Nome e %s." % (art(e), pl, nn, fmt_num(a, unit), fmt_num(b, unit), nn),
                             "SELECT %s, %s FROM %s WHERE %s BETWEEN %s AND %s" % (nm, nc, t, nc, a, b),
                             "BETWEEN a AND b inclui as duas pontas.", "BETWEEN")
                # acima da média
                self.add(3, "Acima da média de %s" % nn,
                         "Quais %s têm %s acima da média d%s %s? Nome e %s, do maior pro menor." % (pl, nn, art(e), pl, nn),
                         "SELECT %s, %s FROM %s WHERE %s > (SELECT AVG(%s) FROM %s) ORDER BY %s DESC" % (nm, nc, t, nc, nc, t, nc),
                         "Subconsulta: WHERE %s > (SELECT AVG(%s) FROM %s)." % (nc, nc, t), "subconsulta", ordered=True, keys=[2])
                # faixas
                c1, c2 = self.tertiles(t, nc)
                if c1 is not None and c1 < c2:
                    self.add(3, "Faixas de %s" % nn,
                             "Divide %s %s em faixas de %s: 'baixo' (menos de %s), 'médio' (de %s até menos de %s) e 'alto' (%s ou mais). Quero a faixa e quantos tem em cada, em qualquer ordem."
                             % (art(e), pl, nn, fmt_num(c1, unit), fmt_num(c1, unit), fmt_num(c2, unit), fmt_num(c2, unit)),
                             "SELECT CASE WHEN %s < %s THEN 'baixo' WHEN %s < %s THEN 'médio' ELSE 'alto' END AS faixa, COUNT(*) AS qtd FROM %s GROUP BY faixa"
                             % (nc, c1, nc, c2, t), "CASE WHEN ... THEN 'baixo' WHEN ... ELSE 'alto' END, e GROUP BY nessa faixa.", "CASE")
            self.add(2, "Menor e maior: %s" % nn,
                     "Qual o menor e o maior valor de %s entre %s %s? Duas colunas: menor e maior." % (nn, art(e), pl),
                     "SELECT MIN(%s) AS menor, MAX(%s) AS maior FROM %s" % (nc, nc, t), "MIN() e MAX() na mesma consulta.", "MIN")
            for cc, cn in e.get("cats", {}).items():
                if self.distinct(t, cc, 2, 14):
                    self.add(2, "Média de %s por %s" % (nn, cn),
                             "Qual a média de %s em cada %s? %s e média com 2 casas, da maior pra menor." % (nn, cn, cn.capitalize()),
                             "SELECT %s, ROUND(AVG(%s), 2) AS media FROM %s GROUP BY %s ORDER BY media DESC" % (cc, nc, t, cc),
                             "AVG() com ROUND(..., 2) e GROUP BY %s." % cc, "AVG", ordered=True, keys=[2])
                    self.add(2, "Total de %s por %s" % (nn, cn),
                             "Soma de %s por %s. %s e total%s, do maior pro menor." % (nn, cn, cn.capitalize(), " com 2 casas" if unit == "R$" else ""),
                             "SELECT %s, ROUND(SUM(%s), 2) AS total FROM %s GROUP BY %s ORDER BY total DESC" % (cc, nc, t, cc),
                             "SUM() com GROUP BY %s." % cc, "SUM", ordered=True, keys=[2])
                    vals = self.distinct(t, cc, 2, 14)
                    if named and len(vals) >= 2:
                        v = vals[0][0]
                        self.add(2, "Mais caro de cada" if unit == "R$" else "O maior de %s" % cn,
                                 "Em %s \"%s\", qual %s tem o maior valor de %s? Nome e %s." % (cn, v, sg, nn, nn),
                                 "SELECT %s, %s FROM %s WHERE %s = %s ORDER BY %s DESC LIMIT 1" % (nm, nc, t, cc, sq(v), nc),
                                 "WHERE para o grupo, ORDER BY DESC e LIMIT 1.", "LIMIT", ordered=True, keys=[2], limit=True)
                    if named and self.max >= 5:
                        self.add(5, "Top 2 de cada %s" % cn,
                                 "Em cada %s, quais os 2 %s com maior %s? %s, nome e %s, ordenado por %s e depois do maior pro menor."
                                 % (cn, pl, nn, cn.capitalize(), nn, cn),
                                 "SELECT %s, %s, %s FROM (SELECT %s, %s, %s, ROW_NUMBER() OVER (PARTITION BY %s ORDER BY %s DESC) AS rn FROM %s) WHERE rn <= 2 ORDER BY %s, %s DESC"
                                 % (cc, nm, nc, cc, nm, nc, cc, nc, t, cc, nc),
                                 "ROW_NUMBER() OVER (PARTITION BY grupo ORDER BY valor DESC) e fica com rn <= 2.", "ROW_NUMBER", ordered=True, keys=[1, 3])
                    if self.max >= 4:
                        self.add(4, "%% de %s por %s" % (nn, cn),
                                 "Que porcentagem do total de %s fica em cada %s? %s e %% com 1 casa, do maior pro menor." % (nn, cn, cn.capitalize()),
                                 "SELECT %s, ROUND(100.0 * SUM(%s) / SUM(SUM(%s)) OVER (), 1) AS pct FROM %s GROUP BY %s ORDER BY pct DESC" % (cc, nc, nc, t, cc),
                                 "SUM(SUM(x)) OVER () é o total de todos os grupos.", "janela", ordered=True, keys=[2])
            if named and self.max >= 4:
                self.add(4, "Ranking de %s" % nn,
                         "Faz um ranking d%s %s por %s: nome, %s e a posição (RANK, empate fica com a mesma posição), do 1º ao último."
                         % (art(e), pl, nn, nn),
                         "SELECT %s, %s, RANK() OVER (ORDER BY %s DESC) AS pos FROM %s ORDER BY pos" % (nm, nc, nc, t),
                         "RANK() OVER (ORDER BY %s DESC)." % nc, "RANK", ordered=True, keys=[3])
        for dc, dn in e.get("dates", {}).items():
            r = self.run("SELECT COUNT(*) FROM %s WHERE %s IS NULL" % (t, dc))
            if r and 0 < r[1][0][0] < self.run("SELECT COUNT(*) FROM %s" % t)[1][0][0]:
                self.add(1, "%s sem %s" % (pl.capitalize(), dn),
                         "%s %s estão sem %s preenchida? Só o número." % (quantos(e), pl, dn),
                         "SELECT COUNT(*) AS total FROM %s WHERE %s IS NULL" % (t, dc), "Vazio é NULL: use IS NULL (nunca = NULL).", "IS NULL")
                self.add(1, "%s com %s" % (pl.capitalize(), dn),
                         "%s %s têm %s preenchida? Só o número." % (quantos(e), pl, dn),
                         "SELECT COUNT(*) AS total FROM %s WHERE %s IS NOT NULL" % (t, dc), "IS NOT NULL acha quem está preenchido.", "IS NULL")
            for mo in self.months(t, dc)[-6:]:
                y, m = mo.split("-")
                if named:
                    self.add(1, "%s de %s/%s" % (pl.capitalize(), m, y),
                             "Quais %s têm %s em %s/%s? Nome e %s." % (pl, dn, m, y, dn),
                             "SELECT %s, %s FROM %s WHERE %s LIKE '%s%%'" % (nm, dc, t, dc, mo),
                             "Data é texto AAAA-MM-DD: LIKE '%s%%' pega o mês inteiro." % mo, "datas")
            ys = self.run("SELECT substr(%s,1,4) y, COUNT(*) FROM %s WHERE %s IS NOT NULL GROUP BY 1 HAVING COUNT(*)>=3" % (dc, t, dc))
            if ys and len(ys[1]) >= 2:
                self.add(2, "%s por ano de %s" % (pl.capitalize(), dn),
                         "%s %s por ano de %s? Ano e quantidade, do ano mais antigo pro mais novo." % (quantos(e), pl, dn),
                         "SELECT strftime('%%Y', %s) AS ano, COUNT(*) AS qtd FROM %s WHERE %s IS NOT NULL GROUP BY ano ORDER BY ano" % (dc, t, dc),
                         "strftime('%Y', data) tira o ano; depois GROUP BY.", "strftime", ordered=True, keys=[1])
        if named:
            for pre in self.prefixes(t, nm):
                self.add(1, "Começa com \"%s\"" % pre,
                         "Preciso d%s %s cujo nome começa com \"%s\". Só o nome." % (art(e), pl, pre),
                         "SELECT %s FROM %s WHERE %s LIKE '%s%%'" % (nm, t, nm, pre), "LIKE 'Texto%' = começa com Texto.", "LIKE")

    def tertiles(self, t, c):
        r = self.run("SELECT %s FROM %s WHERE %s IS NOT NULL ORDER BY %s" % (c, t, c, c))
        if not r or len(r[1]) < 6:
            return None, None
        v = [x[0] for x in r[1]]
        a, b = v[len(v) // 3], v[2 * len(v) // 3]
        if isinstance(a, float):
            a, b = round(a, 0), round(b, 0)
        return a, b

    def prefixes(self, t, c):
        r = self.run("SELECT substr(%s,1,3) p, COUNT(*) FROM %s GROUP BY 1 HAVING COUNT(*) BETWEEN 2 AND 8 ORDER BY 2 DESC" % (c, t))
        if not r:
            return []
        return [x[0] for x in r[1] if x[0] and x[0].strip() == x[0] and "'" not in x[0]][:3]

    # ---------------------------------------------------------------- movimento (nível 2–5)
    def fact_tasks(self, f):
        t = f["t"]
        fa = "f"
        dc = f.get("date")
        for cc, cn in f.get("cats", {}).items():
            vals = self.distinct(t, cc, 2, 12)
            if vals:
                self.add(2, "%s por %s" % (f["pl"].capitalize(), cn),
                         "%s %s tem por %s? %s e quantidade, da maior pra menor." % (quantos(f), f["pl"], cn, cn.capitalize()),
                         "SELECT %s, COUNT(*) AS qtd FROM %s GROUP BY %s ORDER BY qtd DESC" % (cc, t, cc),
                         "GROUP BY %s e COUNT(*)." % cc, "GROUP BY", ordered=True, keys=[2])
                for v, c in vals[:4]:
                    self.add(1, "%s: %s" % (f["pl"].capitalize(), v),
                             "%s %s são de %s \"%s\"? Só o número." % (quantos(f), f["pl"], cn, v),
                             "SELECT COUNT(*) AS total FROM %s WHERE %s = %s" % (t, cc, sq(v)), "COUNT(*) com WHERE.", "COUNT")
                for (ex, mn, dec) in f.get("meas", []):
                    e2 = ex.replace("p.", "XX.")
                    if "XX." in e2:
                        continue
                    exs = ex.replace("f.", "")
                    self.add(2, "%s por %s" % (mn.capitalize(), cn),
                             "Soma d%s %s por %s: %s e total%s, do maior pro menor." % ("o", mn, cn, cn, " com %d casas" % dec if dec else ""),
                             "SELECT %s, ROUND(SUM(%s), %d) AS total FROM %s GROUP BY %s ORDER BY total DESC" % (cc, exs, dec, t, cc),
                             "SUM(%s) com GROUP BY %s." % (exs, cc), "SUM", ordered=True, keys=[2])
                    self.add(2, "Média de %s por %s" % (mn, cn),
                             "Qual a média de %s por %s? %s e média com 2 casas, da maior pra menor." % (mn, cn, cn.capitalize()),
                             "SELECT %s, ROUND(AVG(%s), 2) AS media FROM %s GROUP BY %s ORDER BY media DESC" % (cc, exs, t, cc),
                             "AVG() com GROUP BY.", "AVG", ordered=True, keys=[2])
                    if len(vals) >= 3:
                        self.add(3, "%s com %s acima de..." % (cn.capitalize(), mn),
                                 "Quais %s têm mais de %s de %s somado? %s e total%s, do maior pro menor." % (
                                     cn + "s" if not cn.endswith("s") else cn, self.mid_sum(t, cc, exs, dec), mn, cn.capitalize(), " com %d casas" % dec if dec else ""),
                                 "SELECT %s, ROUND(SUM(%s), %d) AS total FROM %s GROUP BY %s HAVING SUM(%s) > %s ORDER BY total DESC"
                                 % (cc, exs, dec, t, cc, exs, self.mid_sum(t, cc, exs, dec, raw=True)),
                                 "Filtro depois de agrupar é HAVING, não WHERE.", "HAVING", ordered=True, keys=[2])
        self.fact_advanced(f)
        if dc:
            dd = self.dcol(t, dc)
            ms = self.months(t, dc)
            if len(ms) >= 2:
                self.add(2, "%s por mês" % f["pl"].capitalize(),
                         "%s %s por mês? Mês (AAAA-MM) e quantidade, em ordem de mês." % (quantos(f), f["pl"]),
                         "SELECT strftime('%%Y-%%m', %s) AS mes, COUNT(*) AS qtd FROM %s WHERE %s IS NOT NULL GROUP BY mes ORDER BY mes" % (dc, t, dc),
                         "strftime('%Y-%m', data) dá o mês; GROUP BY mes.", "strftime", ordered=True, keys=[1])
                if self.max >= 4:
                    self.add(4, "%s: mês contra mês anterior" % f["pl"].capitalize(),
                             "Quero ver %s por mês e quanto mudou do mês anterior: mês (AAAA-MM), quantidade e diferença pro mês de antes (o 1º mês fica vazio), em ordem de mês." % f["pl"],
                             "SELECT mes, qtd, qtd - LAG(qtd) OVER (ORDER BY mes) AS dif FROM (SELECT strftime('%%Y-%%m', %s) AS mes, COUNT(*) AS qtd FROM %s WHERE %s IS NOT NULL GROUP BY mes) ORDER BY mes" % (dc, t, dc),
                             "LAG(qtd) OVER (ORDER BY mes) pega o valor do mês anterior.", "LAG", ordered=True, keys=[1])
                    self.add(4, "%s acumulado no ano" % f["pl"].capitalize(),
                             "%s por mês e o acumulado até cada mês: mês (AAAA-MM), quantidade e acumulado, em ordem de mês." % f["pl"].capitalize(),
                             "SELECT mes, qtd, SUM(qtd) OVER (ORDER BY mes) AS acumulado FROM (SELECT strftime('%%Y-%%m', %s) AS mes, COUNT(*) AS qtd FROM %s WHERE %s IS NOT NULL GROUP BY mes) ORDER BY mes" % (dc, t, dc),
                             "SUM(qtd) OVER (ORDER BY mes) vai somando.", "janela", ordered=True, keys=[1])
            for cc, cn in list(f.get("cats", {}).items())[:2]:
                vals = self.distinct(t, cc, 2, 12)
                for v, c in vals[:2]:
                    for mo in ms[-2:]:
                        y, m = mo.split("-")
                        self.add(1, "%s %s em %s/%s" % (f["pl"].capitalize(), v, m, y),
                                 "%s %s de %s \"%s\" teve em %s/%s? Só o número." % (quantos(f), f["pl"], cn, v, m, y),
                                 "SELECT COUNT(*) AS total FROM %s WHERE %s = %s AND %s LIKE '%s%%'" % (t, cc, sq(v), dc, mo),
                                 "Duas condições com AND: a categoria e o mês.", "AND")
            for mo in ms[-5:]:
                y, m = mo.split("-")
                self.add(1, "%s em %s/%s" % (f["pl"].capitalize(), m, y),
                         "%s %s teve em %s/%s? Só o número." % (quantos(f), f["pl"], m, y),
                         "SELECT COUNT(*) AS total FROM %s WHERE %s LIKE '%s%%'" % (t, dc, mo),
                         "Data é texto: LIKE '%s%%' pega o mês." % mo, "datas")
                for (ex, mn, dec) in f.get("meas", []):
                    if "p." in ex:
                        continue
                    exs = ex.replace("f.", "")
                    self.add(2, "%s em %s/%s" % (mn.capitalize(), m, y),
                             "Qual foi o total de %s em %s/%s? Só o número%s." % (mn, m, y, ", com %d casas" % dec if dec else ""),
                             "SELECT ROUND(SUM(%s), %d) AS total FROM %s WHERE %s LIKE '%s%%'" % (exs, dec, t, dc, mo),
                             "SUM() com WHERE no mês.", "SUM")
            for (ex, mn, dec) in f.get("meas", []):
                if "p." in ex or len(ms) < 2:
                    continue
                exs = ex.replace("f.", "")
                self.add(2, "%s por mês" % mn.capitalize(),
                         "Total de %s por mês: mês (AAAA-MM) e total%s, em ordem de mês." % (mn, " com %d casas" % dec if dec else ""),
                         "SELECT strftime('%%Y-%%m', %s) AS mes, ROUND(SUM(%s), %d) AS total FROM %s WHERE %s IS NOT NULL GROUP BY mes ORDER BY mes" % (dc, exs, dec, t, dc),
                         "strftime + SUM + GROUP BY.", "strftime", ordered=True, keys=[1])
                if self.max >= 4:
                    self.add(4, "Mês campeão de %s" % mn,
                             "Em que mês teve mais %s? Mês (AAAA-MM) e total%s. Use uma CTE (WITH) com o total de cada mês." % (mn, " com %d casas" % dec if dec else ""),
                             "WITH m AS (SELECT strftime('%%Y-%%m', %s) AS mes, ROUND(SUM(%s), %d) AS total FROM %s WHERE %s IS NOT NULL GROUP BY mes) SELECT mes, total FROM m WHERE total = (SELECT MAX(total) FROM m)" % (dc, exs, dec, t, dc),
                             "WITH m AS (...) SELECT ... FROM m WHERE total = (SELECT MAX(total) FROM m).", "CTE")
        if f.get("dur"):
            a, b, dn = f["dur"]
            da, db_ = self.dcol(t, a), self.dcol(t, b)
            self.add(3, "Média de %s" % dn,
                     "Em média, quantos %s? Considere só quem tem as duas datas. Um número com 1 casa." % dn,
                     "SELECT ROUND(AVG(julianday(%s) - julianday(%s)), 1) AS media FROM %s WHERE %s IS NOT NULL AND %s IS NOT NULL" % (db_, da, t, a, b),
                     "julianday(fim) - julianday(início) dá os dias.", "julianday")
            for cc, cn in f.get("cats", {}).items():
                if self.distinct(t, cc, 2, 12):
                    self.add(3, "%s por %s" % (dn.capitalize(), cn),
                             "Média de %s por %s (só quem tem as duas datas): %s e média com 1 casa, da menor pra maior." % (dn, cn, cn),
                             "SELECT %s, ROUND(AVG(julianday(%s) - julianday(%s)), 1) AS media FROM %s WHERE %s IS NOT NULL AND %s IS NOT NULL GROUP BY %s ORDER BY media" % (cc, db_, da, t, a, b, cc),
                             "julianday + AVG + GROUP BY.", "julianday", ordered=True, keys=[2])
            r = self.run("SELECT COUNT(*) FROM %s WHERE %s IS NULL" % (t, b))
            if r and r[1][0][0] > 0:
                self.add(1, "%s em aberto" % f["pl"].capitalize(),
                         "%s %s ainda estão sem %s? Só o número." % (quantos(f), f["pl"], b.replace("_", " ")),
                         "SELECT COUNT(*) AS total FROM %s WHERE %s IS NULL" % (t, b), "Sem data = NULL: IS NULL.", "IS NULL")
        for (fk, pt) in f.get("parents", []):
            pe = self.ents.get(pt)
            if not pe or not self.uniq_name(pe):
                continue
            self.parent_tasks(f, fk, pe)

    def fact_advanced(self, f):
        t, dc = f["t"], f.get("date")
        for cc, cn in f.get("cats", {}).items():
            vals = self.distinct(t, cc, 2, 12)
            if not vals:
                continue
            self.add(3, "%% de %s por %s" % (f["pl"], cn),
                     "Que %% d%s %s é de cada %s? %s e %% com 1 casa, do maior pro menor. (Dica: divida pela contagem total numa subconsulta.)" % (art(f), f["pl"], cn, cn.capitalize()),
                     "SELECT %s, ROUND(100.0 * COUNT(*) / (SELECT COUNT(*) FROM %s), 1) AS pct FROM %s GROUP BY %s ORDER BY pct DESC" % (cc, t, t, cc),
                     "100.0 * COUNT(*) / (SELECT COUNT(*) FROM tabela). O 100.0 evita divisão inteira.", "subconsulta", ordered=True, keys=[2])
            for (ex, mn, dec) in f.get("meas", []):
                if "p." in ex:
                    continue
                exs = ex.replace("f.", "")
                casas = " com %d casas" % dec if dec else ""
                self.add(4, "Ranking de %s por %s" % (cn, mn),
                         "Ranking de %s por %s somado: %s, total%s e posição (RANK), do 1º ao último." % (cn if cn.endswith("s") else cn + "s", mn, cn, casas),
                         "SELECT %s, ROUND(SUM(%s), %d) AS total, RANK() OVER (ORDER BY SUM(%s) DESC) AS pos FROM %s GROUP BY %s ORDER BY pos" % (cc, exs, dec, exs, t, cc),
                         "RANK() OVER (ORDER BY SUM(...) DESC) com GROUP BY.", "RANK", ordered=True, keys=[3])
                self.add(4, "%s: cada um contra a média" % cn.capitalize(),
                         "Para cada %s, o total de %s e quanto fica acima ou abaixo da média dos %s: %s, total e diferença (as duas com %d casas), do maior total pro menor."
                         % (cn, mn, cn if cn.endswith("s") else cn + "s", cn, max(dec, 2)),
                         "WITH g AS (SELECT %s, SUM(%s) AS s FROM %s GROUP BY %s) SELECT %s, ROUND(s, %d) AS total, ROUND(s - (SELECT AVG(s) FROM g), %d) AS dif FROM g ORDER BY total DESC"
                         % (cc, exs, t, cc, cc, max(dec, 2), max(dec, 2)),
                         "CTE com o total por grupo e (SELECT AVG(s) FROM g) para a média.", "CTE", ordered=True, keys=[2])
            if dc and len(self.months(t, dc)) >= 3:
                v = vals[0][0]
                self.add(3, "%s \"%s\" por mês" % (f["pl"].capitalize(), v),
                         "%s %s de %s \"%s\" por mês? Mês (AAAA-MM) e quantidade, em ordem de mês." % (quantos(f), f["pl"], cn, v),
                         "SELECT strftime('%%Y-%%m', %s) AS mes, COUNT(*) AS qtd FROM %s WHERE %s = %s GROUP BY mes ORDER BY mes" % (dc, t, cc, sq(v)),
                         "WHERE antes do GROUP BY filtra as linhas.", "strftime", ordered=True, keys=[1])
                self.add(4, "%s: mês mais forte de cada %s" % (f["pl"].capitalize(), cn),
                         "Para cada %s, qual foi o mês com mais %s? %s, mês (AAAA-MM) e quantidade, em ordem de %s. Se empatar, o mês mais antigo."
                         % (cn, f["pl"], cn.capitalize(), cn),
                         "SELECT %s, mes, qtd FROM (SELECT %s, strftime('%%Y-%%m', %s) AS mes, COUNT(*) AS qtd, ROW_NUMBER() OVER (PARTITION BY %s ORDER BY COUNT(*) DESC, strftime('%%Y-%%m', %s)) AS rn FROM %s WHERE %s IS NOT NULL GROUP BY %s, mes) WHERE rn = 1 ORDER BY %s"
                         % (cc, cc, dc, cc, dc, t, dc, cc, cc),
                         "GROUP BY grupo e mês; ROW_NUMBER() OVER (PARTITION BY grupo ORDER BY COUNT(*) DESC); fica com rn = 1.", "ROW_NUMBER", ordered=True, keys=[1])
        if dc and len(self.months(t, dc)) >= 4:
            self.add(5, "Média móvel de %s" % f["pl"],
                     "%s por mês com a média móvel de 3 meses (o mês e os 2 anteriores): mês (AAAA-MM), quantidade e média com 1 casa, em ordem de mês." % f["pl"].capitalize(),
                     "SELECT mes, qtd, ROUND(AVG(qtd) OVER (ORDER BY mes ROWS BETWEEN 2 PRECEDING AND CURRENT ROW), 1) AS media FROM (SELECT strftime('%%Y-%%m', %s) AS mes, COUNT(*) AS qtd FROM %s WHERE %s IS NOT NULL GROUP BY mes) ORDER BY mes" % (dc, t, dc),
                     "AVG(qtd) OVER (ORDER BY mes ROWS BETWEEN 2 PRECEDING AND CURRENT ROW).", "média móvel", ordered=True, keys=[1])
            for (ex, mn, dec) in f.get("meas", []):
                if "p." in ex:
                    continue
                exs = ex.replace("f.", "")
                casas = " com %d casas" % dec if dec else ""
                self.add(4, "%s acumulado" % mn.capitalize(),
                         "Total de %s por mês e o acumulado: mês (AAAA-MM), total e acumulado (os dois%s), em ordem de mês." % (mn, casas or " inteiros"),
                         "SELECT mes, ROUND(s, %d) AS total, ROUND(SUM(s) OVER (ORDER BY mes), %d) AS acumulado FROM (SELECT strftime('%%Y-%%m', %s) AS mes, SUM(%s) AS s FROM %s WHERE %s IS NOT NULL GROUP BY mes) ORDER BY mes" % (dec, dec, dc, exs, t, dc),
                         "SUM(s) OVER (ORDER BY mes) vai somando mês a mês.", "janela", ordered=True, keys=[1])
                self.add(5, "%s: variação em %%" % mn.capitalize(),
                         "Total de %s por mês e a variação em %% contra o mês anterior: mês (AAAA-MM), total%s e %% com 1 casa (o 1º mês fica vazio), em ordem de mês." % (mn, casas),
                         "SELECT mes, ROUND(s, %d) AS total, ROUND(100.0 * (s - LAG(s) OVER (ORDER BY mes)) / LAG(s) OVER (ORDER BY mes), 1) AS pct FROM (SELECT strftime('%%Y-%%m', %s) AS mes, SUM(%s) AS s FROM %s WHERE %s IS NOT NULL GROUP BY mes) ORDER BY mes" % (dec, dc, exs, t, dc),
                         "LAG(s) OVER (ORDER BY mes) é o mês anterior; (s - anterior) / anterior * 100.", "LAG", ordered=True, keys=[1])

    def mid_sum(self, t, cc, exs, dec, raw=False):
        r = self.run("SELECT SUM(%s) FROM %s GROUP BY %s ORDER BY 1" % (exs, t, cc))
        v = [x[0] for x in r[1] if x[0] is not None]
        mid = v[len(v) // 2] if v else 0
        th = round(mid, 0)
        if raw:
            return th
        return money(th) if dec else str(int(th))

    def parent_tasks(self, f, fk, pe):
        t, pt, pn = f["t"], pe["t"], pe["name"]
        psg, ppl = pe["sg"], pe["pl"]
        j = "FROM %s f JOIN %s p ON p.id = f.%s" % (t, pt, fk)
        self.add(2, "%s por %s" % (f["pl"].capitalize(), psg),
                 "%s %s cada %s tem? Nome d%s %s e quantidade, do que tem mais pro que tem menos (só quem tem pelo menos 1)." % (quantos(f), f["pl"], psg, pe["g"], psg),
                 "SELECT p.%s, COUNT(*) AS qtd %s GROUP BY p.id, p.%s ORDER BY qtd DESC" % (pn, j, pn),
                 "JOIN %s pelo %s, GROUP BY e COUNT(*)." % (pt, fk), "JOIN", ordered=True, keys=[2])
        # quem não tem nenhum
        self.add(3, "%s sem %s" % (ppl.capitalize(), f["pl"]),
                 "Quais %s não têm nenhum%s %s? Só o nome." % (ppl, "a" if f["g"] == "a" else "", f["sg"]),
                 "SELECT p.%s FROM %s p WHERE NOT EXISTS (SELECT 1 FROM %s f WHERE f.%s = p.id)" % (pn, pt, t, fk),
                 "NOT EXISTS (SELECT 1 FROM %s WHERE ... = p.id) ou LEFT JOIN ... WHERE f.id IS NULL." % t, "LEFT JOIN")
        for cc, cn in f.get("cats", {}).items():
            vals = self.distinct(t, cc, 2, 12)
            for v, c in vals[:2]:
                self.add(2, "%s com %s %s" % (ppl.capitalize(), cn, v),
                         "Quais %s têm %s com %s \"%s\"? Nome, sem repetir." % (ppl, f["pl"], cn, v),
                         "SELECT DISTINCT p.%s %s WHERE f.%s = %s" % (pn, j, cc, sq(v)),
                         "JOIN + WHERE + DISTINCT (um %s pode aparecer várias vezes)." % psg, "JOIN")
        for (ex, mn, dec) in f.get("meas", []):
            ro = "ROUND(SUM(%s), %d)" % (ex, dec)
            casas = " com %d casas" % dec if dec else ""
            for n in (3, 5):
                self.add(3, "Top %d %s em %s" % (n, ppl, mn),
                         "Quais %s %d %s com mais %s? Nome e total%s, do maior pro menor." % (art(pe), n, ppl, mn, casas),
                         "SELECT p.%s, %s AS total %s GROUP BY p.id, p.%s ORDER BY total DESC LIMIT %d" % (pn, ro, j, pn, n),
                         "JOIN, GROUP BY, SUM, ORDER BY DESC e LIMIT %d." % n, "JOIN", ordered=True, keys=[2], limit=True)
            self.add(3, "%s com muito %s" % (ppl.capitalize(), mn),
                     "Quais %s passam de %s em %s? Nome e total%s, do maior pro menor." % (ppl, self.parent_mid(f, fk, pe, ex, dec), mn, casas),
                     "SELECT p.%s, %s AS total %s GROUP BY p.id, p.%s HAVING SUM(%s) > %s ORDER BY total DESC" % (pn, ro, j, pn, ex, self.parent_mid(f, fk, pe, ex, dec, raw=True)),
                     "GROUP BY com HAVING SUM(...) > valor.", "HAVING", ordered=True, keys=[2])
            self.add(3, "Média de %s por %s" % (mn, psg),
                     "Em cada %s, qual a média de %s por %s? Nome d%s %s e média com 2 casas, da maior pra menor." % (psg, mn, f["sg"], pe["g"], psg),
                     "SELECT p.%s, ROUND(AVG(%s), 2) AS media %s GROUP BY p.id, p.%s ORDER BY media DESC" % (pn, ex, j, pn),
                     "AVG() com JOIN e GROUP BY.", "AVG", ordered=True, keys=[2])
            if self.max >= 4:
                self.add(4, "Ranking de %s por %s" % (ppl, mn),
                         "Ranking d%s %s por %s: nome, total%s e posição com RANK, do 1º ao último." % (art(pe), ppl, mn, casas),
                         "SELECT p.%s, %s AS total, RANK() OVER (ORDER BY SUM(%s) DESC) AS pos %s GROUP BY p.id, p.%s ORDER BY pos" % (pn, ro, ex, j, pn),
                         "RANK() OVER (ORDER BY SUM(...) DESC) junto com GROUP BY.", "RANK", ordered=True, keys=[3])
                self.add(4, "%s acima da média" % ppl.capitalize(),
                         "Quais %s têm %s acima da média d%s %s? Nome e total%s, do maior pro menor. Dica: CTE com o total de cada um." % (ppl, mn, art(pe), ppl, casas),
                         "WITH t AS (SELECT p.%s AS nome, SUM(%s) AS s %s GROUP BY p.id, p.%s) SELECT nome, ROUND(s, %d) AS total FROM t WHERE s > (SELECT AVG(s) FROM t) ORDER BY total DESC" % (pn, ex, j, pn, dec),
                         "WITH t AS (total por %s) e compare com (SELECT AVG(...) FROM t)." % psg, "CTE", ordered=True, keys=[2])
            if self.max >= 5:
                self.add(5, "Fatia de cada %s" % psg,
                         "Que %% d%s %s total vem de cada %s? Nome e %% com 1 casa, do maior pro menor (só quem tem algum)." % ("o", mn, psg),
                         "SELECT p.%s, ROUND(100.0 * SUM(%s) / SUM(SUM(%s)) OVER (), 1) AS pct %s GROUP BY p.id, p.%s ORDER BY pct DESC" % (pn, ex, ex, j, pn),
                         "SUM(SUM(x)) OVER () = total geral, dentro do GROUP BY.", "janela", ordered=True, keys=[2])
                self.add(5, "Ranking denso de %s" % ppl,
                         "Ranking d%s %s por %s sem pular posição no empate (DENSE_RANK): nome, total%s e posição, do 1º ao último." % (art(pe), ppl, mn, casas),
                         "SELECT p.%s, %s AS total, DENSE_RANK() OVER (ORDER BY %s DESC) AS pos %s GROUP BY p.id, p.%s ORDER BY pos" % (pn, ro, ro, j, pn),
                         "DENSE_RANK() não pula número depois de empate.", "DENSE_RANK", ordered=True, keys=[3])
        # pedidos de um pai específico (muita variedade nas empresas pequenas)
        r = self.run("SELECT p.%s, COUNT(*) c %s GROUP BY p.id, p.%s HAVING c BETWEEN 2 AND 25 ORDER BY c DESC" % (pn, j, pn))
        picks = [x[0] for x in r[1]] if r else []
        self.rng.shuffle(picks)
        dc = f.get("date")
        for name in picks[:6]:
            if "'" in str(name):
                continue
            cols = ["f.%s" % dc] if dc else []
            meas = [m for m in f.get("meas", []) if "p." not in m[0]]
            if meas:
                cols.append(meas[0][0])
            for cc in list(f.get("cats", {}).keys())[:1]:
                cols.append("f." + cc)
            if cols:
                desc = ", ".join([("data" if c.endswith("." + str(dc)) else (meas[0][1] if meas and c == meas[0][0] else f["cats"].get(c[2:], c[2:]))) for c in cols])
                self.add(2, "%s de %s" % (f["pl"].capitalize(), name),
                         "Me mostra %s %s d%s %s \"%s\": %s." % (todos(f), f["pl"], pe["g"], psg, name, desc),
                         "SELECT %s %s WHERE p.%s = %s" % (", ".join(cols), j, pn, sq(name)),
                         "JOIN %s e WHERE p.%s = '...'." % (pt, pn), "JOIN")
            self.add(2, "%s: quantos %s" % (name, f["pl"]),
                     "%s %s %s \"%s\" tem? Só o número." % (quantos(f), f["pl"], "o" if pe["g"] == "o" else "a", name),
                     "SELECT COUNT(*) AS total %s WHERE p.%s = %s" % (j, pn, sq(name)), "JOIN + WHERE + COUNT(*).", "JOIN")
            for (ex, mn, dec) in f.get("meas", [])[:1]:
                self.add(2, "%s: total de %s" % (name, mn),
                         "Qual o total de %s d%s %s \"%s\"? Só o número%s." % (mn, pe["g"], psg, name, ", com %d casas" % dec if dec else ""),
                         "SELECT ROUND(SUM(%s), %d) AS total %s WHERE p.%s = %s" % (ex, dec, j, pn, sq(name)), "SUM com JOIN e WHERE.", "SUM")
        self.add(2, "%s diferentes com %s" % (ppl.capitalize(), f["pl"]),
                 "%s %s diferentes aparecem em %s? Só o número." % (quantos(pe), ppl, f["pl"]),
                 "SELECT COUNT(DISTINCT %s) AS total FROM %s" % (fk, t), "COUNT(DISTINCT coluna) conta sem repetir.", "DISTINCT")
        if self.max >= 3:
            self.add(3, "%s com e sem %s" % (ppl.capitalize(), f["pl"]),
                     "Lista %s %s com quantos %s cada um tem, incluindo quem tem zero. Nome e quantidade, do maior pro menor." % (todos(pe), ppl, f["pl"]),
                     "SELECT p.%s, COUNT(f.%s) AS qtd FROM %s p LEFT JOIN %s f ON f.%s = p.id GROUP BY p.id, p.%s ORDER BY qtd DESC" % (pn, fk, pt, t, fk, pn),
                     "LEFT JOIN mantém quem não tem par; COUNT(f.coluna) conta zero para eles.", "LEFT JOIN", ordered=True, keys=[2])
        if dc:
            for mo in self.months(t, dc)[-3:]:
                y, m = mo.split("-")
                self.add(2, "%s de %s/%s por %s" % (f["pl"].capitalize(), m, y, psg),
                         "%s %s cada %s teve em %s/%s? Nome e quantidade, do maior pro menor (só quem teve)." % (quantos(f), f["pl"], psg, m, y),
                         "SELECT p.%s, COUNT(*) AS qtd %s WHERE f.%s LIKE '%s%%' GROUP BY p.id, p.%s ORDER BY qtd DESC" % (pn, j, dc, mo, pn),
                         "JOIN + WHERE no mês + GROUP BY.", "JOIN", ordered=True, keys=[2])
            if self.max >= 5:
                self.add(5, "Último %s de cada %s" % (f["sg"], psg),
                         "Qual a data d%s último %s de cada %s? Nome e data, da mais recente pra mais antiga (só quem tem)." % ("o", f["sg"], psg),
                         "SELECT p.%s, MAX(%s) AS ultimo %s GROUP BY p.id, p.%s ORDER BY ultimo DESC" % (pn, self.dcol(t, dc, "f"), j, pn),
                         "MAX(data) com GROUP BY dá o mais recente.", "MAX", ordered=True, keys=[2])

    def parent_mid(self, f, fk, pe, ex, dec, raw=False):
        r = self.run("SELECT SUM(%s) FROM %s f JOIN %s p ON p.id = f.%s GROUP BY p.id ORDER BY 1" % (ex, f["t"], pe["t"], fk))
        v = [x[0] for x in r[1] if x[0] is not None] if r else [0]
        th = round(v[int(len(v) * 0.75)] if v else 0, 0)
        if raw:
            return th
        return money(th) if dec else str(int(th))


def main():
    comps = json.load(open(os.path.join(DATA, "empresas.json"), encoding="utf-8"))
    comps = comps if isinstance(comps, list) else list(comps.values())
    os.makedirs(OUT, exist_ok=True)
    total = 0
    for c in comps:
        co = c["id"]
        if co not in MAPA:
            continue
        fixed = json.load(open(os.path.join(DATA, co + ".json"), encoding="utf-8"))
        g = Gen(co, MAPA[co], c, fixed)
        tasks = g.gen_all()
        json.dump(tasks, open(os.path.join(OUT, co + ".json"), "w", encoding="utf-8"), ensure_ascii=False, indent=0)
        lv = {}
        for t in tasks:
            lv[t["lvl"]] = lv.get(t["lvl"], 0) + 1
        total += len(tasks)
        print("%-10s %4d pedidos  %s" % (co, len(tasks), dict(sorted(lv.items()))))
    print("total", total)


if __name__ == "__main__":
    main()
