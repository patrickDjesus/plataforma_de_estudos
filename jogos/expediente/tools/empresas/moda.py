"""Veste Bem Moda Online: e-commerce de moda em São Paulo (média, níveis 1–3)."""
import random, datetime as dt
from valida import inserts, pessoa, Pedidos

META = dict(
    id='moda', name='Veste Bem Moda Online', size='media', ramo='E-commerce de moda',
    pitch='Loja de roupa online em São Paulo. Marketing ama cupom, a logística odeia devolução e o financeiro quer saber se no fim sobra alguma coisa.',
    learn='JOIN, GROUP BY, HAVING, LEFT JOIN, datas, CASE, COALESCE, ROW_NUMBER, subconsulta',
    pay=175, per_day=6, base_lvl=1, max_lvl=3, today='2026-12-30', color='#d946ef', color2='#86198f',
    boss='nanda', help='',
    people=[
        dict(id='nanda', name='Nanda', role='Head de e-commerce', look='x01', trait='perfeccionista', likes='cha', floor=4),
        dict(id='henrique', name='Henrique', role='CFO', look='x02', trait='ansioso', likes='cafe', floor=4),
        dict(id='gui', name='Gui', role='Marketing', look='x00', trait='festeiro', likes='doce', floor=2),
        dict(id='rose', name='Rose', role='Logística', look='x03', trait='focado', likes='cafe', floor=1),
        dict(id='mel', name='Mel', role='Atendimento', look='x05', trait='fofoqueiro', likes='doce', floor=0),
    ],
    floors=[dict(name='Atendimento', kind='frente'), dict(name='Estoque', kind='deposito'), dict(name='Marketing', kind='escritorio'),
            dict(name='Dados', kind='dados'), dict(name='Diretoria', kind='diretoria')],
    player_floor=3,
)

PECAS = {'Camisetas': [('Camiseta básica', 49.9), ('Camiseta estampada', 69.9), ('Camiseta oversized', 89.9)],
         'Calças': [('Calça jeans reta', 189.9), ('Calça jogger', 139.9), ('Calça alfaiataria', 229.9)],
         'Vestidos': [('Vestido midi', 199.9), ('Vestido de alcinha', 129.9), ('Vestido longo floral', 259.9)],
         'Casacos': [('Jaqueta jeans', 279.9), ('Moletom canguru', 169.9), ('Blazer', 349.9)],
         'Acessórios': [('Boné', 59.9), ('Cinto de couro', 99.9), ('Bolsa transversal', 189.9)],
         'Calçados': [('Tênis branco', 299.9), ('Sandália rasteira', 89.9), ('Bota cano curto', 389.9)]}
TAMANHOS = ['P', 'M', 'G', 'GG']
UFS = ['SP'] * 8 + ['RJ'] * 3 + ['MG'] * 3 + ['PR', 'RS', 'SC', 'BA', 'PE', 'DF', 'GO']


def build():
    r = random.Random(5306)
    sql = ['''CREATE TABLE clientes (id INTEGER PRIMARY KEY, nome TEXT, uf TEXT, criado_em TEXT);
CREATE TABLE produtos (id INTEGER PRIMARY KEY, nome TEXT, categoria TEXT, tamanho TEXT, preco REAL, custo REAL);
CREATE TABLE pedidos (id INTEGER PRIMARY KEY, cliente_id INTEGER, feito_em TEXT, status TEXT, cupom TEXT);
CREATE TABLE itens (pedido_id INTEGER, produto_id INTEGER, qtd INTEGER, preco_pago REAL);
CREATE TABLE devolucoes (id INTEGER PRIMARY KEY, pedido_id INTEGER, produto_id INTEGER, motivo TEXT, em TEXT);''']
    prods = []
    pid = 1
    for cat, ls in PECAS.items():
        for nome, preco in ls:
            for tam in (TAMANHOS if cat not in ('Acessórios', 'Calçados') else ['Único'] if cat == 'Acessórios' else ['37', '39', '41']):
                p = round(preco + (10 if tam in ('GG', '41') else 0), 2)
                prods.append((pid, nome, cat, tam, p, round(p * r.uniform(.32, .62), 2))); pid += 1
    sql.append(inserts('produtos', ['id', 'nome', 'categoria', 'tamanho', 'preco', 'custo'], prods))
    usados = set()
    cli = []
    for i in range(1, 321):
        cli.append([i, pessoa(r, usados), r.choice(UFS), (dt.date(2024, 3, 1) + dt.timedelta(days=r.randint(0, 990))).isoformat()])
    peds, itens, devs = [], [], []
    so_cupom = set(r.sample(range(1, 321), 12))
    nunca = set(r.sample([i for i in range(1, 321) if i not in so_cupom], 18))
    did = 1
    for i in range(1, 1101):
        c = r.choice([x for x in cli if x[0] not in nunca])
        d = dt.date(2026, 6, 1) + dt.timedelta(days=int(r.triangular(0, 211, 190)))
        cria = dt.date.fromisoformat(c[3])
        if cria > d:
            c[3] = (d - dt.timedelta(days=r.randint(0, 60))).isoformat()
        hora = f'{r.randint(7, 23):02d}:{r.randint(0, 59):02d}'
        st = r.choices(['entregue', 'enviado', 'cancelado', 'pendente'], weights=[72, 12, 9, 7])[0]
        if d > dt.date(2026, 12, 22) and st == 'entregue':
            st = 'enviado'
        if c[0] in so_cupom:
            cupom = r.choice(['VESTE10', 'VOLTA15', 'NATAL20' if d.month == 12 else 'VESTE10'])
        else:
            cupom = r.choices([None, 'VESTE10', 'VOLTA15', 'NATAL20', 'BLACK30'], weights=[68, 10, 7, 8, 7])[0]
            if cupom == 'BLACK30' and not (dt.date(2026, 11, 20) <= d <= dt.date(2026, 11, 30)):
                cupom = None
            if cupom == 'NATAL20' and d < dt.date(2026, 12, 1):
                cupom = None
        if i in (412, 733, 845, 990, 1044):
            cupom = 'BLACK30'  # usado fora da Black Friday: fraude
        desc = {'VESTE10': .9, 'VOLTA15': .85, 'NATAL20': .8, 'BLACK30': .7}.get(cupom, 1)
        peds.append((i, c[0], f'{d.isoformat()} {hora}', st, cupom))
        for p in r.sample(prods, r.choices([1, 2, 3], weights=[55, 33, 12])[0]):
            itens.append((i, p[0], r.choices([1, 2], weights=[85, 15])[0], round(p[4] * desc, 2)))
            perto = {'Calças': .2, 'Vestidos': .16, 'Calçados': .18}.get(p[2], .07)
            if st == 'entregue' and r.random() < perto * (1.6 if p[3] in ('P', 'GG', '37') else 1):
                devs.append((did, i, p[0], r.choice(['Tamanho errado', 'Tamanho errado', 'Não gostei', 'Defeito', 'Cor diferente da foto']),
                             (d + dt.timedelta(days=r.randint(8, 20))).isoformat())); did += 1
    sql.append(inserts('clientes', ['id', 'nome', 'uf', 'criado_em'], cli))
    sql.append(inserts('pedidos', ['id', 'cliente_id', 'feito_em', 'status', 'cupom'], peds))
    sql.append(inserts('itens', ['pedido_id', 'produto_id', 'qtd', 'preco_pago'], itens))
    sql.append(inserts('devolucoes', ['id', 'pedido_id', 'produto_id', 'motivo', 'em'], [d for d in devs if d[4] <= '2026-12-29']))

    T = Pedidos()
    T.t('vb01', 1, 'henrique', 'Cancelados de novembro', 'Quantos pedidos foram cancelados em novembro de 2026? A coluna feito_em tem data e hora.',
        "SELECT COUNT(*) FROM pedidos WHERE status = 'cancelado' AND feito_em >= '2026-11-01' AND feito_em < '2026-12-01'",
        "Com data e hora, use feito_em >= '2026-11-01' AND feito_em < '2026-12-01' (o BETWEEN até '2026-11-30' perderia o dia 30 depois da meia-noite).", concept='datas')
    T.t('vb02', 1, 'gui', 'Vitrine da categoria', 'Vou montar o post de {cat}! Nome, tamanho e preço de cada produto dessa categoria, do mais barato pro mais caro.',
        "SELECT nome, tamanho, preco FROM produtos WHERE categoria = '{cat}' ORDER BY preco",
        "WHERE categoria = '...' ORDER BY preco.", concept='ORDER BY',
        params={'cat': ['Camisetas', 'Calças', 'Vestidos', 'Casacos']})
    T.t('vb03', 1, 'rose', 'Etiquetas', 'Preciso mandar fazer etiqueta de tamanho. Quais tamanhos existem no catálogo? Cada um uma vez.',
        'SELECT DISTINCT tamanho FROM produtos',
        'SELECT DISTINCT tamanho FROM produtos.', concept='DISTINCT')
    T.t('vb04', 1, 'mel', 'Clientes do Sul', 'Vou mandar o aviso do frete grátis do Sul. Nome e UF dos clientes do PR, SC e RS.',
        "SELECT nome, uf FROM clientes WHERE uf IN ('PR', 'SC', 'RS')",
        "WHERE uf IN ('PR', 'SC', 'RS').", concept='IN')
    T.t('vb05', 1, 'gui', 'Os mais caros', 'Os 5 produtos mais caros do catálogo (cada tamanho conta como um produto): nome, tamanho e preço, do mais caro pro mais barato; empate no preço, pelo id do produto.',
        'SELECT nome, tamanho, preco FROM produtos ORDER BY preco DESC, id LIMIT 5',
        'ORDER BY preco DESC, id e LIMIT 5.', concept='LIMIT')
    T.t('vb06', 1, 'gui', 'Cupons de Natal', 'Quantos pedidos usaram cupom que começa com "NATAL"? Só o número.',
        "SELECT COUNT(*) FROM pedidos WHERE cupom LIKE 'NATAL%'",
        "LIKE 'NATAL%' = começa com NATAL.", concept='LIKE')
    T.t('vb07', 1, 'mel', 'Não achei nada', 'Tô tentando listar os pedidos cancelados (id e data) e não vem NADA. O que tem de errado?',
        "SELECT id, feito_em FROM pedidos WHERE status = 'cancelado'",
        "O texto tem que ser igual ao do banco, letra por letra. Veja como o status está escrito lá (SELECT DISTINCT status FROM pedidos).", concept='WHERE', kind='fix',
        given="SELECT id, feito_em FROM pedidos WHERE status = 'Cancelado'")
    T.t('vb08', 1, 'henrique', 'Quem usa cupom', 'Quantos pedidos temos ao todo e quantos usaram cupom? Duas colunas: total e com cupom.',
        'SELECT COUNT(*), COUNT(cupom) FROM pedidos',
        'COUNT(cupom) pula as linhas em que cupom é NULL.', concept='COUNT')
    T.t('vb09', 2, 'henrique', 'Receita por categoria', 'Quanto cada categoria faturou em pedidos entregues (qtd × preço pago)? Categoria e total (2 casas), do maior pro menor.',
        "SELECT pr.categoria, ROUND(SUM(i.qtd * i.preco_pago), 2) AS total FROM itens i JOIN produtos pr ON pr.id = i.produto_id JOIN pedidos p ON p.id = i.pedido_id WHERE p.status = 'entregue' GROUP BY pr.categoria ORDER BY total DESC",
        'itens → produtos (categoria) e itens → pedidos (status). SUM(i.qtd * i.preco_pago) por categoria.', concept='JOIN')
    T.t('vb10', 2, 'rose', 'Tamanho que volta', 'Qual tamanho mais volta em devolução? Tamanho e quantidade de devoluções, do que mais volta pro que menos.',
        'SELECT pr.tamanho, COUNT(*) AS n FROM devolucoes d JOIN produtos pr ON pr.id = d.produto_id GROUP BY pr.tamanho ORDER BY n DESC',
        'O tamanho está em produtos: JOIN produtos, GROUP BY tamanho e ORDER BY a contagem DESC.', concept='JOIN')
    T.t('vb11', 2, 'henrique', 'Black Friday fora de época', 'O cupom BLACK30 só valia de 2026-11-20 a 2026-11-30. Tem pedido usando ele fora desse período? Id do pedido, data e nome do cliente.',
        "SELECT p.id, p.feito_em, c.nome FROM pedidos p JOIN clientes c ON c.id = p.cliente_id WHERE p.cupom = 'BLACK30' AND (p.feito_em < '2026-11-20' OR p.feito_em >= '2026-12-01')",
        "Fora do período = antes de '2026-11-20' OU a partir de '2026-12-01'. Ponha o OR entre parênteses junto do AND.", concept='OR')
    T.t('vb12', 2, 'gui', 'Cadastrou e sumiu', 'Quais clientes se cadastraram e nunca fizeram pedido? Nome e UF.',
        'SELECT c.nome, c.uf FROM clientes c LEFT JOIN pedidos p ON p.cliente_id = c.id WHERE p.id IS NULL',
        'LEFT JOIN pedidos e WHERE p.id IS NULL.', concept='LEFT JOIN')
    T.t('vb13', 2, 'rose', 'Por que voltou', 'Quantas devoluções de cada motivo? Motivo e quantidade, do mais comum pro menos.',
        'SELECT motivo, COUNT(*) AS n FROM devolucoes GROUP BY motivo ORDER BY n DESC',
        'GROUP BY motivo e ORDER BY a contagem DESC.', concept='GROUP BY')
    T.t('vb14', 2, 'henrique', 'Faturamento mensal', 'Faturamento de pedidos entregues por mês (qtd × preço pago). Mês (AAAA-MM) e total com 2 casas, em ordem de mês.',
        "SELECT strftime('%Y-%m', p.feito_em) AS mes, ROUND(SUM(i.qtd * i.preco_pago), 2) FROM pedidos p JOIN itens i ON i.pedido_id = p.id WHERE p.status = 'entregue' GROUP BY mes ORDER BY mes",
        "strftime('%Y-%m', feito_em) tira o mês. JOIN itens para somar.", concept='strftime')
    T.t('vb15', 2, 'mel', 'Devolução que não existe', 'Queria a quantidade de devoluções de cada pedido de SP entregue em dezembro (0 se não teve), mas os sem devolução aparecem com 1! Id do pedido e devoluções.',
        "SELECT p.id, COUNT(d.id) FROM pedidos p JOIN clientes c ON c.id = p.cliente_id LEFT JOIN devolucoes d ON d.pedido_id = p.id WHERE c.uf = 'SP' AND p.status = 'entregue' AND p.feito_em >= '2026-12-01' GROUP BY p.id",
        'COUNT(*) conta a linha do LEFT JOIN mesmo sem devolução. Conte uma coluna da devolução: COUNT(d.id).', concept='LEFT JOIN', kind='fix',
        given="SELECT p.id, COUNT(*) FROM pedidos p JOIN clientes c ON c.id = p.cliente_id LEFT JOIN devolucoes d ON d.pedido_id = p.id WHERE c.uf = 'SP' AND p.status = 'entregue' AND p.feito_em >= '2026-12-01' GROUP BY p.id")
    T.t('vb16', 2, 'gui', 'Ranking de cupom', 'Em dezembro de 2026: quantos pedidos com cada cupom? Pedido sem cupom aparece como "nenhum". Cupom e quantidade, do mais usado pro menos.',
        "SELECT COALESCE(cupom, 'nenhum') AS c, COUNT(*) AS n FROM pedidos WHERE feito_em >= '2026-12-01' GROUP BY c ORDER BY n DESC",
        "COALESCE(cupom, 'nenhum') e GROUP BY essa expressão.", concept='COALESCE')
    T.t('vb17', 3, 'henrique', 'Margem dos produtos', 'Os 10 produtos com maior margem % ((preço − custo) / preço × 100, 1 casa): nome, tamanho e margem, da maior pra menor; empate na margem, pelo id do produto.',
        'SELECT nome, tamanho, ROUND((preco - custo) * 100.0 / preco, 1) AS margem FROM produtos ORDER BY margem DESC, id LIMIT 10',
        'Conta no SELECT com 100.0; ORDER BY margem DESC, id e LIMIT 10.', concept='cálculo')
    T.t('vb18', 3, 'gui', 'Caçadores de cupom', 'Quem só compra com cupom? Clientes com 3 pedidos ou mais e NENHUM sem cupom. Nome e número de pedidos, do maior pro menor e, no empate, por nome.',
        'SELECT c.nome, COUNT(*) AS n FROM pedidos p JOIN clientes c ON c.id = p.cliente_id GROUP BY c.id, c.nome HAVING COUNT(*) >= 3 AND SUM(CASE WHEN p.cupom IS NULL THEN 1 ELSE 0 END) = 0 ORDER BY n DESC, c.nome',
        'No HAVING: COUNT(*) >= 3 AND SUM(CASE WHEN cupom IS NULL THEN 1 ELSE 0 END) = 0.', concept='HAVING')
    T.t('vb19', 3, 'nanda', 'Primeira compra', 'Para os clientes de {uf}: a primeira compra de cada um. Nome, id do pedido e data, por nome.',
        "WITH x AS (SELECT c.nome, p.id, p.feito_em, ROW_NUMBER() OVER (PARTITION BY c.id ORDER BY p.feito_em) AS rn FROM pedidos p JOIN clientes c ON c.id = p.cliente_id WHERE c.uf = '{uf}') SELECT nome, id, feito_em FROM x WHERE rn = 1 ORDER BY nome",
        'ROW_NUMBER() OVER (PARTITION BY cliente ORDER BY feito_em) numera as compras; fique com rn = 1.', concept='ROW_NUMBER',
        params={'uf': ['RJ', 'MG', 'PR', 'BA']})
    T.t('vb20', 3, 'rose', 'Taxa de devolução', 'Taxa de devolução por categoria: itens devolvidos ÷ itens vendidos em pedidos entregues, em % (1 casa). Conta cada linha de item como 1. Categoria e %, da maior pra menor.',
        "SELECT pr.categoria, ROUND(100.0 * COUNT(d.id) / COUNT(*), 1) AS pct FROM itens i JOIN pedidos p ON p.id = i.pedido_id JOIN produtos pr ON pr.id = i.produto_id LEFT JOIN devolucoes d ON d.pedido_id = i.pedido_id AND d.produto_id = i.produto_id WHERE p.status = 'entregue' GROUP BY pr.categoria ORDER BY pct DESC",
        'LEFT JOIN devolucoes pelo pedido E pelo produto; COUNT(d.id) conta só as devolvidas; divida por COUNT(*) com 100.0.', concept='LEFT JOIN')
    T.t('vb21', 3, 'henrique', 'Ticket médio', 'Ticket médio por mês: valor médio por pedido entregue (soma dos itens do pedido). Mês (AAAA-MM) e média com 2 casas, em ordem de mês.',
        "SELECT mes, ROUND(AVG(total), 2) FROM (SELECT strftime('%Y-%m', p.feito_em) AS mes, p.id, SUM(i.qtd * i.preco_pago) AS total FROM pedidos p JOIN itens i ON i.pedido_id = p.id WHERE p.status = 'entregue' GROUP BY p.id) GROUP BY mes ORDER BY mes",
        'Primeiro some cada pedido (subconsulta agrupada por pedido); depois a média por mês.', concept='subconsulta')
    T.t('vb22', 3, 'nanda', 'Caro pra categoria', 'Quais produtos custam mais que a média de preço da própria categoria? Nome, tamanho, categoria e preço.',
        'SELECT p.nome, p.tamanho, p.categoria, p.preco FROM produtos p WHERE p.preco > (SELECT AVG(x.preco) FROM produtos x WHERE x.categoria = p.categoria)',
        'Subconsulta correlacionada: a média é calculada para a categoria da linha de fora (x.categoria = p.categoria).', concept='subconsulta')
    T.t('vb23', 3, 'nanda', 'Gastou mais no Natal', 'Quais clientes gastaram mais em dezembro do que em novembro (pedidos não cancelados, soma dos itens)? Quem não comprou em novembro conta como 0. Nome, total de novembro e total de dezembro (2 casas), por nome.',
        "WITH g AS (SELECT p.cliente_id, SUM(CASE WHEN p.feito_em < '2026-12-01' THEN i.qtd * i.preco_pago ELSE 0 END) AS nov, SUM(CASE WHEN p.feito_em >= '2026-12-01' THEN i.qtd * i.preco_pago ELSE 0 END) AS dez FROM pedidos p JOIN itens i ON i.pedido_id = p.id WHERE p.status <> 'cancelado' AND p.feito_em >= '2026-11-01' GROUP BY p.cliente_id) SELECT c.nome, ROUND(g.nov, 2), ROUND(g.dez, 2) FROM g JOIN clientes c ON c.id = g.cliente_id WHERE g.dez > g.nov ORDER BY c.nome",
        'Numa CTE, some por cliente com SUM(CASE WHEN mês = novembro ...) e SUM(CASE WHEN mês = dezembro ...); depois filtre dez > nov.', concept='CTE')
    return '\n'.join(sql), list(T), META
