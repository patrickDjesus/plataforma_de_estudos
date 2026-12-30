"""Smash Burger do Tonhão: hamburgueria com delivery em Curitiba (pequena, níveis 1–2)."""
import random, datetime as dt
from valida import inserts, pessoa, Pedidos

META = dict(
    id='burger', name='Smash Burger do Tonhão', size='pequena', ramo='Hamburgueria com delivery',
    pitch='Hamburgueria barulhenta em Curitiba: chapa estalando, motoboy chegando e o Tonhão gritando em CAIXA ALTA por números.',
    learn='WHERE, IN, LIKE, BETWEEN, ORDER BY, GROUP BY, HAVING, JOIN, NOT EXISTS, CASE, datas',
    pay=95, per_day=5, base_lvl=1, max_lvl=2, today='2026-12-30', color='#f97316', color2='#9a3412',
    boss='tonhao', help='',
    people=[
        dict(id='tonhao', name='Tonhão', role='Dono e chapeiro-mor', look='x10', trait='festeiro', likes='salgado', floor=2),
        dict(id='jessica', name='Jéssica', role='Gerente', look='x11', trait='perfeccionista', likes='cafe', floor=2),
        dict(id='sandra', name='Sandra', role='Chapeira', look='x13', trait='focado', likes='salgado', floor=1),
        dict(id='biel', name='Biel', role='Motoboy', look='x12', trait='cafeinado', likes='doce', floor=0),
    ],
    floors=[dict(name='Balcão', kind='frente'), dict(name='Cozinha', kind='cozinha'), dict(name='Escritório', kind='dados')],
    player_floor=2,
)

CARDAPIO = [('Smash clássico', 'Lanche', 29.9), ('Smash duplo', 'Lanche', 37.9), ('Smash bacon', 'Lanche', 39.9),
            ('Cheddar melt', 'Lanche', 34.9), ('Frango crocante', 'Lanche', 31.9), ('Veggie de grão-de-bico', 'Lanche', 33.9),
            ('Monstro triplo bacon', 'Lanche', 54.9), ('Combo clássico', 'Combo', 44.9), ('Combo bacon', 'Combo', 52.9),
            ('Combo família', 'Combo', 129.9), ('Batata frita', 'Acompanhamento', 16.9), ('Batata com cheddar e bacon', 'Acompanhamento', 26.9),
            ('Onion rings', 'Acompanhamento', 21.9), ('Refrigerante lata', 'Bebida', 7.5), ('Suco natural', 'Bebida', 11.9),
            ('Milkshake de Ovomaltine', 'Bebida', 22.9), ('Água', 'Bebida', 4.5), ('Brownie', 'Sobremesa', 14.9),
            ('Petit gâteau', 'Sobremesa', 24.9), ('Molho extra de bacon', 'Acompanhamento', 5.9)]
BAIRROS = ['Batel', 'Água Verde', 'Centro', 'Rebouças', 'Portão', 'Bigorrilho', 'Cabral', 'Juvevê', 'Boqueirão']


def build():
    r = random.Random(4303)
    sql = ['''CREATE TABLE cardapio (id INTEGER PRIMARY KEY, nome TEXT, categoria TEXT, preco REAL);
CREATE TABLE clientes (id INTEGER PRIMARY KEY, nome TEXT, bairro TEXT);
CREATE TABLE pedidos (id INTEGER PRIMARY KEY, cliente_id INTEGER, canal TEXT, feito_em TEXT, entregue_em TEXT, taxa REAL, motoboy TEXT);
CREATE TABLE itens (pedido_id INTEGER, item_id INTEGER, qtd INTEGER);''']
    sql.append(inserts('cardapio', ['id', 'nome', 'categoria', 'preco'], [(i + 1, *c) for i, c in enumerate(CARDAPIO)]))
    usados = set()
    cli = [(i, pessoa(r, usados), r.choices(BAIRROS, weights=[9, 8, 7, 5, 4, 4, 3, 2, 2])[0]) for i in range(1, 61)]
    sql.append(inserts('clientes', ['id', 'nome', 'bairro'], cli))
    peds, itens = [], []
    taxa_bairro = {b: t for b, t in zip(BAIRROS, [6.0, 7.0, 5.0, 6.5, 9.0, 6.0, 8.0, 8.5, 12.0])}
    sem_itens = {37, 112, 205}
    peso = [9, 6, 8, 6, 5, 2, 2, 7, 6, 1, 8, 4, 3, 9, 3, 3, 4, 3, 2, 2]
    for i in range(1, 241):
        c = r.choice(cli)
        canal = r.choices(['iFood', 'WhatsApp', 'Balcão', 'Site'], weights=[45, 25, 20, 10])[0]
        d = dt.date(2026, 12, 1) + dt.timedelta(days=r.randint(0, 28))
        h = r.choices([11, 12, 13, 18, 19, 20, 21, 22, 23], weights=[3, 5, 3, 4, 8, 10, 9, 5, 2])[0]
        feito = dt.datetime(d.year, d.month, d.day, h, r.randint(0, 59))
        if canal == 'Balcão':
            ent, taxa, moto = None, 0.0, None
        else:
            moto = r.choices(['Biel', 'Dani', 'Marcão'], weights=[5, 4, 3])[0]
            base = {'Biel': 26, 'Dani': 32, 'Marcão': 40}[moto]
            mins = max(12, int(r.gauss(base, 9)))
            if mins in (30, 45):
                mins += 1  # nada caindo bem na fronteira das faixas
            ent = feito + dt.timedelta(minutes=mins)
            taxa = taxa_bairro[c[2]]
        peds.append((i, c[0], canal, feito.strftime('%Y-%m-%d %H:%M'), ent.strftime('%Y-%m-%d %H:%M') if ent else None, taxa, moto))
        if i in sem_itens:
            continue
        for it in r.sample(range(1, len(CARDAPIO) + 1), r.choices([1, 2, 3, 4], weights=[25, 40, 25, 10])[0]):
            itens.append((i, it, r.choices([1, 2, 3], weights=[75, 20, 5])[0]))
    sql.append(inserts('pedidos', ['id', 'cliente_id', 'canal', 'feito_em', 'entregue_em', 'taxa', 'motoboy'], peds))
    sql.append(inserts('itens', ['pedido_id', 'item_id', 'qtd'], itens))

    T = Pedidos()
    T.t('sb01', 1, 'jessica', 'Só as bebidas', 'Vou refazer o cardápio das bebidas. Nome e preço de tudo que é da categoria "Bebida".',
        "SELECT nome, preco FROM cardapio WHERE categoria = 'Bebida'",
        "WHERE categoria = 'Bebida', com a primeira letra maiúscula igual ao banco.", concept='WHERE')
    T.t('sb02', 1, 'tonhao', 'OS MAIS CAROS', 'QUERO OS 5 ITENS MAIS CAROS DO CARDÁPIO, NOME E PREÇO, DO MAIS CARO PRO MAIS BARATO. EMPATE NO PREÇO? POR NOME!',
        'SELECT nome, preco FROM cardapio ORDER BY preco DESC, nome LIMIT 5',
        'ORDER BY preco DESC, nome e LIMIT 5.', concept='LIMIT')
    T.t('sb03', 1, 'jessica', 'Pedidos por canal', 'Quantos pedidos vieram pelo canal {canal} em dezembro? Só o número.',
        "SELECT COUNT(*) FROM pedidos WHERE canal = '{canal}'",
        "COUNT(*) com WHERE canal = '...'. (Todos os pedidos do banco são de dezembro.)", concept='COUNT',
        params={'canal': ['iFood', 'WhatsApp', 'Balcão', 'Site']})
    T.t('sb04', 1, 'sandra', 'Tudo que leva bacon', 'Acabou o bacon!!! Quais itens do cardápio têm "bacon" no nome? Só o nome, que eu vou avisar o salão.',
        "SELECT nome FROM cardapio WHERE nome LIKE '%bacon%'",
        "LIKE '%bacon%' acha \"bacon\" em qualquer lugar do nome.", concept='LIKE')
    T.t('sb05', 1, 'jessica', 'Categorias', 'Quais categorias o cardápio tem hoje? Cada uma uma vez só.',
        'SELECT DISTINCT categoria FROM cardapio',
        'SELECT DISTINCT categoria FROM cardapio.', concept='DISTINCT')
    T.t('sb06', 1, 'biel', 'Corrida boa', 'E aí! Quais entregas pagaram taxa acima de 8 reais? Número do pedido e taxa, da maior taxa pra menor.',
        'SELECT id, taxa FROM pedidos WHERE taxa > 8 ORDER BY taxa DESC',
        'WHERE taxa > 8 ORDER BY taxa DESC.', concept='ORDER BY')
    T.t('sb07', 1, 'jessica', 'Lanches e combos', 'Fiz esse SQL pra listar lanches e combos (nome e preço) e veio vazio. Onde eu errei?',
        "SELECT nome, preco FROM cardapio WHERE categoria IN ('Lanche', 'Combo')",
        "\"categoria = 'Lanche' AND 'Combo'\" não compara o 'Combo' com nada. Para uma lista de valores use IN ('Lanche', 'Combo') (ou OR repetindo a coluna).", concept='IN', kind='fix',
        given="SELECT nome, preco FROM cardapio WHERE categoria = 'Lanche' AND 'Combo'")
    T.t('sb08', 1, 'tonhao', 'FAIXA DE PREÇO', 'QUAIS ITENS CUSTAM ENTRE 20 E 35 REAIS? NOME E PREÇO. AS PONTAS CONTAM!',
        'SELECT nome, preco FROM cardapio WHERE preco BETWEEN 20 AND 35',
        'BETWEEN 20 AND 35 inclui as pontas.', concept='BETWEEN')
    T.t('sb09', 2, 'jessica', 'Taxa média', 'Qual a taxa de entrega média em cada canal de delivery (sem o Balcão)? Canal e média com 2 casas.',
        "SELECT canal, ROUND(AVG(taxa), 2) FROM pedidos WHERE canal <> 'Balcão' GROUP BY canal",
        "WHERE canal <> 'Balcão', GROUP BY canal e AVG(taxa).", concept='AVG')
    T.t('sb10', 2, 'tonhao', 'QUEM É O FLASH', 'QUAL MOTOBOY ENTREGA MAIS RÁPIDO? NOME E TEMPO MÉDIO EM MINUTOS (1 CASA), DO MAIS RÁPIDO PRO MAIS LENTO.',
        'SELECT motoboy, ROUND(AVG((julianday(entregue_em) - julianday(feito_em)) * 24 * 60), 1) AS minutos FROM pedidos WHERE entregue_em IS NOT NULL GROUP BY motoboy ORDER BY minutos',
        'julianday(fim) - julianday(início) dá dias; × 24 × 60 vira minutos. AVG disso por motoboy.', concept='julianday')
    T.t('sb11', 2, 'biel', 'Bairro bom de entrega', 'Quais bairros fizeram 25 pedidos ou mais? Bairro e quantidade, do maior pro menor.',
        'SELECT c.bairro, COUNT(*) AS n FROM pedidos p JOIN clientes c ON c.id = p.cliente_id GROUP BY c.bairro HAVING COUNT(*) >= 25 ORDER BY n DESC',
        'O bairro está em clientes. JOIN, GROUP BY bairro e HAVING COUNT(*) >= 25.', concept='HAVING')
    T.t('sb12', 2, 'sandra', 'Rei da chapa', 'Qual item mais saiu em unidades (soma de qtd)? Nome e unidades, só o primeiro. Quero saber o que deixar pré-montado.',
        'SELECT c.nome, SUM(i.qtd) AS u FROM itens i JOIN cardapio c ON c.id = i.item_id GROUP BY c.id, c.nome ORDER BY u DESC LIMIT 1',
        'JOIN cardapio, GROUP BY item, SUM(qtd), ORDER BY DESC e LIMIT 1.', concept='JOIN')
    T.t('sb13', 2, 'jessica', 'Pedido fantasma', 'O app bugou: tem pedido registrado sem nenhum item! Me passa o número e o canal desses pedidos.',
        'SELECT p.id, p.canal FROM pedidos p WHERE NOT EXISTS (SELECT 1 FROM itens i WHERE i.pedido_id = p.id)',
        'NOT EXISTS (SELECT 1 FROM itens i WHERE i.pedido_id = p.id) é verdade quando não tem item. (LEFT JOIN + IS NULL também serve.)', concept='NOT EXISTS')
    T.t('sb14', 2, 'tonhao', 'RÁPIDO OU ATRASADO', 'SEPARA AS ENTREGAS (SÓ AS QUE TÊM entregue_em) EM "rápido" (ATÉ 30 MIN), "normal" (MAIS DE 30 ATÉ 45) E "atrasado" (MAIS DE 45). ESCREVE EXATAMENTE ESSAS PALAVRAS. FAIXA E QUANTIDADE.',
        "SELECT CASE WHEN (julianday(entregue_em) - julianday(feito_em)) * 1440 <= 30 THEN 'rápido' WHEN (julianday(entregue_em) - julianday(feito_em)) * 1440 <= 45 THEN 'normal' ELSE 'atrasado' END AS faixa, COUNT(*) FROM pedidos WHERE entregue_em IS NOT NULL GROUP BY faixa",
        "CASE WHEN minutos <= 30 THEN 'rápido' WHEN minutos <= 45 THEN 'normal' ELSE 'atrasado' END; minutos = (julianday(entregue_em) - julianday(feito_em)) * 1440.", concept='CASE')
    T.t('sb15', 2, 'jessica', 'Semana do Natal', 'Quanto vendemos em itens (qtd × preço do cardápio, sem taxa) em cada dia de 2026-12-20 a 2026-12-26? Dia (AAAA-MM-DD) e total com 2 casas, em ordem de dia.',
        "SELECT date(p.feito_em) AS dia, ROUND(SUM(i.qtd * c.preco), 2) FROM pedidos p JOIN itens i ON i.pedido_id = p.id JOIN cardapio c ON c.id = i.item_id WHERE date(p.feito_em) BETWEEN '2026-12-20' AND '2026-12-26' GROUP BY dia ORDER BY dia",
        "date(feito_em) tira só o dia da data com hora. Depois JOIN itens e cardapio e SUM(i.qtd * c.preco).", concept='datas')
    T.t('sb16', 2, 'biel', 'Quem levou mais', 'Quantos pedidos cada motoboy levou? Pedido de balcão não tem motoboy (está NULL): nesse caso aparece "balcão". Motoboy e quantidade.',
        "SELECT COALESCE(motoboy, 'balcão') AS m, COUNT(*) FROM pedidos GROUP BY m",
        "COALESCE(motoboy, 'balcão') troca o NULL; agrupe por essa expressão.", concept='COALESCE')
    T.t('sb17', 2, 'jessica', 'Hora do rush', 'Quantos pedidos entram em cada hora do dia? Hora (00 a 23, do jeito que o strftime devolve) e quantidade, em ordem de hora.',
        "SELECT strftime('%H', feito_em) AS hora, COUNT(*) FROM pedidos GROUP BY hora ORDER BY hora",
        "strftime('%H', feito_em) tira a hora; GROUP BY e ORDER BY por ela.", concept='strftime')
    return '\n'.join(sql), list(T), META
