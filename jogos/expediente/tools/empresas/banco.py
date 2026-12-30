"""Banco Moeda Roxa: banco digital em São Paulo (grande, níveis 2–5)."""
import random, datetime as dt
from valida import inserts, pessoa, Pedidos

META = dict(
    id='banco', name='Banco Moeda Roxa', size='grande', ramo='Banco digital',
    pitch='Banco digital com milhões de PIX por dia. Risco quer pegar fraude, compliance quer rastrear dinheiro e a diretoria quer tudo para ontem.',
    learn='CTE, funções de janela, LAG, NTILE, média móvel, CTE recursiva, gaps and islands, deduplicação',
    pay=300, per_day=7, base_lvl=2, max_lvl=5, today='2026-12-30', color='#8b5cf6', color2='#5b21b6',
    boss='vania', help='hiro',
    people=[
        dict(id='vania', name='Vânia', role='Diretora executiva', look='x07', trait='perfeccionista', likes='livro', floor=8),
        dict(id='leticia', name='Letícia', role='Head de dados', look='x01', trait='focado', likes='cha', floor=4),
        dict(id='hiro', name='Hiro', role='Engenheiro de dados sênior', look='x02', trait='mentor', likes='cafe', floor=4),
        dict(id='bruna', name='Bruna', role='Analista de risco', look='x03', trait='cafeinado', likes='cafe', floor=3),
        dict(id='albuquerque', name='Dr. Albuquerque', role='Compliance', look='x00', trait='ansioso', likes='cha', floor=3),
        dict(id='teo', name='Téo', role='Product manager', look='x04', trait='festeiro', likes='doce', floor=6),
    ],
    floors=[dict(name='Saguão', kind='frente'), dict(name='Atendimento', kind='escritorio'), dict(name='Servidores', kind='servidores'),
            dict(name='Risco e compliance', kind='escritorio'), dict(name='Dados', kind='dados'), dict(name='Copa', kind='copa'),
            dict(name='Produto', kind='escritorio'), dict(name='Reuniões', kind='reuniao'), dict(name='Diretoria', kind='diretoria')],
    player_floor=4,
)

UFS = ['SP'] * 9 + ['RJ'] * 4 + ['MG'] * 4 + ['PR', 'RS', 'SC', 'BA', 'BA', 'PE', 'CE', 'DF', 'GO', 'AM', 'PA']
ENTRA = ('pix_recebido', 'deposito', 'salario')


def ts(d, h, m, s):
    return f'{d.isoformat()} {h:02d}:{m:02d}:{s:02d}'


def build():
    r = random.Random(6107)
    sql = ['''CREATE TABLE clientes (id INTEGER PRIMARY KEY, nome TEXT, uf TEXT, nascimento TEXT, score INTEGER);
CREATE TABLE contas (id INTEGER PRIMARY KEY, cliente_id INTEGER, tipo TEXT, aberta_em TEXT);
CREATE TABLE transacoes (id INTEGER PRIMARY KEY, conta_id INTEGER, tipo TEXT, valor REAL, em TEXT, contraparte_id INTEGER);
CREATE TABLE cartoes (id INTEGER PRIMARY KEY, conta_id INTEGER, limite REAL, bloqueado INTEGER);
CREATE TABLE faturas (id INTEGER PRIMARY KEY, cartao_id INTEGER, mes TEXT, valor REAL, vence_em TEXT, paga_em TEXT);
CREATE TABLE alertas (id INTEGER PRIMARY KEY, transacao_id INTEGER, regra TEXT, em TEXT);
CREATE TABLE funcionarios (id INTEGER PRIMARY KEY, nome TEXT, cargo TEXT, gerente_id INTEGER);''']
    usados = set()
    cli = []
    for i in range(1, 401):
        cli.append((i, pessoa(r, usados), r.choice(UFS), (dt.date(1950, 1, 1) + dt.timedelta(days=r.randint(0, 19500))).isoformat(),
                    max(300, min(950, int(r.gauss(640, 140))))))
    sql.append(inserts('clientes', ['id', 'nome', 'uf', 'nascimento', 'score'], cli))
    contas = []
    cid = 1
    for c in cli:
        tipos = ['corrente'] if r.random() < .6 else (['corrente', 'poupança'] if r.random() < .85 else ['poupança'])
        for tp in tipos:
            contas.append((cid, c[0], tp, (dt.date(2021, 1, 1) + dt.timedelta(days=int(r.triangular(0, 2150, 1900)))).isoformat())); cid += 1
    sql.append(inserts('contas', ['id', 'cliente_id', 'tipo', 'aberta_em'], contas))
    correntes = [c for c in contas if c[1] and c[2] == 'corrente' and c[3] < '2026-10-01']
    ids_corr = [c[0] for c in correntes]
    dono = {c[0]: c[1] for c in contas}
    tx = []
    inicio = dt.date(2026, 10, 1)
    fortes = set(r.sample(ids_corr, 40))      # contas muito ativas
    debito_fiel = set(r.sample(ids_corr, 12))  # compram no débito quase todo dia
    for c in correntes:
        n = r.randint(25, 45) if c[0] in fortes else r.randint(3, 16)
        for _ in range(n):
            d = inicio + dt.timedelta(days=r.randint(0, 89))
            tp = r.choices(['pix_enviado', 'pix_recebido', 'compra_debito', 'deposito', 'salario', 'boleto'], weights=[26, 22, 30, 6, 6, 10])[0]
            v = {'pix_enviado': r.lognormvariate(5, 1.1), 'pix_recebido': r.lognormvariate(5, 1.1), 'compra_debito': r.lognormvariate(4, .8),
                 'deposito': r.uniform(100, 3000), 'salario': r.uniform(1800, 12000), 'boleto': r.uniform(60, 900)}[tp]
            contra = None
            if tp in ('pix_enviado', 'pix_recebido') and r.random() < .05:
                contra = r.choice(ids_corr)
                if contra == c[0]:
                    contra = None
            tx.append([c[0], tp, round(v, 2), ts(d, r.randint(6, 23), r.randint(0, 59), r.randint(0, 59)), contra])
    for c in debito_fiel:
        d = inicio + dt.timedelta(days=r.randint(0, 40))
        for k in range(r.randint(8, 30)):
            if r.random() < .85:
                tx.append([c, 'compra_debito', round(r.lognormvariate(3.6, .7), 2), ts(d, r.randint(8, 21), r.randint(0, 59), r.randint(0, 59)), None])
            d += dt.timedelta(days=1)
    # pix entre contas do mesmo cliente
    pares = [(a[0], b[0]) for a in contas for b in contas if a[1] == b[1] and a[0] < b[0]]
    for a, b in r.sample(pares, 14):
        d = inicio + dt.timedelta(days=r.randint(0, 89))
        tx.append([a, 'pix_enviado', round(r.uniform(50, 2000), 2), ts(d, r.randint(8, 22), r.randint(0, 59), r.randint(0, 59)), b])
    # caminho do dinheiro: 3 suspeitas mandam em cadeia
    cadeias = []
    for _ in range(3):
        ch = r.sample(ids_corr, 6)
        cadeias.append(ch[0])
        d = dt.date(2026, 11, 3) + dt.timedelta(days=r.randint(0, 20))
        val = round(r.uniform(9000, 20000), 2)
        for x, y in zip(ch, ch[1:]):
            tx.append([x, 'pix_enviado', val, ts(d, 2, r.randint(0, 59), r.randint(0, 59)), y])
            tx.append([y, 'pix_recebido', val, ts(d, 2, r.randint(0, 59), r.randint(0, 59)), x])
            val = round(val * .93, 2)
            d += dt.timedelta(days=1)
    # rajadas: 3+ transações em menos de 10 minutos
    rajadas = r.sample(ids_corr, 7)
    for c in rajadas:
        d = inicio + dt.timedelta(days=r.randint(0, 89))
        h, m = r.randint(0, 4), r.randint(0, 45)
        for k in range(r.randint(3, 5)):
            tx.append([c, 'pix_enviado', round(r.uniform(400, 2500), 2), ts(d, h, m + k * 2, r.randint(0, 59)), None])
    tx.sort(key=lambda x: x[3])
    # o app duplicou algumas transações (mesma conta, tipo e valor, segundos depois)
    dups = []
    for t in r.sample(tx, 26):
        base = dt.datetime.fromisoformat(t[3]) + dt.timedelta(seconds=r.randint(3, 40))
        dups.append([t[0], t[1], t[2], base.strftime('%Y-%m-%d %H:%M:%S'), t[4]])
    tx += dups
    tx.sort(key=lambda x: x[3])
    tx = [[i + 1] + t for i, t in enumerate(tx)]
    sql.append(inserts('transacoes', ['id', 'conta_id', 'tipo', 'valor', 'em', 'contraparte_id'], tx))
    cartoes = []
    for k, c in enumerate([c for c in contas if c[2] == 'corrente']):
        cartoes.append((k + 1, c[0], float(r.choice([500, 1000, 1500, 2500, 4000, 8000, 15000])), 1 if r.random() < .06 else 0))
    sql.append(inserts('cartoes', ['id', 'conta_id', 'limite', 'bloqueado'], cartoes))
    score = {c[0]: c[4] for c in cli}
    fat = []
    fid = 1
    for ca in cartoes:
        sc = score[dono[ca[1]]]
        caloteiro = r.random() < (.35 if sc < 500 else .12 if sc < 700 else .04)
        for m in range(7, 13):
            venc = dt.date(2026, m, 10)
            v = round(min(ca[2], r.lognormvariate(6, .9)), 2)
            if venc > dt.date(2026, 12, 30):
                pago = None
            elif caloteiro and r.random() < .6:
                pago = None if r.random() < .6 else venc + dt.timedelta(days=r.randint(3, 40))
            else:
                pago = venc - dt.timedelta(days=r.randint(0, 6)) if r.random() < .85 else venc + dt.timedelta(days=r.randint(1, 15))
            if pago and pago > dt.date(2026, 12, 29):
                pago = None
            fat.append((fid, ca[0], f'2026-{m:02d}', v, venc.isoformat(), pago.isoformat() if pago else None)); fid += 1
    sql.append(inserts('faturas', ['id', 'cartao_id', 'mes', 'valor', 'vence_em', 'paga_em'], fat))
    al = []
    for t in tx:
        regra = None
        if t[3] > 5000 and t[2] == 'pix_enviado':
            regra = 'valor_alto'
        elif t[4][11:13] in ('00', '01', '02', '03', '04') and t[2] == 'pix_enviado':
            regra = 'madrugada'
        elif t[2] in ('pix_enviado', 'compra_debito') and r.random() < .006:
            regra = 'novo_destino'
        if regra:
            al.append((len(al) + 1, t[0], regra, t[4]))
    sql.append(inserts('alertas', ['id', 'transacao_id', 'regra', 'em'], al))
    # organograma com 6 níveis
    func = [(1, 'Vânia Prado', 'Diretora executiva', None)]
    heads = [('Letícia Moraes', 'Head de dados'), ('Bruna Teles', 'Head de risco'), ('Téo Nogueira', 'Head de produto'), ('Jorge Albuquerque', 'Head de compliance')]
    fid = 2
    nivel = []
    for n, c in heads:
        func.append((fid, n, c, 1)); nivel.append((fid, 1)); fid += 1
    usados2 = set()
    cargos = {2: 'Coordenador', 3: 'Especialista', 4: 'Analista', 5: 'Estagiário'}
    camada = [f for f, _ in nivel]
    for lv in range(2, 6):
        nova = []
        for chefe in camada:
            for _ in range(r.choice([1, 2, 2, 3]) if lv < 5 else r.choice([0, 1, 1])):
                nome = 'Hiro Tanaka' if (lv == 3 and chefe in (6, 7) and 'Hiro Tanaka' not in usados2) else pessoa(r, usados2)
                usados2.add(nome)
                func.append((fid, nome, cargos[lv], chefe)); nova.append(fid); fid += 1
        camada = nova
    sql.append(inserts('funcionarios', ['id', 'nome', 'cargo', 'gerente_id'], func))

    T = Pedidos()
    T.t('mr01', 2, 'teo', 'Contas novas', 'Quantas contas foram abertas em 2026, por tipo? Tipo e quantidade. É pro slide de crescimento!',
        "SELECT tipo, COUNT(*) FROM contas WHERE aberta_em >= '2026-01-01' GROUP BY tipo",
        "WHERE aberta_em >= '2026-01-01' e GROUP BY tipo.", concept='GROUP BY')
    T.t('mr02', 2, 'bruna', 'Pagou atrasado', 'Faturas que venceram em {venc} e foram pagas depois do vencimento: id da fatura, data do pagamento e dias de atraso, do maior atraso pro menor.',
        "SELECT id, paga_em, CAST(julianday(paga_em) - julianday(vence_em) AS INTEGER) AS atraso FROM faturas WHERE vence_em = '{venc}' AND paga_em > vence_em ORDER BY atraso DESC",
        'julianday(paga_em) - julianday(vence_em) dá os dias de diferença.', concept='julianday',
        params={'venc': ['2026-09-10', '2026-10-10', '2026-11-10']})
    T.t('mr03', 2, 'bruna', 'Score baixo', 'Clientes de {uf} com score abaixo de 400: nome e score, do menor score pro maior; empate, por nome.',
        "SELECT nome, score FROM clientes WHERE uf = '{uf}' AND score < 450 ORDER BY score, nome",
        'WHERE com AND e ORDER BY score, nome.', concept='ORDER BY', params={'uf': ['SP', 'RJ', 'MG']})
    T.t('mr04', 2, 'albuquerque', 'Cartões bloqueados', 'Preciso da lista dos cartões bloqueados com o nome do titular: id do cartão, nome do cliente e limite.',
        'SELECT ca.id, cl.nome, ca.limite FROM cartoes ca JOIN contas co ON co.id = ca.conta_id JOIN clientes cl ON cl.id = co.cliente_id WHERE ca.bloqueado = 1',
        'cartoes → contas (conta_id) → clientes (cliente_id).', concept='JOIN')
    T.t('mr05', 2, 'albuquerque', 'PIX alto', 'Quantos PIX enviados acima de 2 mil reais tivemos em dezembro de 2026, e quanto somaram (2 casas)? A coluna em tem data e hora.',
        "SELECT COUNT(*), ROUND(SUM(valor), 2) FROM transacoes WHERE tipo = 'pix_enviado' AND valor > 2000 AND em >= '2026-12-01'",
        "tipo = 'pix_enviado' AND valor > 2000 AND em >= '2026-12-01'.", concept='SUM')
    T.t('mr06', 2, 'bruna', 'Calote', 'Faturas não pagas e já vencidas (vence_em antes de hoje, 2026-12-30), por data de vencimento: vencimento, quantidade e total (2 casas), em ordem de vencimento.',
        "SELECT vence_em, COUNT(*), ROUND(SUM(valor), 2) FROM faturas WHERE paga_em IS NULL AND vence_em < '2026-12-30' GROUP BY vence_em ORDER BY vence_em",
        "paga_em IS NULL AND vence_em < '2026-12-30', GROUP BY vence_em.", concept='IS NULL')
    T.t('mr07', 2, 'albuquerque', 'Alarmes', 'Quantos alertas de fraude por regra? Regra e quantidade, da que mais dispara pra que menos.',
        'SELECT regra, COUNT(*) AS n FROM alertas GROUP BY regra ORDER BY n DESC',
        'GROUP BY regra e ORDER BY a contagem DESC.', concept='GROUP BY')
    T.t('mr08', 2, 'teo', 'Sumiu a véspera', 'Quero quantos PIX enviados e o total (2 casas) de 2026-12-01 até 2026-12-24, contando o dia 24 inteiro. Meu SQL parece perder coisa do dia 24!',
        "SELECT COUNT(*), ROUND(SUM(valor), 2) FROM transacoes WHERE tipo = 'pix_enviado' AND em >= '2026-12-01' AND em < '2026-12-25'",
        "em tem hora: '2026-12-24 15:00' é MAIOR que '2026-12-24', então o BETWEEN para na meia-noite. Use em < '2026-12-25'.", concept='datas', kind='fix',
        given="SELECT COUNT(*), ROUND(SUM(valor), 2) FROM transacoes WHERE tipo = 'pix_enviado' AND em BETWEEN '2026-12-01' AND '2026-12-24'")
    T.t('mr09', 2, 'teo', 'Quem não tem cartão', 'Todos os clientes de {uf} com quantos cartões têm, inclusive 0 (tem gente só com poupança). Nome e quantidade de cartões.',
        "SELECT cl.nome, COUNT(ca.id) FROM clientes cl LEFT JOIN contas co ON co.cliente_id = cl.id LEFT JOIN cartoes ca ON ca.conta_id = co.id WHERE cl.uf = '{uf}' GROUP BY cl.id, cl.nome",
        'Dois LEFT JOIN (contas e cartoes) e COUNT(ca.id), que dá 0 quando não tem cartão.', concept='LEFT JOIN', params={'uf': ['PE', 'BA', 'RS', 'DF']})
    T.t('mr10', 3, 'vania', 'Top 10 de dezembro', 'Os 10 clientes que mais movimentaram dinheiro em dezembro (soma de todas as transações das contas dele, entrada e saída): id do cliente, nome e volume (2 casas), do maior pro menor; empate, pelo id.',
        "WITH v AS (SELECT co.cliente_id, SUM(t.valor) AS vol FROM transacoes t JOIN contas co ON co.id = t.conta_id WHERE t.em >= '2026-12-01' GROUP BY co.cliente_id) SELECT cl.id, cl.nome, ROUND(v.vol, 2) AS volume FROM v JOIN clientes cl ON cl.id = v.cliente_id ORDER BY volume DESC, cl.id LIMIT 10",
        'Some por cliente numa CTE (transacoes → contas), depois JOIN clientes, ORDER BY volume DESC, id e LIMIT 10.', concept='CTE')
    T.t('mr11', 3, 'bruna', 'No vermelho', 'Saldo do período de cada conta = entradas (pix_recebido, deposito, salario) − saídas (o resto). Quais as 10 contas com o saldo mais negativo? Id da conta e saldo (2 casas), do mais negativo pro menos.',
        "SELECT conta_id, ROUND(SUM(CASE WHEN tipo IN ('pix_recebido', 'deposito', 'salario') THEN valor ELSE -valor END), 2) AS saldo FROM transacoes GROUP BY conta_id ORDER BY saldo LIMIT 10",
        "SUM(CASE WHEN tipo IN (...) THEN valor ELSE -valor END) soma com sinal.", concept='CASE')
    T.t('mr12', 3, 'albuquerque', 'PIX pra si mesmo', 'Quero os PIX enviados entre duas contas do MESMO cliente: id da transação, id do cliente, conta de origem, conta de destino e valor.',
        "SELECT t.id, c1.cliente_id, t.conta_id, t.contraparte_id, t.valor FROM transacoes t JOIN contas c1 ON c1.id = t.conta_id JOIN contas c2 ON c2.id = t.contraparte_id WHERE t.tipo = 'pix_enviado' AND c1.cliente_id = c2.cliente_id",
        'Junte contas duas vezes: uma pela conta de origem (c1) e outra pela contraparte (c2); compare c1.cliente_id = c2.cliente_id.', concept='self join')
    T.t('mr13', 3, 'bruna', 'Inadimplência por score', 'Das faturas já vencidas (vence_em antes de 2026-12-30), qual % ficou sem pagar em cada faixa de score do cliente? Faixas, escritas assim: "baixo" (abaixo de 500), "médio" (500 a 699) e "alto" (700 ou mais). Faixa e % (1 casa).',
        "SELECT CASE WHEN cl.score < 500 THEN 'baixo' WHEN cl.score < 700 THEN 'médio' ELSE 'alto' END AS faixa, ROUND(100.0 * SUM(CASE WHEN f.paga_em IS NULL THEN 1 ELSE 0 END) / COUNT(*), 1) FROM faturas f JOIN cartoes ca ON ca.id = f.cartao_id JOIN contas co ON co.id = ca.conta_id JOIN clientes cl ON cl.id = co.cliente_id WHERE f.vence_em < '2026-12-30' GROUP BY faixa",
        'faturas → cartoes → contas → clientes. CASE para a faixa e 100.0 * SUM(CASE WHEN paga_em IS NULL ...) / COUNT(*).', concept='CASE')
    T.t('mr14', 3, 'vania', 'Ranking de estados', 'Ranking das UFs pelo volume de transações em dezembro: UF, volume (2 casas) e posição com RANK, do 1º ao último.',
        "SELECT cl.uf, ROUND(SUM(t.valor), 2) AS vol, RANK() OVER (ORDER BY SUM(t.valor) DESC) AS pos FROM transacoes t JOIN contas co ON co.id = t.conta_id JOIN clientes cl ON cl.id = co.cliente_id WHERE t.em >= '2026-12-01' GROUP BY cl.uf ORDER BY pos",
        'GROUP BY uf e RANK() OVER (ORDER BY SUM(t.valor) DESC).', concept='RANK')
    T.t('mr15', 3, 'teo', 'Bom pagador da região', 'Quais clientes têm score pelo menos 200 pontos acima da média de score da própria UF? Nome, UF e score.',
        'SELECT c.nome, c.uf, c.score FROM clientes c WHERE c.score >= (SELECT AVG(x.score) FROM clientes x WHERE x.uf = c.uf) + 200',
        'Subconsulta correlacionada: (SELECT AVG(x.score) FROM clientes x WHERE x.uf = c.uf).', concept='subconsulta')
    T.t('mr16', 3, 'teo', 'Limite bilionário', 'Somei o limite dos cartões por UF e deu número absurdo. Copiei de um SQL que olhava fatura. Quero UF e limite total (2 casas).',
        'SELECT cl.uf, ROUND(SUM(ca.limite), 2) FROM cartoes ca JOIN contas co ON co.id = ca.conta_id JOIN clientes cl ON cl.id = co.cliente_id GROUP BY cl.uf',
        'JOIN com faturas repete cada cartão uma vez por fatura, e o SUM soma o limite várias vezes. Tire a tabela que não precisa.', concept='JOIN', kind='fix',
        given='SELECT cl.uf, ROUND(SUM(ca.limite), 2) FROM cartoes ca JOIN contas co ON co.id = ca.conta_id JOIN clientes cl ON cl.id = co.cliente_id JOIN faturas f ON f.cartao_id = ca.id GROUP BY cl.uf')
    contas_fortes = sorted(fortes)[:5]
    T.t('mr17', 4, 'bruna', 'Saldo dia a dia', 'Extrato da conta {conta} em dezembro, começando do zero no dia 1: dia (AAAA-MM-DD), movimento do dia (entradas − saídas) e saldo acumulado, ambos com 2 casas, em ordem de dia. Só dias com transação.',
        "WITH d AS (SELECT date(em) AS dia, SUM(CASE WHEN tipo IN ('pix_recebido', 'deposito', 'salario') THEN valor ELSE -valor END) AS mov FROM transacoes WHERE conta_id = {conta} AND em >= '2026-12-01' GROUP BY dia) SELECT dia, ROUND(mov, 2), ROUND(SUM(mov) OVER (ORDER BY dia), 2) FROM d ORDER BY dia",
        'CTE com o movimento por dia; o acumulado é SUM(mov) OVER (ORDER BY dia).', concept='janela', params={'conta': contas_fortes})
    cartoes_ok = [ca[0] for ca in cartoes[:60:12]]
    T.t('mr18', 4, 'leticia', 'Fatura subindo', 'Para o cartão {cartao}: mês, valor da fatura e a diferença para a fatura do mês anterior (2 casas; no primeiro mês fica vazio), em ordem de mês.',
        'SELECT mes, valor, ROUND(valor - LAG(valor) OVER (ORDER BY mes), 2) FROM faturas WHERE cartao_id = {cartao} ORDER BY mes',
        'LAG(valor) OVER (ORDER BY mes) traz a fatura anterior.', concept='LAG', params={'cartao': cartoes_ok})
    T.t('mr19', 4, 'bruna', 'Rajada suspeita', 'Regra nova de fraude: 3 ou mais transações da mesma conta em 10 minutos (da 1ª à 3ª). Quais contas fizeram isso? Só o id da conta, em ordem.',
        "SELECT DISTINCT conta_id FROM (SELECT conta_id, em, LEAD(em, 2) OVER (PARTITION BY conta_id ORDER BY em) AS em3 FROM transacoes) WHERE em3 <= datetime(em, '+10 minutes') ORDER BY conta_id",
        "LEAD(em, 2) OVER (PARTITION BY conta_id ORDER BY em) é a 3ª transação a partir desta; compare com datetime(em, '+10 minutes').", concept='LEAD')
    T.t('mr20', 4, 'leticia', 'Quartis de score', 'Divida os clientes de {uf} em 4 grupos de score com NTILE(4), do menor score pro maior (empate no score: pelo id). Id, nome, score e quartil, nessa ordem de score e id.',
        "SELECT id, nome, score, NTILE(4) OVER (ORDER BY score, id) AS quartil FROM clientes WHERE uf = '{uf}' ORDER BY score, id",
        'NTILE(4) OVER (ORDER BY score, id) reparte as linhas em 4 grupos do mesmo tamanho.', concept='NTILE', params={'uf': ['PR', 'BA', 'DF', 'GO']})
    T.t('mr21', 4, 'teo', 'Mix do mês', 'Em cada mês, quanto cada tipo de transação representa do volume total do mês, em % (1 casa)? Mês (AAAA-MM), tipo e %, por mês e tipo.',
        "WITH m AS (SELECT strftime('%Y-%m', em) AS mes, tipo, SUM(valor) AS v FROM transacoes GROUP BY mes, tipo) SELECT mes, tipo, ROUND(100.0 * v / SUM(v) OVER (PARTITION BY mes), 1) FROM m ORDER BY mes, tipo",
        'Agrupe por mês e tipo numa CTE; o total do mês é SUM(v) OVER (PARTITION BY mes).', concept='janela')
    T.t('mr22', 5, 'leticia', 'Meu time inteiro', 'Preciso da árvore inteira abaixo de mim (Letícia Moraes): nome, cargo e nível (1 = responde direto a mim), por nível e, no mesmo nível, por nome.',
        "WITH RECURSIVE t(id, nivel) AS (SELECT id, 0 FROM funcionarios WHERE nome = 'Letícia Moraes' UNION ALL SELECT f.id, t.nivel + 1 FROM funcionarios f JOIN t ON f.gerente_id = t.id) SELECT f.nome, f.cargo, t.nivel FROM t JOIN funcionarios f ON f.id = t.id WHERE t.nivel > 0 ORDER BY t.nivel, f.nome",
        'WITH RECURSIVE: comece pela Letícia (nível 0) e desça com JOIN funcionarios f ON f.gerente_id = t.id, somando 1.', concept='CTE recursiva')
    T.t('mr23', 5, 'albuquerque', 'Siga o dinheiro', 'A conta {conta} é suspeita. Quais contas recebem dinheiro dela por PIX enviado (contraparte_id), direto ou passando por outras, em até 4 saltos, sem passar duas vezes pela mesma conta? Conta e o menor número de saltos, por saltos e depois pela conta.',
        "WITH RECURSIVE c(conta, saltos, caminho) AS (SELECT {conta}, 0, ',{conta},' UNION ALL SELECT t.contraparte_id, c.saltos + 1, c.caminho || t.contraparte_id || ',' FROM c JOIN transacoes t ON t.conta_id = c.conta AND t.tipo = 'pix_enviado' AND t.contraparte_id IS NOT NULL WHERE c.saltos < 4 AND instr(c.caminho, ',' || t.contraparte_id || ',') = 0) SELECT conta, MIN(saltos) AS s FROM c WHERE saltos > 0 GROUP BY conta ORDER BY s, conta",
        "Recursiva guardando o caminho como texto (',12,40,'): só avance se instr(caminho, ',' || destino || ',') = 0 e saltos < 4.", concept='CTE recursiva', params={'conta': cadeias})
    T.t('mr24', 5, 'bruna', 'Viciados no débito', 'Para cada conta, a maior sequência de dias seguidos com pelo menos uma compra_debito. Me dá as 5 contas com a maior sequência: id da conta e dias seguidos, do maior pro menor; empate, pelo id.',
        "WITH d AS (SELECT DISTINCT conta_id, date(em) AS dia FROM transacoes WHERE tipo = 'compra_debito'), g AS (SELECT conta_id, julianday(dia) - ROW_NUMBER() OVER (PARTITION BY conta_id ORDER BY dia) AS grp FROM d), s AS (SELECT conta_id, COUNT(*) AS n FROM g GROUP BY conta_id, grp) SELECT conta_id, MAX(n) AS maior FROM s GROUP BY conta_id ORDER BY maior DESC, conta_id LIMIT 5",
        'Ilhas: em dias seguidos, julianday(dia) - ROW_NUMBER() é constante. Conte cada ilha e pegue o MAX por conta.', concept='gaps and islands')
    T.t('mr25', 5, 'vania', 'Tendência do PIX', 'Volume de PIX enviado por dia em dezembro (até 2026-12-29) e a média móvel de 7 dias (o dia e os 6 anteriores). Só a partir do 7º dia, com a janela cheia. Dia, volume e média, 2 casas, em ordem de dia.',
        "WITH d AS (SELECT date(em) AS dia, SUM(valor) AS v FROM transacoes WHERE tipo = 'pix_enviado' AND em >= '2026-12-01' AND em < '2026-12-30' GROUP BY dia), m AS (SELECT dia, v, AVG(v) OVER (ORDER BY dia ROWS BETWEEN 6 PRECEDING AND CURRENT ROW) AS mm, COUNT(*) OVER (ORDER BY dia ROWS BETWEEN 6 PRECEDING AND CURRENT ROW) AS k FROM d) SELECT dia, ROUND(v, 2), ROUND(mm, 2) FROM m WHERE k = 7 ORDER BY dia",
        'AVG(v) OVER (ORDER BY dia ROWS BETWEEN 6 PRECEDING AND CURRENT ROW); um COUNT(*) com a mesma janela diz quando ela tem 7 dias.', concept='média móvel')
    T.t('mr26', 5, 'hiro', 'App gago', 'O app duplicou transações: mesma conta, mesmo tipo e mesmo valor, menos de 60 segundos depois da anterior igual. Quantas cópias cada conta tem? Id da conta e cópias, por conta. Sem DELETE, só contar.',
        "WITH x AS (SELECT conta_id, em, LAG(em) OVER (PARTITION BY conta_id, tipo, valor ORDER BY em, id) AS ant FROM transacoes) SELECT conta_id, COUNT(*) FROM x WHERE ant IS NOT NULL AND (julianday(em) - julianday(ant)) * 86400 < 60 GROUP BY conta_id ORDER BY conta_id",
        'LAG(em) OVER (PARTITION BY conta_id, tipo, valor ORDER BY em) traz a anterior igual; diferença em segundos = (julianday(em) - julianday(ant)) * 86400.', concept='deduplicação')
    return '\n'.join(sql), list(T), META
