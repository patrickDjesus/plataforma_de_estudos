#!/usr/bin/env python3
"""Gera os bancos (data/<empresa>.sql) e os pedidos (data/<empresa>.json) do Expediente.

Cada solução é rodada no SQLite: precisa abrir, devolver linhas e (nos pedidos de
"consertar") o SQL quebrado tem que dar resultado diferente da solução.
Rodar:  python3 tools/gerar_dados.py
"""
import os, random, sys, datetime as dt

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from valida import q, inserts, days, pessoa, validate, NOMES_F, NOMES_M, SOBRENOMES  # noqa: E402


# ---------------------------------------------------------------- padaria
def padaria():
    r = random.Random(11)
    sql = ['''CREATE TABLE produtos (id INTEGER PRIMARY KEY, nome TEXT, categoria TEXT, preco REAL, estoque INTEGER);
CREATE TABLE funcionarios (id INTEGER PRIMARY KEY, nome TEXT, cargo TEXT, salario REAL, turno TEXT);
CREATE TABLE vendas (id INTEGER PRIMARY KEY, data TEXT, hora TEXT, produto_id INTEGER, qtd INTEGER, pagamento TEXT);
CREATE TABLE encomendas (id INTEGER PRIMARY KEY, cliente TEXT, telefone TEXT, produto_id INTEGER, qtd INTEGER, data_entrega TEXT, pago INTEGER);''']
    prods = [
        ('Pão francês', 'Pães', 0.9), ('Pão de queijo', 'Salgados', 1.6), ('Pão integral', 'Pães', 9.5),
        ('Pão de forma caseiro', 'Pães', 11.9), ('Baguete', 'Pães', 7.2), ('Pão doce', 'Doces', 3.4),
        ('Sonho de creme', 'Doces', 6.5), ('Croissant', 'Salgados', 7.8), ('Coxinha', 'Salgados', 6.9),
        ('Empada de frango', 'Salgados', 7.4), ('Esfiha de carne', 'Salgados', 5.6), ('Bolo de cenoura', 'Bolos', 32.0),
        ('Bolo de fubá', 'Bolos', 27.5), ('Bolo de chocolate', 'Bolos', 41.0), ('Torta de limão', 'Bolos', 48.0),
        ('Brigadeiro', 'Doces', 2.8), ('Quindim', 'Doces', 6.2), ('Café coado', 'Bebidas', 4.5),
        ('Cappuccino', 'Bebidas', 8.9), ('Suco de laranja', 'Bebidas', 9.9), ('Refrigerante lata', 'Bebidas', 6.0),
        ('Pão de milho', 'Pães', 8.4), ('Rosca de coco', 'Doces', 14.9), ('Misto quente', 'Salgados', 11.5),
        ('Chocolate quente', 'Bebidas', 10.5), ('Pão australiano', 'Pães', 16.9),
    ]
    estoques = [120, 80, 7, 12, 25, 40, 9, 18, 30, 22, 26, 3, 5, 2, 1, 150, 14, 0, 0, 20, 48, 6, 4, 15, 0, 8]
    rows = [(i + 1, n, c, p, estoques[i]) for i, (n, c, p) in enumerate(prods)]
    sql.append(inserts('produtos', ['id', 'nome', 'categoria', 'preco', 'estoque'], rows))
    func = [(1, 'Lúcia Ramos', 'dona', 6500, 'manhã'), (2, 'Jorge Batista', 'padeiro', 3200, 'manhã'),
            (3, 'Carla Nunes', 'caixa', 2150, 'manhã'), (4, 'Tiago Moura', 'atendente', 1890, 'tarde'),
            (5, 'Rosa Lima', 'confeiteira', 2850, 'manhã'), (6, 'Diego Alves', 'atendente', 1890, 'tarde'),
            (7, 'Marta Souza', 'caixa', 2150, 'tarde'), (8, 'Beto Freitas', 'entregador', 1750, 'tarde')]
    sql.append(inserts('funcionarios', ['id', 'nome', 'cargo', 'salario', 'turno'], func))
    vendas = []
    peso = [30, 14, 3, 3, 4, 6, 4, 5, 9, 5, 6, 1, 1, 1, 1, 8, 3, 12, 6, 4, 6, 2, 2, 4, 3, 2]
    vid = 1
    for d in days(dt.date(2026, 11, 1), dt.date(2026, 12, 29)):
        n = r.randint(9, 16) + (5 if d.weekday() >= 5 else 0)
        for _ in range(n):
            pid = r.choices(range(1, len(prods) + 1), weights=peso)[0]
            qtd = r.randint(4, 20) if pid == 1 else r.randint(1, 4)
            h = r.choices([6, 7, 8, 9, 10, 11, 12, 15, 16, 17, 18, 19], weights=[6, 9, 8, 5, 3, 3, 3, 3, 4, 6, 7, 3])[0]
            vendas.append([vid, d.isoformat(), f'{h:02d}:{r.randint(0, 59):02d}', pid, qtd,
                           r.choices(['pix', 'cartão', 'dinheiro'], weights=[5, 4, 2])[0]])
            vid += 1
    # garante horários únicos por dia para a primeira venda
    sql.append(inserts('vendas', ['id', 'data', 'hora', 'produto_id', 'qtd', 'pagamento'], vendas))
    clientes = ['Dona Cida', 'Igreja São José', 'Escola Pequeno Mundo', 'Marcos Vieira', 'Buffet Alegria',
                'Ana Paula', 'Seu Antônio', 'Clínica Bem Estar', 'Fernanda Rocha', 'Condomínio Primavera']
    enc = []
    fones = {c: f'(31) 9{r.randint(1000, 9999)}-{r.randint(1000, 9999)}' for c in clientes}
    for i in range(1, 33):
        c = r.choice(clientes)
        tel = None if c in ('Seu Antônio', 'Marcos Vieira') or r.random() < .12 else fones[c]
        pid = r.choice([12, 13, 14, 15, 16, 17, 23, 9, 10, 1, 2])
        enc.append((i, c, tel, pid, r.randint(1, 6) * (25 if pid in (1, 2, 16, 9, 10) else 1),
                    (dt.date(2026, 12, 18) + dt.timedelta(days=r.randint(0, 20))).isoformat(), 1 if r.random() < .55 else 0))
    sql.append(inserts('encomendas', ['id', 'cliente', 'telefone', 'produto_id', 'qtd', 'data_entrega', 'pago'], enc))

    T = []
    def t(id, lvl, who, title, msg, sol, hint, **kw):
        T.append(dict(id=id, lvl=lvl, from_=who, title=title, msg=msg, sol=sol, hint=hint, **kw))

    t('pd01', 1, 'lucia', 'Lista de preços', 'Meu bem, preciso da lista de todos os produtos com o nome e o preço. Vou imprimir pra pôr no balcão.',
      'SELECT nome, preco FROM produtos', 'SELECT escolhe as colunas, FROM diz a tabela: SELECT nome, preco FROM produtos', concept='SELECT')
    t('pd02', 1, 'carla', 'Só os doces', 'Oi! Um cliente perguntou o que tem de doce. Me passa nome e preço só da categoria Doces?',
      "SELECT nome, preco FROM produtos WHERE categoria = 'Doces'", "Filtre com WHERE categoria = 'Doces' (texto vai entre aspas simples).", concept='WHERE')
    t('pd03', 1, 'lucia', 'Os mais caros', 'Quero ver os produtos que custam mais de 10 reais, do mais caro pro mais barato. Nome e preço.',
      'SELECT nome, preco FROM produtos WHERE preco > 10 ORDER BY preco DESC', 'WHERE preco > 10 e depois ORDER BY preco DESC (DESC = decrescente).', concept='ORDER BY')
    t('pd04', 1, 'carla', 'Cinco mais baratos', 'Vou montar a vitrine de promoção. Me dá os 5 produtos mais baratos do cardápio, nome e preço, do mais barato pro mais caro.',
      'SELECT nome, preco FROM produtos ORDER BY preco LIMIT 5', 'Ordene por preço (crescente é o padrão) e corte com LIMIT 5.', concept='LIMIT')
    t('pd05', 1, 'lucia', 'Quantos produtos?', 'Quantos produtos tem no nosso cardápio, contando os que estão em falta? Só o número.',
      'SELECT COUNT(*) FROM produtos', 'COUNT(*) conta as linhas: SELECT COUNT(*) FROM produtos', concept='COUNT')
    t('pd06', 1, 'jorge', 'Estoque baixo', 'Fala, chefe. Quais produtos estão com estoque abaixo de 10? Nome e estoque, do menor estoque pro maior, que eu já ponho no forno.',
      'SELECT nome, estoque FROM produtos WHERE estoque < 10 ORDER BY estoque', 'WHERE estoque < 10 e ORDER BY estoque.', concept='WHERE')
    t('pd07', 1, 'lucia', 'Turno da manhã', 'Quem trabalha de manhã? Me passa o nome e o cargo.',
      "SELECT nome, cargo FROM funcionarios WHERE turno = 'manhã'", "Use WHERE turno = 'manhã' (com acento, igual está no banco).", concept='WHERE')
    t('pd08', 1, 'carla', 'Tudo que é pão', 'Cliente pediu "tudo que tem pão no nome". Me passa o nome e o preço de cada um?',
      "SELECT nome, preco FROM produtos WHERE nome LIKE '%pão%'", "LIKE com % procura um pedaço: WHERE nome LIKE '%pão%'. (No SQLite o LIKE só ignora maiúscula em letra sem acento: 'Pão' e 'pão' contam, 'PÃO' não.)", concept='LIKE')
    t('pd09', 2, 'lucia', 'Movimento do dia', 'Quantas vendas a gente fez no dia {dia}? Só o número de vendas (linhas), não as unidades.',
      "SELECT COUNT(*) FROM vendas WHERE data = '{dia}'", "COUNT(*) com WHERE data = 'AAAA-MM-DD'.", concept='COUNT',
      params={'dia': ['2026-12-05', '2026-12-12', '2026-12-19', '2026-12-24', '2026-11-28']})
    t('pd10', 2, 'jorge', 'Quanto saiu', 'Quantas unidades do produto de id {pid} saíram no balcão? Só a tabela vendas: encomenda não conta.',
      'SELECT SUM(qtd) FROM vendas WHERE produto_id = {pid}', 'SUM(qtd) soma a coluna qtd. Filtre pelo produto_id.', concept='SUM',
      params={'pid': [1, 2, 9, 16, 18]})
    t('pd11', 2, 'carla', 'Pix de dezembro', 'Quantas vendas foram no pix em dezembro de 2026?',
      "SELECT COUNT(*) FROM vendas WHERE pagamento = 'pix' AND data BETWEEN '2026-12-01' AND '2026-12-31'", 'Junte duas condições com AND. Datas: BETWEEN \'2026-12-01\' AND \'2026-12-31\'.', concept='AND')
    t('pd12', 2, 'lucia', 'Preço médio', 'Qual o preço médio de cada categoria? Categoria e a média arredondada com 2 casas.',
      'SELECT categoria, ROUND(AVG(preco), 2) FROM produtos GROUP BY categoria', 'GROUP BY categoria agrupa; AVG(preco) faz a média; ROUND(x, 2) arredonda.', concept='GROUP BY')
    t('pd13', 2, 'carla', 'Produtos por categoria', 'Quantos produtos tem em cada categoria? Categoria e a quantidade.',
      'SELECT categoria, COUNT(*) FROM produtos GROUP BY categoria', 'COUNT(*) junto com GROUP BY categoria.', concept='GROUP BY')
    t('pd14', 2, 'lucia', 'Sem telefone', 'Tem encomenda sem telefone de contato! Me passa o número da encomenda (id) e o nome do cliente.',
      'SELECT id, cliente FROM encomendas WHERE telefone IS NULL', 'Campo vazio é NULL, e NULL se testa com IS NULL (nunca = NULL).', concept='IS NULL')
    t('pd15', 2, 'carla', 'Quem não pagou', 'Quais encomendas ainda não foram pagas? Cliente e data de entrega, da entrega mais próxima pra mais distante. (pago = 0 é não pago)',
      'SELECT cliente, data_entrega FROM encomendas WHERE pago = 0 ORDER BY data_entrega', 'WHERE pago = 0 ORDER BY data_entrega.', concept='WHERE')
    t('pd16', 1, 'lucia', 'Folha do mês', 'Quanto eu gasto de salário por mês somando todo mundo?',
      'SELECT SUM(salario) FROM funcionarios', 'SUM(salario) FROM funcionarios.', concept='SUM')
    t('pd17', 3, 'lucia', 'Faturamento por pagamento', 'Quanto entrou em cada forma de pagamento? Forma de pagamento e o total em reais (quantidade × preço do produto), arredondado com 2 casas.',
      'SELECT v.pagamento, ROUND(SUM(v.qtd * p.preco), 2) FROM vendas v JOIN produtos p ON p.id = v.produto_id GROUP BY v.pagamento',
      'O preço está em produtos: JOIN produtos p ON p.id = v.produto_id, depois SUM(v.qtd * p.preco) agrupado por pagamento.', concept='JOIN')
    t('pd18', 3, 'jorge', 'O campeão', 'Qual produto mais vende em unidades? Me dá o nome e o total de unidades, só o primeiro.',
      'SELECT p.nome, SUM(v.qtd) AS total FROM vendas v JOIN produtos p ON p.id = v.produto_id GROUP BY p.id, p.nome ORDER BY total DESC LIMIT 1',
      'JOIN para pegar o nome, GROUP BY nome, ORDER BY a soma DESC e LIMIT 1.', concept='JOIN')
    t('pd19', 1, 'jorge', 'Meu SQL não funciona', 'Tentei puxar nome e preço dos bolos e só veio uma coluna estranha. Arruma pra mim?',
      "SELECT nome, preco FROM produtos WHERE categoria = 'Bolos'", 'Sem vírgula entre as colunas, o SQL acha que "preco" é um apelido de nome.', concept='SELECT', kind='fix',
      given="SELECT nome preco FROM produtos WHERE categoria = 'Bolos'")
    t('pd20', 1, 'carla', 'Não veio nada', 'Fiz esse pra ver os doces e veio vazio. O que tem de errado? Quero o nome dos doces.',
      "SELECT nome FROM produtos WHERE categoria = 'Doces'", 'Texto entre aspas tem que estar igualzinho ao do banco, inclusive maiúscula.', concept='WHERE', kind='fix',
      given="SELECT nome FROM produtos WHERE categoria = 'doces'")
    t('pd21', 1, 'lucia', 'Faixa salarial', 'Quem ganha entre 2.000 e 3.000 reais? Nome e salário.',
      'SELECT nome, salario FROM funcionarios WHERE salario BETWEEN 2000 AND 3000', 'BETWEEN 2000 AND 3000 inclui as duas pontas.', concept='BETWEEN')
    t('pd22', 1, 'carla', 'Categorias', 'Quais categorias de produto existem? Cada uma uma vez só.',
      'SELECT DISTINCT categoria FROM produtos', 'DISTINCT tira as repetições.', concept='DISTINCT')
    t('pd23', 2, 'jorge', 'Primeira venda', 'Que horas foi a primeira venda do dia {dia}? Só o horário.',
      "SELECT MIN(hora) FROM vendas WHERE data = '{dia}'", "MIN(hora) pega o menor horário.", concept='MIN',
      params={'dia': ['2026-12-06', '2026-12-13', '2026-12-20', '2026-11-29']})
    t('pd24', 2, 'lucia', 'Clientes fiéis', 'Quais clientes fizeram mais de uma encomenda? Cliente e quantas encomendas fez, do que mais encomendou pro que menos.',
      'SELECT cliente, COUNT(*) AS n FROM encomendas GROUP BY cliente HAVING COUNT(*) > 1 ORDER BY n DESC',
      'Filtro depois de agrupar é HAVING: GROUP BY cliente HAVING COUNT(*) > 1.', concept='HAVING')
    t('pd25', 1, 'carla', 'Sem estoque', 'Quais produtos estão zerados no estoque? Só o nome.',
      'SELECT nome FROM produtos WHERE estoque = 0', 'WHERE estoque = 0.', concept='WHERE')
    t('pd26', 3, 'lucia', 'Venda de Natal', 'Quanto a gente faturou na véspera de Natal (2026-12-24)? Total em reais, quantidade × preço, com 2 casas.',
      "SELECT ROUND(SUM(v.qtd * p.preco), 2) FROM vendas v JOIN produtos p ON p.id = v.produto_id WHERE v.data = '2026-12-24'",
      'JOIN com produtos para ter o preço, WHERE na data e SUM(v.qtd * p.preco).', concept='JOIN')
    t('pd27', 2, 'jorge', 'Contagem errada', 'Quero quantas vendas teve de cada forma de pagamento, mas só veio uma linha. Conserta?',
      'SELECT pagamento, COUNT(*) FROM vendas GROUP BY pagamento', 'Faltou o GROUP BY pagamento.', concept='GROUP BY', kind='fix',
      given='SELECT pagamento, COUNT(*) FROM vendas')
    t('pd28', 3, 'jorge', 'Quanto saiu em dezembro', 'Chefe, quantas unidades de {prod} saíram no balcão em dezembro de 2026? Pelo nome, que eu não decoro id.',
      "SELECT SUM(v.qtd) FROM vendas v JOIN produtos p ON p.id = v.produto_id WHERE p.nome = '{prod}' AND v.data BETWEEN '2026-12-01' AND '2026-12-31'",
      'O nome está em produtos e a quantidade em vendas: JOIN produtos p ON p.id = v.produto_id, depois WHERE no nome e na data e SUM(v.qtd).', concept='JOIN',
      params={'prod': ['Pão francês', 'Coxinha', 'Brigadeiro', 'Pão de queijo', 'Café coado']})
    t('pd29', 2, 'carla', 'Lista pra ligar', 'Vou ligar pra todo mundo que encomendou. Cliente e telefone, uma linha por encomenda. Quando não tiver telefone, escreve "sem telefone" no lugar.',
      "SELECT cliente, COALESCE(telefone, 'sem telefone') FROM encomendas",
      "COALESCE(coluna, 'texto') devolve o texto quando a coluna é NULL.", concept='COALESCE')
    t('pd30', 3, 'lucia', 'Próximas entregas', 'O que tem pra entregar depois de hoje (2026-12-30)? Cliente, nome do produto, quantidade e data de entrega, da entrega mais próxima pra mais distante.',
      "SELECT e.cliente, p.nome, e.qtd, e.data_entrega FROM encomendas e JOIN produtos p ON p.id = e.produto_id WHERE e.data_entrega > '2026-12-30' ORDER BY e.data_entrega",
      'JOIN produtos para trocar o produto_id pelo nome; WHERE data_entrega > hoje; ORDER BY data_entrega.', concept='JOIN')
    t('pd31', 1, 'carla', 'Bolos e doces', 'Cliente quer ver o que tem de Bolos e de Doces. Nome, categoria e preço.',
      "SELECT nome, categoria, preco FROM produtos WHERE categoria IN ('Bolos', 'Doces')",
      "IN serve para uma lista de valores: WHERE categoria IN ('Bolos', 'Doces'). (Ou duas condições com OR.)", concept='IN')
    t('pd32', 2, 'lucia', 'Quantas têm telefone', 'Quantas encomendas a gente tem no total e quantas têm telefone? Duas colunas: total e com telefone.',
      'SELECT COUNT(*), COUNT(telefone) FROM encomendas',
      'COUNT(*) conta todas as linhas; COUNT(coluna) só conta onde a coluna não é NULL.', concept='COUNT')
    t('pd33', 3, 'jorge', 'Os que giram', 'Quais produtos venderam mais de 100 unidades no balcão em dezembro de 2026? Nome e unidades, do que mais vendeu pro que menos.',
      "SELECT p.nome, SUM(v.qtd) AS u FROM vendas v JOIN produtos p ON p.id = v.produto_id WHERE v.data BETWEEN '2026-12-01' AND '2026-12-31' GROUP BY p.id, p.nome HAVING SUM(v.qtd) > 100 ORDER BY u DESC",
      'JOIN produtos, WHERE no mês, GROUP BY produto e HAVING SUM(v.qtd) > 100.', concept='HAVING')
    return '\n'.join(sql), T


# ---------------------------------------------------------------- loja (média)
def loja():
    r = random.Random(22)
    sql = ['''CREATE TABLE clientes (id INTEGER PRIMARY KEY, nome TEXT, email TEXT, cidade TEXT, uf TEXT, criado_em TEXT);
CREATE TABLE produtos (id INTEGER PRIMARY KEY, nome TEXT, categoria TEXT, preco REAL, custo REAL);
CREATE TABLE pedidos (id INTEGER PRIMARY KEY, cliente_id INTEGER, data TEXT, status TEXT, frete REAL, cupom TEXT);
CREATE TABLE itens (pedido_id INTEGER, produto_id INTEGER, qtd INTEGER, preco_unit REAL);
CREATE TABLE avaliacoes (id INTEGER PRIMARY KEY, pedido_id INTEGER, nota INTEGER, comentario TEXT);
CREATE TABLE chamados (id INTEGER PRIMARY KEY, cliente_id INTEGER, aberto_em TEXT, assunto TEXT, resolvido INTEGER);''']
    cidades = [('São Paulo', 'SP'), ('Campinas', 'SP'), ('Santos', 'SP'), ('Rio de Janeiro', 'RJ'), ('Niterói', 'RJ'),
               ('Belo Horizonte', 'MG'), ('Uberlândia', 'MG'), ('Curitiba', 'PR'), ('Londrina', 'PR'), ('Porto Alegre', 'RS'),
               ('Salvador', 'BA'), ('Recife', 'PE'), ('Fortaleza', 'CE'), ('Goiânia', 'GO'), ('Florianópolis', 'SC')]
    usados = set()
    cli = []
    for i in range(1, 141):
        n = pessoa(r, usados)
        c, uf = r.choices(cidades, weights=[14, 5, 3, 9, 3, 7, 2, 5, 2, 4, 4, 3, 3, 2, 3])[0]
        mail = n.lower().replace(' ', '.').translate(str.maketrans('áéíóúâêôãõç', 'aeiouaeoaoc')) + '@' + r.choice(['gmail.com', 'outlook.com', 'yahoo.com.br', 'uol.com.br'])
        cri = dt.date(2025, 1, 1) + dt.timedelta(days=r.randint(0, 700))
        cli.append([i, n, mail, c, uf, cri.isoformat()])
    cats = {
        'Informática': [('Mouse sem fio', 79.9), ('Teclado mecânico', 349.0), ('Monitor 24"', 899.0), ('Webcam HD', 219.0), ('Headset gamer', 289.0), ('SSD 1TB', 459.0), ('Hub USB-C', 149.0), ('Suporte de notebook', 119.0)],
        'Casa': [('Luminária de mesa', 129.0), ('Cafeteira elétrica', 239.0), ('Jogo de toalhas', 159.0), ('Organizador de gaveta', 49.9), ('Panela antiaderente', 189.0), ('Garrafa térmica', 89.9), ('Tapete 2x1', 279.0)],
        'Escritório': [('Cadeira ergonômica', 1290.0), ('Caderno inteligente', 99.0), ('Kit canetas', 34.9), ('Agenda 2027', 59.9), ('Quadro branco', 139.0), ('Mochila notebook', 199.0)],
        'Celulares': [('Capa de silicone', 39.9), ('Carregador turbo', 99.9), ('Fone bluetooth', 199.0), ('Película de vidro', 29.9), ('Power bank', 149.0), ('Smartwatch', 699.0)],
        'Games': [('Controle sem fio', 389.0), ('Jogo de corrida', 249.0), ('Cadeira gamer', 1490.0), ('Mousepad grande', 89.0), ('Volante', 1190.0)],
        'Livros': [('SQL para iniciantes', 89.0), ('Python na prática', 119.0), ('Romance policial', 54.9), ('Box fantasia', 199.0), ('Guia de estatística', 129.0)],
    }
    prods = []
    pid = 1
    for c, ls in cats.items():
        for n, p in ls:
            prods.append((pid, n, c, p, round(p * r.uniform(.45, .7), 2)))
            pid += 1
    sql.append(inserts('produtos', ['id', 'nome', 'categoria', 'preco', 'custo'], prods))
    nunca = {7, 20, 29, 37}  # produtos que ninguém comprou
    sem_pedido = set(r.sample(range(1, 141), 14))
    pedidos, itens = [], []
    usou_bv = set()
    for i in range(1, 621):
        c = r.choice([x for x in range(1, 141) if x not in sem_pedido])
        d = dt.date(2026, 7, 1) + dt.timedelta(days=int(r.triangular(0, 181, 150)))
        st = r.choices(['entregue', 'enviado', 'cancelado', 'pendente'], weights=[70, 12, 9, 9])[0]
        if d > dt.date(2026, 12, 20) and st == 'entregue':
            st = r.choice(['enviado', 'pendente'])
        frete = r.choice([0, 0, 0, 12.9, 15.9, 19.9, 24.9, 29.9, 39.9])
        cupom = r.choices([None, 'BEMVINDO10', 'NATAL15', 'FRETEGRATIS', 'VOLTA5'], weights=[70, 8, 8, 9, 5])[0]
        if cupom == 'NATAL15' and d < dt.date(2026, 12, 1):
            cupom = None  # NATAL15 só vale em dezembro
        if cupom == 'BEMVINDO10':
            if c in usou_bv:
                cupom = None  # boas-vindas só uma vez por cliente
            usou_bv.add(c)
        if cupom == 'FRETEGRATIS':
            frete = 0
        desconto = {'BEMVINDO10': .9, 'NATAL15': .85, 'VOLTA5': .95}.get(cupom, 1)
        pedidos.append((i, c, d.isoformat(), st, frete, cupom))
        for p in r.sample([x for x in range(1, len(prods) + 1) if x not in nunca], r.choices([1, 2, 3, 4], weights=[45, 30, 15, 10])[0]):
            pr = prods[p - 1][3]
            itens.append((i, p, r.choices([1, 2, 3, 5], weights=[70, 20, 7, 3])[0], round(pr * desconto, 2)))
    # ninguém compra antes de se cadastrar
    primeira = {}
    for p in pedidos:
        primeira[p[1]] = min(primeira.get(p[1], p[2]), p[2])
    for c in cli:
        if c[0] in primeira and c[5] > primeira[c[0]]:
            c[5] = (dt.date.fromisoformat(primeira[c[0]]) - dt.timedelta(days=r.randint(1, 90))).isoformat()
    sql.append(inserts('clientes', ['id', 'nome', 'email', 'cidade', 'uf', 'criado_em'], cli))
    sql.append(inserts('pedidos', ['id', 'cliente_id', 'data', 'status', 'frete', 'cupom'], pedidos))
    sql.append(inserts('itens', ['pedido_id', 'produto_id', 'qtd', 'preco_unit'], itens))
    coms = {5: ['Perfeito!', 'Chegou antes do prazo', 'Recomendo demais', 'Ótima qualidade'], 4: ['Gostei', 'Bom produto', 'Embalagem boa'],
            3: ['Ok', 'Demorou um pouco', 'Esperava mais'], 2: ['Veio arranhado', 'Atrasou muito'], 1: ['Veio errado', 'Não funciona', 'Péssimo']}
    av = []
    aid = 1
    for p in pedidos:
        if p[3] == 'entregue' and r.random() < .45:
            nota = r.choices([5, 4, 3, 2, 1], weights=[45, 28, 13, 8, 6])[0]
            av.append((aid, p[0], nota, r.choice(coms[nota]) if r.random() < .8 else None))
            aid += 1
    sql.append(inserts('avaliacoes', ['id', 'pedido_id', 'nota', 'comentario'], av))
    assuntos = ['Atraso na entrega', 'Produto com defeito', 'Troca', 'Cobrança duplicada', 'Cancelamento', 'Nota fiscal']
    ch = []
    for i in range(1, 96):
        ch.append((i, r.randint(1, 140), (dt.date(2026, 9, 1) + dt.timedelta(days=r.randint(0, 119))).isoformat() + f' {r.randint(8, 21):02d}:{r.randint(0, 59):02d}',
                   r.choice(assuntos), 0 if r.random() < .3 else 1))
    sql.append(inserts('chamados', ['id', 'cliente_id', 'aberto_em', 'assunto', 'resolvido'], ch))

    T = []
    def t(id, lvl, who, title, msg, sol, hint, **kw):
        T.append(dict(id=id, lvl=lvl, from_=who, title=title, msg=msg, sol=sol, hint=hint, **kw))
    UF = {'uf': ['SP', 'RJ', 'MG', 'PR', 'BA', 'RS']}
    t('lj01', 1, 'caio', 'Clientes do estado', 'Vou mandar uma campanha regional. Me passa nome e cidade dos clientes de {uf}, em ordem alfabética de nome.',
      "SELECT nome, cidade FROM clientes WHERE uf = '{uf}' ORDER BY nome", "WHERE uf = 'SP' e ORDER BY nome.", concept='WHERE', params=UF)
    t('lj02', 1, 'duda', 'Cancelados de novembro', 'Quantos pedidos foram cancelados em novembro de 2026?',
      "SELECT COUNT(*) FROM pedidos WHERE status = 'cancelado' AND data BETWEEN '2026-11-01' AND '2026-11-30'", 'COUNT(*) com status e data no WHERE.', concept='COUNT')
    t('lj03', 2, 'rafa', 'Quem está esperando', 'Preciso ligar pra quem tem pedido pendente. Me passa o número do pedido e o nome do cliente, pelo número do pedido.',
      "SELECT p.id, c.nome FROM pedidos p JOIN clientes c ON c.id = p.cliente_id WHERE p.status = 'pendente' ORDER BY p.id",
      'JOIN clientes c ON c.id = p.cliente_id liga cada pedido ao seu cliente.', concept='JOIN')
    t('lj04', 1, 'bia', 'Pedidos por status', 'Bom dia! Quantos pedidos temos em cada status? Status e quantidade.',
      'SELECT status, COUNT(*) FROM pedidos GROUP BY status', 'GROUP BY status com COUNT(*).', concept='GROUP BY')
    t('lj05', 2, 'duda', 'Faturamento por mês', 'Quanto faturamos por mês com pedidos entregues? Mês no formato AAAA-MM e o total (qtd × preço unitário) com 2 casas, do mês mais antigo pro mais novo.',
      "SELECT strftime('%Y-%m', p.data) AS mes, ROUND(SUM(i.qtd * i.preco_unit), 2) FROM pedidos p JOIN itens i ON i.pedido_id = p.id WHERE p.status = 'entregue' GROUP BY mes ORDER BY mes",
      "strftime('%Y-%m', data) tira o mês da data. JOIN com itens para somar qtd * preco_unit.", concept='strftime')
    t('lj06', 2, 'bia', 'Melhores clientes', 'Quero mandar um presente pros 5 clientes que mais gastaram em pedidos entregues. Nome e total gasto (2 casas), do maior pro menor.',
      "SELECT c.nome, ROUND(SUM(i.qtd * i.preco_unit), 2) AS total FROM clientes c JOIN pedidos p ON p.cliente_id = c.id JOIN itens i ON i.pedido_id = p.id WHERE p.status = 'entregue' GROUP BY c.id, c.nome ORDER BY total DESC LIMIT 5",
      'Dois JOINs (clientes → pedidos → itens), GROUP BY cliente, ORDER BY o total DESC, LIMIT 5.', concept='JOIN')
    t('lj07', 2, 'caio', 'Encalhados', 'Tem produto que ninguém nunca comprou? Me passa o nome deles.',
      'SELECT p.nome FROM produtos p LEFT JOIN itens i ON i.produto_id = p.id WHERE i.produto_id IS NULL',
      'LEFT JOIN mantém o produto mesmo sem item; quem não tem par fica com NULL do lado de itens.', concept='LEFT JOIN')
    t('lj08', 2, 'caio', 'Cadastrou e sumiu', 'Quais clientes nunca fizeram pedido? Nome e email.',
      'SELECT c.nome, c.email FROM clientes c LEFT JOIN pedidos p ON p.cliente_id = c.id WHERE p.id IS NULL',
      'LEFT JOIN pedidos e WHERE p.id IS NULL. (NOT IN com subconsulta também serve.)', concept='LEFT JOIN')
    t('lj09', 3, 'duda', 'Ticket médio por estado', 'Qual o ticket médio (valor médio por pedido entregue, sem frete) de cada estado? UF e o valor com 2 casas, do maior pro menor.',
      "SELECT uf, ROUND(AVG(total), 2) AS ticket FROM (SELECT c.uf, p.id, SUM(i.qtd * i.preco_unit) AS total FROM pedidos p JOIN clientes c ON c.id = p.cliente_id JOIN itens i ON i.pedido_id = p.id WHERE p.status = 'entregue' GROUP BY c.uf, p.id) GROUP BY uf ORDER BY ticket DESC",
      'Primeiro some cada pedido (subconsulta agrupada por pedido), depois tire a média por UF.', concept='subconsulta')
    t('lj10', 3, 'caio', 'Categorias que giram', 'Quais categorias venderam mais de 150 unidades (todos os pedidos, menos cancelados)? Categoria e unidades.',
      "SELECT pr.categoria, SUM(i.qtd) FROM itens i JOIN produtos pr ON pr.id = i.produto_id JOIN pedidos p ON p.id = i.pedido_id WHERE p.status <> 'cancelado' GROUP BY pr.categoria HAVING SUM(i.qtd) > 150",
      'Junte itens, produtos e pedidos; tire cancelados no WHERE e filtre a soma no HAVING.', concept='HAVING')
    t('lj11', 2, 'rafa', 'Nota por mês', 'Como está a nota média das avaliações por mês do pedido? Mês (AAAA-MM) e média com 2 casas, em ordem de mês.',
      "SELECT strftime('%Y-%m', p.data) AS mes, ROUND(AVG(a.nota), 2) FROM avaliacoes a JOIN pedidos p ON p.id = a.pedido_id GROUP BY mes ORDER BY mes",
      'avaliacoes → pedidos pelo pedido_id; agrupe pelo mês da data do pedido.', concept='JOIN')
    t('lj12', 1, 'caio', 'Uso de cupom', 'Quantos pedidos usaram cada cupom? Cupom e quantidade. Ignora pedido sem cupom.',
      'SELECT cupom, COUNT(*) FROM pedidos WHERE cupom IS NOT NULL GROUP BY cupom', 'WHERE cupom IS NOT NULL antes do GROUP BY.', concept='GROUP BY')
    t('lj13', 1, 'duda', 'Margem dos produtos', 'Quais os 10 produtos com maior margem em reais (preço − custo)? Nome e margem com 2 casas, da maior pra menor.',
      'SELECT nome, ROUND(preco - custo, 2) AS margem FROM produtos ORDER BY margem DESC LIMIT 10', 'Dá para fazer conta no SELECT: preco - custo AS margem.', concept='cálculo')
    t('lj14', 2, 'rafa', 'Chamados em aberto', 'Quais chamados ainda não foram resolvidos? Id do chamado, nome e email do cliente e o assunto, do mais antigo pro mais novo.',
      'SELECT ch.id, c.nome, c.email, ch.assunto FROM chamados ch JOIN clientes c ON c.id = ch.cliente_id WHERE ch.resolvido = 0 ORDER BY ch.aberto_em',
      'JOIN clientes pelo cliente_id, WHERE resolvido = 0, ORDER BY aberto_em.', concept='JOIN')
    t('lj15', 2, 'rafa', 'Clientes que reclamam', 'Quem abriu mais de um chamado? Nome do cliente e quantos chamados, do que mais abriu pro que menos.',
      'SELECT c.nome, COUNT(*) AS n FROM chamados ch JOIN clientes c ON c.id = ch.cliente_id GROUP BY c.id, c.nome HAVING COUNT(*) > 1 ORDER BY n DESC',
      'GROUP BY cliente e HAVING COUNT(*) > 1.', concept='HAVING')
    t('lj16', 3, 'duda', 'Faixas de frete', 'Separa TODOS os pedidos (cancelados também) em faixas de frete. Escreve a faixa exatamente assim: "grátis" (frete 0), "até 20" (até R$ 20) e "acima de 20". Faixa e quantidade de pedidos.',
      "SELECT CASE WHEN frete = 0 THEN 'grátis' WHEN frete <= 20 THEN 'até 20' ELSE 'acima de 20' END AS faixa, COUNT(*) FROM pedidos GROUP BY faixa",
      'CASE WHEN ... THEN ... ELSE ... END cria a faixa; depois GROUP BY faixa.', concept='CASE')
    t('lj17', 2, 'leo', 'Meu JOIN explodiu', 'Fiz esse SQL pra listar pedido pendente com o nome do cliente e veio uma montanha de linhas! Arruma? (id do pedido e nome)',
      "SELECT p.id, c.nome FROM pedidos p JOIN clientes c ON c.id = p.cliente_id WHERE p.status = 'pendente'",
      'JOIN sem ON junta cada pedido com TODOS os clientes. Falta dizer como eles se ligam.', concept='JOIN', kind='fix',
      given="SELECT p.id, c.nome FROM pedidos p JOIN clientes c WHERE p.status = 'pendente'")
    t('lj18', 2, 'leo', 'Erro de HAVING', 'Quero os clientes (id) com mais de 6 pedidos e a quantidade, mas dá erro. Me ajuda?',
      'SELECT cliente_id, COUNT(*) FROM pedidos GROUP BY cliente_id HAVING COUNT(*) > 6',
      'Não dá para usar COUNT no WHERE: filtro de grupo vai no HAVING, depois do GROUP BY.', concept='HAVING', kind='fix',
      given='SELECT cliente_id, COUNT(*) FROM pedidos WHERE COUNT(*) > 6 GROUP BY cliente_id')
    t('lj19', 3, 'bia', 'Frete acima da média', 'Quais pedidos de clientes da cidade do Rio de Janeiro pagaram frete acima da média geral? Média geral = média do frete de TODOS os pedidos, com os de frete 0 e os cancelados. Id do pedido e frete.',
      "SELECT p.id, p.frete FROM pedidos p JOIN clientes c ON c.id = p.cliente_id WHERE c.cidade = 'Rio de Janeiro' AND p.frete > (SELECT AVG(frete) FROM pedidos)",
      'A média geral vem de uma subconsulta: p.frete > (SELECT AVG(frete) FROM pedidos).', concept='subconsulta')
    t('lj20', 2, 'caio', 'Novos de 2026', 'Quantos clientes se cadastraram em 2026 e já fizeram pelo menos um pedido?',
      "SELECT COUNT(DISTINCT c.id) FROM clientes c JOIN pedidos p ON p.cliente_id = c.id WHERE c.criado_em >= '2026-01-01'",
      'JOIN com pedidos mostra quem comprou; COUNT(DISTINCT c.id) não conta o mesmo cliente duas vezes.', concept='DISTINCT')
    t('lj21', 1, 'bia', 'Livros do catálogo', 'Me passa o nome e o preço dos produtos de Livros, do mais barato pro mais caro.',
      "SELECT nome, preco FROM produtos WHERE categoria = 'Livros' ORDER BY preco", "WHERE categoria = 'Livros' ORDER BY preco.", concept='ORDER BY')
    t('lj22', 2, 'bia', 'Notas baixas', 'Quais clientes deram nota 1 ou 2? Nome do cliente, id do pedido e a nota, da menor nota pra maior e depois pelo id do pedido.',
      'SELECT c.nome, p.id, a.nota FROM avaliacoes a JOIN pedidos p ON p.id = a.pedido_id JOIN clientes c ON c.id = p.cliente_id WHERE a.nota <= 2 ORDER BY a.nota, p.id',
      'avaliacoes → pedidos → clientes; WHERE nota <= 2 (ou IN (1, 2)).', concept='JOIN')
    t('lj23', 2, 'leo', 'Soma estranha', 'Quero o total de itens vendidos por produto (nome e unidades), mas meu SQL só traz uma linha. Pode ver?',
      'SELECT pr.nome, SUM(i.qtd) FROM itens i JOIN produtos pr ON pr.id = i.produto_id GROUP BY pr.id, pr.nome',
      'Coluna sem função de agregação junto com SUM precisa de GROUP BY.', concept='GROUP BY', kind='fix',
      given='SELECT pr.nome, SUM(i.qtd) FROM itens i JOIN produtos pr ON pr.id = i.produto_id')
    t('lj24', 3, 'duda', 'Cupom vale a pena?', 'Compara o ticket médio (soma dos itens, sem frete) dos pedidos entregues com cupom e sem cupom. Primeira coluna com o texto exato "com cupom" ou "sem cupom", segunda com a média por pedido (2 casas).',
      "SELECT CASE WHEN cupom IS NULL THEN 'sem cupom' ELSE 'com cupom' END AS tipo, ROUND(AVG(total), 2) FROM (SELECT p.id, p.cupom, SUM(i.qtd * i.preco_unit) AS total FROM pedidos p JOIN itens i ON i.pedido_id = p.id WHERE p.status = 'entregue' GROUP BY p.id) GROUP BY tipo",
      'Subconsulta somando cada pedido; fora dela, CASE para o tipo e AVG.', concept='CASE')
    t('lj25', 1, 'caio', 'Sudeste', 'Campanha do Sudeste! Nome e UF dos clientes de SP, RJ, MG ou ES, em ordem alfabética de nome.',
      "SELECT nome, uf FROM clientes WHERE uf IN ('SP', 'RJ', 'MG', 'ES') ORDER BY nome",
      "Lista de valores com IN: WHERE uf IN ('SP', 'RJ', 'MG', 'ES'). Não tem cliente do ES? Tudo bem, o IN só não acha nada.", concept='IN')
    t('lj26', 1, 'duda', 'Pedidos com cupom', 'Quantos pedidos temos no total e quantos usaram cupom? Duas colunas: total e com cupom.',
      'SELECT COUNT(*), COUNT(cupom) FROM pedidos',
      'COUNT(*) conta todas as linhas; COUNT(cupom) pula as linhas em que cupom é NULL.', concept='COUNT')
    t('lj27', 2, 'bia', 'Cupom ou nada', 'Quero o uso de cupom em dezembro de 2026 numa tabela só: cupom e quantidade de pedidos. Pedido sem cupom aparece como "nenhum".',
      "SELECT COALESCE(cupom, 'nenhum') AS c, COUNT(*) FROM pedidos WHERE data BETWEEN '2026-12-01' AND '2026-12-31' GROUP BY c",
      "COALESCE(cupom, 'nenhum') troca o NULL por texto; agrupe por essa expressão.", concept='COALESCE')
    t('lj28', 2, 'rafa', 'Chamados por cliente', 'Todos os clientes de {uf} com quantos chamados cada um abriu, inclusive quem abriu 0. Nome e quantidade.',
      "SELECT c.nome, COUNT(ch.id) FROM clientes c LEFT JOIN chamados ch ON ch.cliente_id = c.id WHERE c.uf = '{uf}' GROUP BY c.id, c.nome",
      'LEFT JOIN mantém quem não tem chamado; COUNT(ch.id) conta 0 para eles (COUNT(*) contaria 1).', concept='LEFT JOIN', params={'uf': ['SP', 'RJ', 'MG']})
    t('lj29', 2, 'caio', 'De onde é o email', 'Qual provedor de email nossos clientes mais usam? O domínio (o que vem depois do @) e quantos clientes, do maior pro menor.',
      "SELECT SUBSTR(email, INSTR(email, '@') + 1) AS dominio, COUNT(*) AS n FROM clientes GROUP BY dominio ORDER BY n DESC",
      "INSTR(email, '@') diz a posição do @; SUBSTR(email, posição + 1) pega o resto. Depois GROUP BY.", concept='SUBSTR')
    t('lj30', 2, 'rafa', 'Chamado esquecido', 'Quais chamados não resolvidos foram abertos há mais de 60 dias (hoje é 2026-12-30)? Id, assunto e a data de abertura, do mais antigo pro mais novo.',
      "SELECT id, assunto, aberto_em FROM chamados WHERE resolvido = 0 AND aberto_em < date('2026-12-30', '-60 days') ORDER BY aberto_em",
      "date('2026-12-30', '-60 days') dá a data de 60 dias atrás; compare aberto_em com ela.", concept='datas')
    t('lj31', 3, 'leo', 'Frete em dobro', 'Somei o frete dos pedidos entregues por UF e o financeiro disse que está inflado. Eu juntei com itens porque copiei de outro SQL... UF e frete total (2 casas).',
      "SELECT c.uf, ROUND(SUM(p.frete), 2) FROM pedidos p JOIN clientes c ON c.id = p.cliente_id WHERE p.status = 'entregue' GROUP BY c.uf",
      'O JOIN com itens repete o pedido uma vez por item, e o frete é somado várias vezes. Tire itens da consulta.', concept='JOIN', kind='fix',
      given="SELECT c.uf, ROUND(SUM(p.frete), 2) FROM pedidos p JOIN clientes c ON c.id = p.cliente_id JOIN itens i ON i.pedido_id = p.id WHERE p.status = 'entregue' GROUP BY c.uf")
    t('lj32', 3, 'rafa', 'Sumiu o fim do mês', 'Quero quantos chamados foram abertos em outubro de 2026, mas acho que o meu SQL perde os do dia 31. Só o número.',
      "SELECT COUNT(*) FROM chamados WHERE aberto_em >= '2026-10-01' AND aberto_em < '2026-11-01'",
      "aberto_em tem hora: '2026-10-31 14:20' é maior que '2026-10-31', então o BETWEEN para na meia-noite. Use aberto_em < '2026-11-01'.", concept='datas', kind='fix',
      given="SELECT COUNT(*) FROM chamados WHERE aberto_em BETWEEN '2026-10-01' AND '2026-10-31'")
    return '\n'.join(sql), T


# ---------------------------------------------------------------- multinacional
def atlas():
    r = random.Random(33)
    sql = ['''CREATE TABLE paises (id INTEGER PRIMARY KEY, nome TEXT, continente TEXT);
CREATE TABLE filiais (id INTEGER PRIMARY KEY, cidade TEXT, pais_id INTEGER, aberta_em TEXT);
CREATE TABLE funcionarios (id INTEGER PRIMARY KEY, nome TEXT, cargo TEXT, filial_id INTEGER, gerente_id INTEGER, salario REAL, admitido_em TEXT);
CREATE TABLE clientes (id INTEGER PRIMARY KEY, empresa TEXT, pais_id INTEGER, segmento TEXT);
CREATE TABLE envios (id INTEGER PRIMARY KEY, cliente_id INTEGER, filial_id INTEGER, destino_pais_id INTEGER, despachado_em TEXT, entregue_em TEXT, peso_kg REAL, valor REAL, status TEXT);
CREATE TABLE ocorrencias (id INTEGER PRIMARY KEY, envio_id INTEGER, tipo TEXT, registrada_em TEXT);''']
    paises = [(1, 'Brasil', 'América do Sul'), (2, 'Argentina', 'América do Sul'), (3, 'Chile', 'América do Sul'),
              (4, 'Estados Unidos', 'América do Norte'), (5, 'México', 'América do Norte'), (6, 'Canadá', 'América do Norte'),
              (7, 'Portugal', 'Europa'), (8, 'Alemanha', 'Europa'), (9, 'Reino Unido', 'Europa'), (10, 'Espanha', 'Europa'),
              (11, 'Japão', 'Ásia'), (12, 'Índia', 'Ásia'), (13, 'África do Sul', 'África'), (14, 'Austrália', 'Oceania')]
    sql.append(inserts('paises', ['id', 'nome', 'continente'], paises))
    fil = [(1, 'São Paulo', 1), (2, 'Rio de Janeiro', 1), (3, 'Curitiba', 1), (4, 'Recife', 1), (5, 'Buenos Aires', 2),
           (6, 'Santiago', 3), (7, 'Miami', 4), (8, 'Chicago', 4), (9, 'Cidade do México', 5), (10, 'Toronto', 6),
           (11, 'Lisboa', 7), (12, 'Hamburgo', 8), (13, 'Londres', 9), (14, 'Madri', 10), (15, 'Tóquio', 11),
           (16, 'Mumbai', 12), (17, 'Joanesburgo', 13), (18, 'Sydney', 14)]
    fil = [(i, c, p, f'{r.randint(2004, 2023)}-{r.randint(1, 12):02d}-01') for i, c, p in fil]
    fil[0] = (1, 'São Paulo', 1, '2005-03-01')  # a sede é a mais antiga
    aberta = {f[0]: dt.date.fromisoformat(f[3]) for f in fil}
    cont_de = {p[0]: p[2] for p in paises}

    def admite(filial, ano0, ano1):
        d = dt.date(r.randint(ano0, ano1), r.randint(1, 12), r.randint(1, 28))
        if d < aberta[filial]:  # ninguém entra antes da filial abrir
            d = min(aberta[filial] + dt.timedelta(days=r.randint(0, 400)), dt.date(2026, 11, 30))
        return d.isoformat()
    sql.append(inserts('filiais', ['id', 'cidade', 'pais_id', 'aberta_em'], fil))
    usados = set()
    func = []
    fid = 1
    ceo = fid
    func.append((fid, 'Kenji Watanabe', 'Diretor geral', 1, None, 68000.0, '2008-03-10')); fid += 1
    # diretor(a) regional por continente, sentado na primeira filial do continente
    vps = {}
    for f in fil:
        ct = cont_de[f[2]]
        if ct not in vps:
            vps[ct] = fid
            func.append((fid, pessoa(r, usados), 'Diretor regional', f[0], ceo, round(r.uniform(38000, 52000), 2), admite(f[0], 2009, 2020))); fid += 1
    for f in fil:
        ger = fid
        func.append((fid, pessoa(r, usados), 'Gerente de filial', f[0], vps[cont_de[f[2]]], round(r.uniform(18000, 32000), 2), admite(f[0], 2010, 2022))); fid += 1
        sup = []
        for _ in range(2):
            sup.append(fid)
            func.append((fid, pessoa(r, usados), 'Supervisor', f[0], ger, round(r.uniform(9000, 17000), 2), admite(f[0], 2014, 2024))); fid += 1
        lider = []
        for _ in range(r.randint(5, 9)):
            cargo = r.choice(['Analista', 'Operador', 'Motorista', 'Assistente', 'Analista sênior'])
            sal = {'Analista': (6000, 9500), 'Operador': (3200, 5200), 'Motorista': (3800, 6200), 'Assistente': (2900, 4600), 'Analista sênior': (9000, 19000)}[cargo]
            chefe = r.choice(lider) if lider and cargo in ('Operador', 'Motorista', 'Assistente') and r.random() < .5 else r.choice(sup)
            if cargo == 'Analista sênior':
                lider.append(fid)
            func.append((fid, pessoa(r, usados), cargo, f[0], chefe, round(r.uniform(*sal), 2), admite(f[0], 2016, 2026))); fid += 1
    sql.append(inserts('funcionarios', ['id', 'nome', 'cargo', 'filial_id', 'gerente_id', 'salario', 'admitido_em'], func))
    pref = ['Nova', 'Grupo', 'Indústria', 'Global', 'Rede', 'Cia.', 'Mega', 'Agro', 'Tech', 'Farma']
    suf = ['Alfa', 'Horizonte', 'Pampa', 'Andes', 'Sol', 'Atlântico', 'Boreal', 'Delta', 'Prisma', 'Aurora', 'Vértice', 'Fênix', 'Orion', 'Raiz', 'Lumen', 'Norte', 'Cais', 'Pinhal', 'Serra', 'Brisa']
    seg = ['Varejo', 'Indústria', 'Farmácia', 'Agro', 'Tecnologia', 'Moda']
    cli, nomes = [], set()
    for i in range(1, 161):
        while True:
            n = r.choice(pref) + ' ' + r.choice(suf)
            if n not in nomes:
                nomes.add(n); break
        cli.append((i, n, r.choices(range(1, 15), weights=[22, 6, 5, 12, 5, 4, 5, 6, 6, 5, 5, 4, 3, 3])[0], r.choice(seg)))
    sql.append(inserts('clientes', ['id', 'empresa', 'pais_id', 'segmento'], cli))
    env, oc = [], []
    hoje = dt.date(2026, 12, 30)
    oid = 1
    usado = set()
    filial_peso = [14, 7, 5, 4, 5, 4, 7, 5, 4, 3, 4, 4, 5, 3, 3, 3, 2, 2]
    for i in range(1, 3601):
        c = r.randint(1, 160)
        f = r.choices(range(1, 19), weights=filial_peso)[0]
        dest = r.choices(range(1, 15), weights=[18, 6, 5, 12, 6, 4, 5, 8, 7, 5, 5, 4, 3, 3])[0]
        d = dt.date(2026, 1, 2) + dt.timedelta(days=int(r.triangular(0, 362, 300)))
        while (c, d) in usado:  # um envio por cliente por dia
            d -= dt.timedelta(days=1)
        usado.add((c, d))
        prazo = r.randint(2, 14) + (0 if dest == fil[f - 1][2] else r.randint(2, 9))
        st = 'entregue'
        ent = d + dt.timedelta(days=prazo)
        if ent > hoje:
            st, ent = 'em trânsito', None
        rnd = r.random()
        if st == 'entregue' and rnd < .05:
            st, ent = 'extraviado', None
        elif st == 'entregue' and rnd < .09 and (hoje - d).days > 20:
            st, ent = 'atrasado', None
        if st == 'atrasado' and d < dt.date(2026, 10, 1):
            st = 'extraviado'  # atrasado há meses vira extraviado
        if f in (6, 15, 18) and st == 'extraviado':
            st, ent = 'entregue', d + dt.timedelta(days=prazo)
        peso = round(r.lognormvariate(3.2, 1.0), 1)
        valor = round((peso * r.uniform(8, 22) + r.uniform(40, 300)) * 10, 2)
        env.append((i, c, f, dest, d.isoformat(), ent.isoformat() if ent else None, peso, valor, st))
        if st in ('atrasado', 'extraviado') or r.random() < .08:
            for _ in range(r.choice([1, 1, 2])):
                oc.append((oid, i, r.choice(['Avaria', 'Endereço incorreto', 'Retido na alfândega', 'Atraso no voo', 'Greve', 'Cliente ausente']),
                           (d + dt.timedelta(days=r.randint(1, max(1, min(6, prazo) if ent else 6)))).isoformat())); oid += 1
    # o sistema duplicou algumas ocorrências (mesmo envio, tipo e data)
    for o in r.sample(oc[:], 23):
        oc.append((oid, o[1], o[2], o[3])); oid += 1
    sql.append(inserts('envios', ['id', 'cliente_id', 'filial_id', 'destino_pais_id', 'despachado_em', 'entregue_em', 'peso_kg', 'valor', 'status'], env))
    sql.append(inserts('ocorrencias', ['id', 'envio_id', 'tipo', 'registrada_em'], oc))

    T = []
    def t(id, lvl, who, title, msg, sol, hint, **kw):
        T.append(dict(id=id, lvl=lvl, from_=who, title=title, msg=msg, sol=sol, hint=hint, **kw))
    t('at01', 1, 'helena', 'Envios por continente', 'Pra reunião das 10h: quantos envios foram para cada continente de destino? Continente e quantidade, do maior pro menor.',
      'SELECT pa.continente, COUNT(*) AS n FROM envios e JOIN paises pa ON pa.id = e.destino_pais_id GROUP BY pa.continente ORDER BY n DESC',
      'JOIN paises pelo destino_pais_id e GROUP BY continente.', concept='JOIN')
    t('at02', 2, 'marcos', 'Quem responde a quem', 'O RH pediu: em {cidade}, nome de cada funcionário e o nome do gerente direto dele, em ordem de nome do funcionário. Só quem tem gerente.',
      "SELECT f.nome, g.nome FROM funcionarios f JOIN funcionarios g ON g.id = f.gerente_id JOIN filiais fi ON fi.id = f.filial_id WHERE fi.cidade = '{cidade}' ORDER BY f.nome",
      'Self join: a mesma tabela duas vezes, com apelidos diferentes (f e g), ligando g.id = f.gerente_id.', concept='self join',
      params={'cidade': ['Lisboa', 'Toronto', 'Santiago', 'Hamburgo', 'Recife']})
    t('at03', 3, 'kenji', 'Ranking de filiais', 'Quero o ranking das filiais pelo valor despachado no 4º trimestre (out a dez de 2026). Cidade, total com 2 casas e a posição (RANK), do 1º ao último.',
      "SELECT fi.cidade, ROUND(SUM(e.valor), 2) AS total, RANK() OVER (ORDER BY SUM(e.valor) DESC) AS posicao FROM envios e JOIN filiais fi ON fi.id = e.filial_id WHERE e.despachado_em BETWEEN '2026-10-01' AND '2026-12-31' GROUP BY fi.cidade ORDER BY posicao",
      'Função de janela depois do GROUP BY: RANK() OVER (ORDER BY SUM(e.valor) DESC).', concept='RANK')
    t('at04', 3, 'priya', 'Top 3 clients per country', 'Hi! Para o board de Londres: os 3 clientes com maior valor enviado em cada país do cliente. País, empresa e total (2 casas), por país e depois do maior pro menor.',
      'WITH t AS (SELECT pa.nome AS pais, c.empresa, SUM(e.valor) AS total, ROW_NUMBER() OVER (PARTITION BY pa.nome ORDER BY SUM(e.valor) DESC) AS rn FROM envios e JOIN clientes c ON c.id = e.cliente_id JOIN paises pa ON pa.id = c.pais_id GROUP BY pa.nome, c.empresa) SELECT pais, empresa, ROUND(total, 2) AS total FROM t WHERE rn <= 3 ORDER BY pais, total DESC',
      'Numere dentro de cada país com ROW_NUMBER() OVER (PARTITION BY país ORDER BY total DESC) numa CTE e filtre rn <= 3.', concept='ROW_NUMBER')
    t('at05', 2, 'helena', 'Tempo de entrega', 'Tempo médio de entrega em dias por filial (só entregues). Cidade e média com 1 casa, da mais rápida pra mais lenta.',
      "SELECT fi.cidade, ROUND(AVG(julianday(e.entregue_em) - julianday(e.despachado_em)), 1) AS dias FROM envios e JOIN filiais fi ON fi.id = e.filial_id WHERE e.status = 'entregue' GROUP BY fi.cidade ORDER BY dias",
      'julianday(data) vira número de dias; a diferença entre duas é o tempo.', concept='datas')
    t('at06', 2, 'julia', 'Parados na estrada', 'Envios em trânsito despachados há mais de 10 dias (hoje é 2026-12-30). Id, cidade da filial e data de despacho, do mais antigo pro mais novo.',
      "SELECT e.id, fi.cidade, e.despachado_em FROM envios e JOIN filiais fi ON fi.id = e.filial_id WHERE e.status = 'em trânsito' AND e.despachado_em < date('2026-12-30', '-10 days') ORDER BY e.despachado_em",
      "date('2026-12-30', '-10 days') dá a data de 10 dias antes.", concept='datas')
    t('at07', 3, 'kenji', 'Receita acumulada', 'Receita por mês de despacho em 2026 (todo valor despachado, extraviado também) e o acumulado do ano. Mês (AAAA-MM), receita e acumulado, ambos com 2 casas, em ordem de mês.',
      "WITH m AS (SELECT strftime('%Y-%m', despachado_em) AS mes, SUM(valor) AS receita FROM envios GROUP BY mes) SELECT mes, ROUND(receita, 2), ROUND(SUM(receita) OVER (ORDER BY mes), 2) FROM m ORDER BY mes",
      'CTE com a receita por mês; o acumulado é SUM(receita) OVER (ORDER BY mes).', concept='janela')
    t('at08', 4, 'kenji', 'Crescimento mês a mês', 'E quanto a receita (todo valor despachado) cresceu ou caiu em relação ao mês anterior? Mês, receita e diferença pro mês anterior (2 casas). No primeiro mês a diferença fica vazia.',
      "WITH m AS (SELECT strftime('%Y-%m', despachado_em) AS mes, SUM(valor) AS receita FROM envios GROUP BY mes) SELECT mes, ROUND(receita, 2), ROUND(receita - LAG(receita) OVER (ORDER BY mes), 2) FROM m ORDER BY mes",
      'LAG(receita) OVER (ORDER BY mes) traz o valor da linha anterior.', concept='LAG')
    t('at09', 3, 'helena', 'Filiais sem extravio', 'Quais filiais nunca tiveram envio extraviado? Só a cidade, em ordem alfabética.',
      "SELECT fi.cidade FROM filiais fi WHERE NOT EXISTS (SELECT 1 FROM envios e WHERE e.filial_id = fi.id AND e.status = 'extraviado') ORDER BY fi.cidade",
      "NOT EXISTS (SELECT 1 FROM envios e WHERE e.filial_id = fi.id AND e.status = 'extraviado').", concept='NOT EXISTS')
    t('at10', 4, 'marcos', 'Ganha mais que o chefe', 'Fofoca do RH: tem gente ganhando mais que o próprio gerente? Nome do funcionário, salário dele, nome do gerente e salário do gerente.',
      'SELECT f.nome, f.salario, g.nome, g.salario FROM funcionarios f JOIN funcionarios g ON g.id = f.gerente_id WHERE f.salario > g.salario',
      'Self join e compare f.salario > g.salario.', concept='self join')
    t('at11', 3, 'helena', 'Taxa de ocorrência', 'Qual % dos envios de cada filial teve ao menos uma ocorrência? Cidade e a % com 1 casa, da maior pra menor.',
      'SELECT fi.cidade, ROUND(100.0 * COUNT(DISTINCT o.envio_id) / COUNT(DISTINCT e.id), 1) AS pct FROM envios e JOIN filiais fi ON fi.id = e.filial_id LEFT JOIN ocorrencias o ON o.envio_id = e.id GROUP BY fi.cidade ORDER BY pct DESC',
      'LEFT JOIN ocorrencias; COUNT(DISTINCT o.envio_id) conta envios com ocorrência. Use 100.0 para a divisão não ser inteira.', concept='LEFT JOIN')
    t('at12', 2, 'julia', 'Termina pra mim?', 'Comecei a CTE com o total por cliente, mas tive que ir pra uma call. Termina? Quero empresa e total (2 casas) só de quem passou de 280 mil, do maior pro menor.',
      "WITH tot AS (SELECT c.empresa, SUM(e.valor) AS total FROM envios e JOIN clientes c ON c.id = e.cliente_id GROUP BY c.empresa) SELECT empresa, ROUND(total, 2) FROM tot WHERE total > 280000 ORDER BY total DESC",
      'A CTE já está pronta: falta o SELECT final usando "tot", com WHERE total > 280000 e ORDER BY.', concept='CTE', kind='finish',
      given="WITH tot AS (\n  SELECT c.empresa, SUM(e.valor) AS total\n  FROM envios e JOIN clientes c ON c.id = e.cliente_id\n  GROUP BY c.empresa\n)\n-- falta o SELECT final aqui\n")
    t('at13', 3, 'pedro', 'Sumiram filiais', 'Oi, sou o Pedro, estagiário. Queria TODAS as filiais com quantos envios extraviados cada uma teve (zero também), mas as que têm zero somem. Me ajuda?',
      "SELECT fi.cidade, COUNT(e.id) FROM filiais fi LEFT JOIN envios e ON e.filial_id = fi.id AND e.status = 'extraviado' GROUP BY fi.cidade",
      'Filtrar a tabela da direita no WHERE desfaz o LEFT JOIN. Leve a condição do status para o ON.', concept='LEFT JOIN', kind='fix',
      given="SELECT fi.cidade, COUNT(e.id) FROM filiais fi LEFT JOIN envios e ON e.filial_id = fi.id WHERE e.status = 'extraviado' GROUP BY fi.cidade")
    t('at14', 3, 'pedro', 'Contagem errada', 'Quero quantas ocorrências cada envio em trânsito teve. Os que não têm nenhuma deviam dar 0, mas aparecem com 1! Id do envio e quantidade.',
      "SELECT e.id, COUNT(o.id) FROM envios e LEFT JOIN ocorrencias o ON o.envio_id = e.id WHERE e.status = 'em trânsito' GROUP BY e.id",
      'COUNT(*) conta a linha mesmo vazia. COUNT(o.id) só conta quando existe ocorrência.', concept='COUNT', kind='fix',
      given="SELECT e.id, COUNT(*) FROM envios e LEFT JOIN ocorrencias o ON o.envio_id = e.id WHERE e.status = 'em trânsito' GROUP BY e.id")
    t('at15', 2, 'pedro', 'Média sem vírgula', 'Calculei o peso médio por filial assim e veio tudo número redondo, sem casa decimal. Cidade e média com 2 casas, por favor.',
      'SELECT fi.cidade, ROUND(AVG(e.peso_kg), 2) FROM envios e JOIN filiais fi ON fi.id = e.filial_id GROUP BY fi.cidade',
      'O CAST para INTEGER joga fora a parte decimal e inteiro dividido por inteiro dá inteiro no SQLite. Tire o CAST e use AVG (ou SUM(...) * 1.0 / COUNT(*)).', concept='tipos', kind='fix',
      given='SELECT fi.cidade, ROUND(CAST(SUM(e.peso_kg) AS INTEGER) / COUNT(*), 2) FROM envios e JOIN filiais fi ON fi.id = e.filial_id GROUP BY fi.cidade',
      )
    t('at16', 3, 'priya', 'Segment ranking', 'Ranking dos segmentos de cliente pelo valor total enviado, sem pular posição em empate (DENSE_RANK). Segmento, total (2 casas) e posição.',
      'SELECT c.segmento, ROUND(SUM(e.valor), 2) AS total, DENSE_RANK() OVER (ORDER BY SUM(e.valor) DESC) AS pos FROM envios e JOIN clientes c ON c.id = e.cliente_id GROUP BY c.segmento ORDER BY pos',
      'DENSE_RANK() OVER (ORDER BY SUM(e.valor) DESC).', concept='DENSE_RANK')
    t('at17', 2, 'marcos', 'Tamanho das equipes', 'Quantas pessoas respondem diretamente a cada chefe? "Chefe" é qualquer pessoa que tem alguém com gerente_id apontando pra ela (diretores, gerentes, supervisores, analistas sêniores). Nome do chefe e tamanho da equipe, da maior pra menor e, no empate, por nome.',
      'SELECT g.nome, COUNT(*) AS n FROM funcionarios f JOIN funcionarios g ON g.id = f.gerente_id GROUP BY g.id, g.nome ORDER BY n DESC, g.nome',
      'Self join e GROUP BY no gerente.', concept='self join')
    t('at18', 3, 'helena', 'Peso por status', 'Tabela de peso por continente de destino, com uma coluna de kg entregue e outra de kg em trânsito (2 casas). Continente, entregue, em trânsito, em ordem de continente. Quando não tiver nada, é 0.',
      "SELECT pa.continente, ROUND(SUM(CASE WHEN e.status = 'entregue' THEN e.peso_kg ELSE 0 END), 2), ROUND(SUM(CASE WHEN e.status = 'em trânsito' THEN e.peso_kg ELSE 0 END), 2) FROM envios e JOIN paises pa ON pa.id = e.destino_pais_id GROUP BY pa.continente ORDER BY pa.continente",
      "Pivô com SUM(CASE WHEN status = 'entregue' THEN peso_kg ELSE 0 END).", concept='CASE')
    t('at19', 3, 'priya', 'Global clients', 'Quais clientes mandaram para pelo menos 13 países diferentes? Empresa e número de países, do maior pro menor e, no empate, por empresa.',
      'SELECT c.empresa, COUNT(DISTINCT e.destino_pais_id) AS n FROM envios e JOIN clientes c ON c.id = e.cliente_id GROUP BY c.id, c.empresa HAVING n >= 13 ORDER BY n DESC, c.empresa',
      'COUNT(DISTINCT destino_pais_id) e HAVING.', concept='HAVING')
    t('at20', 4, 'helena', 'Último envio atrasado', 'Quais clientes têm o envio MAIS RECENTE (maior data de despacho) com status atrasado? Empresa e a data desse envio.',
      "WITH u AS (SELECT cliente_id, MAX(despachado_em) AS ult FROM envios GROUP BY cliente_id) SELECT c.empresa, e.despachado_em FROM u JOIN envios e ON e.cliente_id = u.cliente_id AND e.despachado_em = u.ult JOIN clientes c ON c.id = u.cliente_id WHERE e.status = 'atrasado'",
      'Ache a última data por cliente (MAX numa CTE) e junte de volta com envios nessa data.', concept='CTE')
    t('at21', 2, 'julia', 'Ocorrências por tipo', 'Quantas ocorrências de cada tipo tivemos no ano? Tipo e quantidade, do maior pro menor.',
      'SELECT tipo, COUNT(*) AS n FROM ocorrencias GROUP BY tipo ORDER BY n DESC', 'GROUP BY tipo e ORDER BY a contagem.', concept='GROUP BY')
    t('at22', 2, 'marcos', 'Folha por país', 'Folha salarial por país da filial. País e soma dos salários (2 casas), da maior pra menor.',
      'SELECT pa.nome, ROUND(SUM(f.salario), 2) AS folha FROM funcionarios f JOIN filiais fi ON fi.id = f.filial_id JOIN paises pa ON pa.id = fi.pais_id GROUP BY pa.nome ORDER BY folha DESC',
      'funcionarios → filiais → paises, GROUP BY país.', concept='JOIN')
    t('at23', 4, 'kenji', 'Maior envio de cada filial', 'O maior envio (em valor) de cada filial: cidade, id do envio e valor. Em ordem de cidade.',
      'SELECT cidade, id, valor FROM (SELECT fi.cidade, e.id, e.valor, ROW_NUMBER() OVER (PARTITION BY e.filial_id ORDER BY e.valor DESC) AS rn FROM envios e JOIN filiais fi ON fi.id = e.filial_id) WHERE rn = 1 ORDER BY cidade',
      'ROW_NUMBER() OVER (PARTITION BY filial ORDER BY valor DESC) e fique com rn = 1.', concept='ROW_NUMBER')
    t('at29', 4, 'pedro', 'Valor que cresce', 'Somei o valor enviado por filial em dezembro, mas juntei com ocorrencias pra ver os problemas e a soma ficou maior que o faturamento! Cidade e valor total (2 casas). Só o valor, sem ocorrência.',
      "SELECT fi.cidade, ROUND(SUM(e.valor), 2) FROM envios e JOIN filiais fi ON fi.id = e.filial_id WHERE e.despachado_em >= '2026-12-01' GROUP BY fi.cidade",
      'O LEFT JOIN com ocorrencias repete o envio uma vez por ocorrência e o SUM conta o valor de novo. Tire a tabela que não precisa.', concept='JOIN', kind='fix',
      given="SELECT fi.cidade, ROUND(SUM(e.valor), 2) FROM envios e JOIN filiais fi ON fi.id = e.filial_id LEFT JOIN ocorrencias o ON o.envio_id = e.id WHERE e.despachado_em >= '2026-12-01' GROUP BY fi.cidade")
    t('at30', 4, 'priya', 'Next shipment', 'Para o cliente {empresa}: cada envio (id e data de despacho) e quantos dias até o próximo envio dele (vazio no último), em ordem de data.',
      "SELECT e.id, e.despachado_em, julianday(LEAD(e.despachado_em) OVER (ORDER BY e.despachado_em)) - julianday(e.despachado_em) FROM envios e JOIN clientes c ON c.id = e.cliente_id WHERE c.empresa = '{empresa}' ORDER BY e.despachado_em",
      'LEAD(despachado_em) OVER (ORDER BY despachado_em) olha o próximo envio; julianday faz a diferença em dias.', concept='LEAD',
      params={'empresa': [c[1] for c in cli[:4]]})
    # ---- nível 5 (Sênior)
    vp_nomes = [f[1] for f in func if f[2] == 'Diretor regional']
    cargo_de = {f[0]: f[2] for f in func}
    fundo = [f[1] for f in func if f[4] and cargo_de.get(f[4]) == 'Analista sênior'][:5]
    t('at24', 5, 'kenji', 'Tamanho do império', 'Quantas pessoas estão abaixo de {vp} na hierarquia, por nível? Nível 1 = responde direto a ela/ele, 2 = responde a alguém do nível 1, e assim por diante. Nível e quantidade, em ordem de nível.',
      "WITH RECURSIVE t(id, nivel) AS (SELECT id, 0 FROM funcionarios WHERE nome = '{vp}' UNION ALL SELECT f.id, t.nivel + 1 FROM funcionarios f JOIN t ON f.gerente_id = t.id) SELECT nivel, COUNT(*) FROM t WHERE nivel > 0 GROUP BY nivel ORDER BY nivel",
      'CTE recursiva: comece com a pessoa (nível 0) e, no UNION ALL, junte funcionarios f JOIN t ON f.gerente_id = t.id somando 1 no nível.', concept='CTE recursiva',
      params={'vp': vp_nomes})
    t('at25', 5, 'marcos', 'Até o topo', 'Preciso mandar um email com cópia pra toda a cadeia de chefes de {nome}, até o Kenji. Nome e cargo de cada chefe, do mais próximo dela/dele até o topo.',
      "WITH RECURSIVE c(id, gerente_id, passo) AS (SELECT id, gerente_id, 0 FROM funcionarios WHERE nome = '{nome}' UNION ALL SELECT f.id, f.gerente_id, c.passo + 1 FROM funcionarios f JOIN c ON f.id = c.gerente_id) SELECT f.nome, f.cargo FROM c JOIN funcionarios f ON f.id = c.id WHERE c.passo > 0 ORDER BY c.passo",
      'Recursiva subindo: a cada passo, junte funcionarios f ON f.id = c.gerente_id (o chefe do anterior). Guarde o número do passo para ordenar.', concept='CTE recursiva',
      params={'nome': fundo})
    t('at26', 5, 'helena', 'Sequência de despachos', 'A filial de {cidade} diz que trabalha todo dia. Qual foi a maior sequência de dias seguidos com pelo menos um envio despachado por ela? Primeiro dia, último dia e quantos dias.',
      "WITH d AS (SELECT DISTINCT e.despachado_em AS dia FROM envios e JOIN filiais fi ON fi.id = e.filial_id WHERE fi.cidade = '{cidade}'), g AS (SELECT dia, julianday(dia) - ROW_NUMBER() OVER (ORDER BY dia) AS grp FROM d) SELECT MIN(dia), MAX(dia), COUNT(*) AS n FROM g GROUP BY grp ORDER BY n DESC LIMIT 1",
      'Ilhas: em dias seguidos, julianday(dia) - ROW_NUMBER() OVER (ORDER BY dia) dá o mesmo número. Agrupe por essa diferença e pegue o grupo maior.', concept='gaps and islands',
      params={'cidade': ['Sydney', 'Joanesburgo', 'Tóquio', 'Toronto', 'Lisboa', 'Recife']})
    t('at27', 5, 'kenji', 'Média móvel', 'Envios despachados por dia em novembro de 2026 e a média móvel de 7 dias (o dia e os 6 anteriores, 1 casa). Só a partir do 7º dia do mês, quando a janela está cheia. Dia, envios e média, em ordem de dia.',
      "WITH d AS (SELECT despachado_em AS dia, COUNT(*) AS n FROM envios WHERE despachado_em BETWEEN '2026-11-01' AND '2026-11-30' GROUP BY dia), m AS (SELECT dia, n, AVG(n) OVER (ORDER BY dia ROWS BETWEEN 6 PRECEDING AND CURRENT ROW) AS mm, COUNT(*) OVER (ORDER BY dia ROWS BETWEEN 6 PRECEDING AND CURRENT ROW) AS k FROM d) SELECT dia, n, ROUND(mm, 1) FROM m WHERE k = 7 ORDER BY dia",
      'AVG(n) OVER (ORDER BY dia ROWS BETWEEN 6 PRECEDING AND CURRENT ROW) faz a média móvel; um COUNT(*) com a mesma janela diz se ela já tem 7 dias.', concept='média móvel')
    t('at28', 5, 'julia', 'Ocorrências repetidas', 'O sistema registrou ocorrência em dobro: mesmo envio, mesmo tipo e mesma data. Me lista as cópias pra eu apagar (a original é a de menor id e fica): id da cópia, envio e tipo, em ordem de id. Só listar, sem DELETE.',
      "WITH x AS (SELECT id, envio_id, tipo, ROW_NUMBER() OVER (PARTITION BY envio_id, tipo, registrada_em ORDER BY id) AS rn FROM ocorrencias) SELECT id, envio_id, tipo FROM x WHERE rn > 1 ORDER BY id",
      'ROW_NUMBER() OVER (PARTITION BY envio_id, tipo, registrada_em ORDER BY id) numera as iguais; quem tem rn > 1 é cópia.', concept='deduplicação')
    return '\n'.join(sql), T


META = {
    'padaria': dict(per_day=5, base_lvl=1, max_lvl=3),
    'loja': dict(per_day=6, base_lvl=1, max_lvl=3),
    'atlas': dict(per_day=7, base_lvl=2, max_lvl=5),
}


def main():
    total = 0
    for name, fn in (('padaria', padaria), ('loja', loja), ('atlas', atlas)):
        setup, tasks = fn()
        total += validate(name, setup, tasks, META[name])
    return total


if __name__ == '__main__':
    sys.exit(1 if main() else 0)
