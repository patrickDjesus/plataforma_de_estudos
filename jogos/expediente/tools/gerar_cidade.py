#!/usr/bin/env python3
"""Gera e confere os bancos pequenos da rua do bairro (vida fora do trabalho).

Saída em data/cidade/:
  cafe.sql + cafe.json         "consulta do dia" do Café da Esquina
  biblioteca.sql + livros.json  livros = trilha curta de um conceito (3 exercícios)
  bar.sql + bar.json            quiz "o que essa consulta retorna?" (resposta certa + 3 trocadas)
  manchetes.json                manchetes da banca calculadas nos bancos das empresas
Rodar: python3 tools/gerar_cidade.py   (sai com erro se alguma consulta falhar ou vier vazia)
"""
import json, os, random, sqlite3, sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
DATA = os.path.join(ROOT, 'data')
OUT = os.path.join(DATA, 'cidade')
os.makedirs(OUT, exist_ok=True)
ERR = []


def q(v):
    if v is None:
        return 'NULL'
    if isinstance(v, (int, float)):
        return repr(v)
    return "'" + str(v).replace("'", "''") + "'"


def inserts(table, cols, rows):
    out = ['INSERT INTO %s (%s) VALUES' % (table, ', '.join(cols))]
    out.append(',\n'.join('(' + ', '.join(q(v) for v in r) + ')' for r in rows) + ';')
    return '\n'.join(out)


def open_db(sql):
    db = sqlite3.connect(':memory:')
    db.executescript(sql)
    return db


def run(db, sql):
    cur = db.execute(sql)
    cols = [d[0] for d in cur.description]
    return cols, [list(r) for r in cur.fetchall()]


def check(db, sql, where, min_rows=1, max_rows=None):
    try:
        cols, rows = run(db, sql)
    except Exception as e:  # noqa: BLE001
        ERR.append('%s: %s  (%s)' % (where, e, sql))
        return [], []
    if len(rows) < min_rows:
        ERR.append('%s: veio vazio  (%s)' % (where, sql))
    if max_rows is not None and len(rows) > max_rows:
        ERR.append('%s: %d linhas (máx %d)  (%s)' % (where, len(rows), max_rows, sql))
    return cols, rows


# --------------------------------------------------------------------------- Café da Esquina
def cafe():
    rnd = random.Random(11)
    menu = [
        (1, 'Café coado', 'Café', 5.0, 1), (2, 'Espresso', 'Café', 6.5, 1), (3, 'Cappuccino', 'Café', 9.0, 1),
        (4, 'Café gelado', 'Café', 11.0, 0), (5, 'Chá de hortelã', 'Chá', 6.0, 1), (6, 'Chá gelado', 'Chá', 7.5, 0),
        (7, 'Pão de queijo', 'Salgado', 5.5, 1), (8, 'Misto quente', 'Salgado', 12.0, 1), (9, 'Coxinha', 'Salgado', 8.0, 1),
        (10, 'Bolo de cenoura', 'Doce', 9.5, 0), (11, 'Brownie', 'Doce', 10.0, 0), (12, 'Cookie', 'Doce', 7.0, 0),
    ]
    nomes = ['Ana', 'Bruno', 'Clara', 'Davi', 'Elisa', 'Fábio', 'Gabi', 'Hugo', 'Iara', 'João', 'Kátia', 'Lucas']
    bairros = ['Vila Nova', 'Centro', 'Vila Nova', 'Jardim', 'Centro', 'Vila Nova']
    clientes = [(i + 1, n, bairros[i % len(bairros)], '2026-%02d-%02d' % (1 + i % 12, 1 + (i * 7) % 27)) for i, n in enumerate(nomes)]
    pedidos = []
    pid = 1
    for dia in range(4, 9):
        for k in range(rnd.randint(14, 19)):
            c = rnd.randint(1, len(clientes))
            item = rnd.choice([1, 1, 1, 2, 3, 3, 4, 5, 6, 7, 7, 8, 9, 10, 11, 12])
            hora = '%02d:%02d' % (rnd.choice([7, 7, 8, 8, 9, 10, 12, 15, 16, 17]), rnd.choice([0, 10, 15, 25, 30, 40, 45, 50]))
            pag = rnd.choice(['pix', 'pix', 'cartão', 'dinheiro'])
            pedidos.append((pid, c, item, rnd.choice([1, 1, 1, 2]), '2027-01-%02d' % dia, hora, pag))
            pid += 1
    sql = '\n'.join([
        'CREATE TABLE cardapio (id INTEGER PRIMARY KEY, nome TEXT, tipo TEXT, preco REAL, quente INTEGER);',
        'CREATE TABLE clientes (id INTEGER PRIMARY KEY, nome TEXT, bairro TEXT, desde TEXT);',
        'CREATE TABLE pedidos (id INTEGER PRIMARY KEY, cliente_id INTEGER, item_id INTEGER, qtd INTEGER, dia TEXT, hora TEXT, pagamento TEXT);',
        inserts('cardapio', ['id', 'nome', 'tipo', 'preco', 'quente'], menu),
        inserts('clientes', ['id', 'nome', 'bairro', 'desde'], clientes),
        inserts('pedidos', ['id', 'cliente_id', 'item_id', 'qtd', 'dia', 'hora', 'pagamento'], pedidos),
    ]) + '\n'
    qs = [
        (1, 'SELECT', 'Me mostra o nome e o preço de tudo do cardápio?', 'SELECT nome, preco FROM cardapio', False),
        (1, 'WHERE', 'Quais itens são do tipo Doce? Só o nome.', "SELECT nome FROM cardapio WHERE tipo = 'Doce'", False),
        (1, 'WHERE', 'O que custa menos de R$ 7? Nome e preço.', 'SELECT nome, preco FROM cardapio WHERE preco < 7', False),
        (1, 'ORDER BY', 'Cardápio do mais caro para o mais barato: nome e preço.', 'SELECT nome, preco FROM cardapio ORDER BY preco DESC', True),
        (1, 'WHERE', 'Quais bebidas e comidas são servidas quentes? Só o nome.', 'SELECT nome FROM cardapio WHERE quente = 1', False),
        (1, 'COUNT', 'Quantos pedidos foram pagos no pix? Um número só.', "SELECT COUNT(*) FROM pedidos WHERE pagamento = 'pix'", False),
        (1, 'COUNT', 'Quantos clientes moram na Vila Nova?', "SELECT COUNT(*) FROM clientes WHERE bairro = 'Vila Nova'", False),
        (1, 'ORDER BY', 'Os 3 itens mais baratos: nome e preço.', 'SELECT nome, preco FROM cardapio ORDER BY preco LIMIT 3', True),
        (2, 'GROUP BY', 'Quantos pedidos por forma de pagamento? Pagamento e quantidade.', 'SELECT pagamento, COUNT(*) FROM pedidos GROUP BY pagamento', False),
        (2, 'GROUP BY', 'Quantos itens tem de cada tipo no cardápio? Tipo e quantidade.', 'SELECT tipo, COUNT(*) FROM cardapio GROUP BY tipo', False),
        (2, 'SUM', 'Quantas unidades saíram no dia 2027-01-05? Some a qtd.', "SELECT SUM(qtd) FROM pedidos WHERE dia = '2027-01-05'", False),
        (2, 'AVG', 'Qual o preço médio dos cafés (tipo Café)?', "SELECT AVG(preco) FROM cardapio WHERE tipo = 'Café'", False),
        (2, 'GROUP BY', 'Quantos pedidos por dia? Dia e quantidade, do primeiro ao último dia.', 'SELECT dia, COUNT(*) FROM pedidos GROUP BY dia ORDER BY dia', True),
        (2, 'WHERE', 'Pedidos antes das 08:00: id e hora.', "SELECT id, hora FROM pedidos WHERE hora < '08:00'", False),
        (2, 'MIN/MAX', 'Qual o item mais caro e o mais barato? Duas colunas: maior e menor preço.', 'SELECT MAX(preco), MIN(preco) FROM cardapio', False),
        (3, 'JOIN', 'Nome do cliente e nome do item de cada pedido do dia 2027-01-04.', "SELECT c.nome, i.nome FROM pedidos p JOIN clientes c ON c.id = p.cliente_id JOIN cardapio i ON i.id = p.item_id WHERE p.dia = '2027-01-04'", False),
        (3, 'JOIN', 'Quantas unidades de cada item saíram? Nome do item e total.', 'SELECT i.nome, SUM(p.qtd) FROM pedidos p JOIN cardapio i ON i.id = p.item_id GROUP BY i.nome', False),
        (3, 'HAVING', 'Clientes com mais de 7 pedidos: nome e quantidade.', 'SELECT c.nome, COUNT(*) FROM pedidos p JOIN clientes c ON c.id = p.cliente_id GROUP BY c.nome HAVING COUNT(*) > 7', False),
        (3, 'JOIN', 'Faturamento por tipo do cardápio (preço vezes qtd). Tipo e total.', 'SELECT i.tipo, SUM(i.preco * p.qtd) FROM pedidos p JOIN cardapio i ON i.id = p.item_id GROUP BY i.tipo', False),
        (3, 'ORDER BY', 'O item que mais vendeu (em unidades): nome e total, só 1 linha.', 'SELECT i.nome, SUM(p.qtd) AS t FROM pedidos p JOIN cardapio i ON i.id = p.item_id GROUP BY i.nome ORDER BY t DESC LIMIT 1', True),
        (4, 'LEFT JOIN', 'Itens que ninguém pediu no dia 2027-01-04: só o nome.', "SELECT i.nome FROM cardapio i LEFT JOIN pedidos p ON p.item_id = i.id AND p.dia = '2027-01-04' WHERE p.id IS NULL", False),
        (4, 'Subconsulta', 'Itens mais caros que a média do cardápio: nome e preço.', 'SELECT nome, preco FROM cardapio WHERE preco > (SELECT AVG(preco) FROM cardapio)', False),
    ]
    db = open_db(sql)
    out = []
    for i, (lvl, concept, msg, sol, ordered) in enumerate(qs):
        cols, rows = check(db, sol, 'cafe %d' % i, 1)
        out.append(dict(id='cf%02d' % (i + 1), lvl=lvl, concept=concept, msg=msg, sol=sol, ordered=ordered, n=len(rows)))
    open(os.path.join(OUT, 'cafe.sql'), 'w', encoding='utf-8').write(sql)
    json.dump(out, open(os.path.join(OUT, 'cafe.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    return len(out)


# --------------------------------------------------------------------------- Biblioteca
def biblioteca():
    rnd = random.Random(23)
    autores = [(1, 'Clarice Lispector', 'Brasil'), (2, 'Machado de Assis', 'Brasil'), (3, 'Agatha Christie', 'Inglaterra'),
               (4, 'Gabriel García Márquez', 'Colômbia'), (5, 'Jane Austen', 'Inglaterra'), (6, 'Conceição Evaristo', 'Brasil'),
               (7, 'Isaac Asimov', 'EUA'), (8, 'Ursula K. Le Guin', 'EUA')]
    livros = [(1, 'A Hora da Estrela', 1, 'Romance', 1977, 88), (2, 'Dom Casmurro', 2, 'Romance', 1899, 256),
              (3, 'Memórias Póstumas', 2, 'Romance', 1881, 208), (4, 'Assassinato no Expresso', 3, 'Mistério', 1934, 256),
              (5, 'E Não Sobrou Nenhum', 3, 'Mistério', 1939, 272), (6, 'Cem Anos de Solidão', 4, 'Romance', 1967, 448),
              (7, 'Orgulho e Preconceito', 5, 'Romance', 1813, 424), (8, 'Becos da Memória', 6, 'Romance', 2006, 200),
              (9, 'Eu, Robô', 7, 'Ficção científica', 1950, 320), (10, 'Fundação', 7, 'Ficção científica', 1951, 296),
              (11, 'A Mão Esquerda da Escuridão', 8, 'Ficção científica', 1969, 304), (12, 'O Alienista', 2, 'Novela', 1882, 96),
              (13, 'Morte no Nilo', 3, 'Mistério', 1937, 336), (14, 'Ponciá Vicêncio', 6, 'Romance', 2003, 128)]
    leitores = [(1, 'Rita', 34, 'Vila Nova'), (2, 'Tomás', 19, 'Centro'), (3, 'Lia', 62, 'Vila Nova'), (4, 'Caíque', 27, 'Jardim'),
                (5, 'Bete', 45, 'Centro'), (6, 'Nico', 15, 'Vila Nova'), (7, 'Olga', 71, 'Jardim'), (8, 'Pablo', 23, 'Centro')]
    emp = []
    for i in range(1, 31):
        liv = rnd.choice([1, 2, 2, 4, 4, 5, 6, 7, 9, 9, 10, 12, 13, 2, 4])
        lei = rnd.randint(1, 8)
        d = rnd.randint(1, 25)
        saida = '2026-12-%02d' % d
        dev = None if rnd.random() < 0.25 else '2027-01-%02d' % rnd.randint(1, 10)
        emp.append((i, liv, lei, saida, dev))
    sql = '\n'.join([
        'CREATE TABLE autores (id INTEGER PRIMARY KEY, nome TEXT, pais TEXT);',
        'CREATE TABLE livros (id INTEGER PRIMARY KEY, titulo TEXT, autor_id INTEGER, genero TEXT, ano INTEGER, paginas INTEGER);',
        'CREATE TABLE leitores (id INTEGER PRIMARY KEY, nome TEXT, idade INTEGER, bairro TEXT);',
        'CREATE TABLE emprestimos (id INTEGER PRIMARY KEY, livro_id INTEGER, leitor_id INTEGER, saida TEXT, devolucao TEXT);',
        inserts('autores', ['id', 'nome', 'pais'], autores),
        inserts('livros', ['id', 'titulo', 'autor_id', 'genero', 'ano', 'paginas'], livros),
        inserts('leitores', ['id', 'nome', 'idade', 'bairro'], leitores),
        inserts('emprestimos', ['id', 'livro_id', 'leitor_id', 'saida', 'devolucao'], emp),
    ]) + '\n'
    books = [
        dict(id='where', title='Filtrar sem medo', concept='WHERE', lvl=1, color='#3b82f6',
             card='WHERE deixa passar só as linhas que cumprem a condição. Texto vai entre aspas simples.',
             example="SELECT titulo FROM livros WHERE genero = 'Mistério'",
             ex=[('Títulos dos livros de Romance.', "SELECT titulo FROM livros WHERE genero = 'Romance'", False),
                 ('Livros com mais de 300 páginas: título e páginas.', 'SELECT titulo, paginas FROM livros WHERE paginas > 300', False),
                 ('Leitores da Vila Nova com menos de 40 anos: só o nome.', "SELECT nome FROM leitores WHERE bairro = 'Vila Nova' AND idade < 40", False)]),
        dict(id='order', title='Pôr em ordem', concept='ORDER BY', lvl=1, color='#8b5cf6',
             card='ORDER BY ordena o resultado. DESC = do maior para o menor. LIMIT corta o topo.',
             example='SELECT titulo, ano FROM livros ORDER BY ano DESC LIMIT 3',
             ex=[('Livros do mais antigo para o mais novo: título e ano.', 'SELECT titulo, ano FROM livros ORDER BY ano', True),
                 ('Os 3 livros mais longos: título e páginas.', 'SELECT titulo, paginas FROM livros ORDER BY paginas DESC LIMIT 3', True),
                 ('Leitores do mais velho para o mais novo: nome e idade.', 'SELECT nome, idade FROM leitores ORDER BY idade DESC', True)]),
        dict(id='group', title='Contar por grupo', concept='GROUP BY', lvl=2, color='#10b981',
             card='GROUP BY junta linhas iguais numa só. COUNT(*) conta quantas caíram em cada grupo.',
             example='SELECT genero, COUNT(*) FROM livros GROUP BY genero',
             ex=[('Quantos livros de cada gênero? Gênero e quantidade.', 'SELECT genero, COUNT(*) FROM livros GROUP BY genero', False),
                 ('Quantos leitores por bairro? Bairro e quantidade.', 'SELECT bairro, COUNT(*) FROM leitores GROUP BY bairro', False),
                 ('Total de páginas por gênero: gênero e soma.', 'SELECT genero, SUM(paginas) FROM livros GROUP BY genero', False)]),
        dict(id='join', title='Juntar duas tabelas', concept='JOIN', lvl=2, color='#f59e0b',
             card='JOIN liga tabelas pela coluna em comum. livros.autor_id aponta para autores.id.',
             example='SELECT l.titulo, a.nome FROM livros l JOIN autores a ON a.id = l.autor_id',
             ex=[('Título de cada livro e o nome do autor.', 'SELECT l.titulo, a.nome FROM livros l JOIN autores a ON a.id = l.autor_id', False),
                 ('Livros de autores do Brasil: só o título.', "SELECT l.titulo FROM livros l JOIN autores a ON a.id = l.autor_id WHERE a.pais = 'Brasil'", False),
                 ('Quantos livros cada autor tem aqui? Nome do autor e quantidade.', 'SELECT a.nome, COUNT(*) FROM livros l JOIN autores a ON a.id = l.autor_id GROUP BY a.nome', False)]),
        dict(id='null', title='O que falta: NULL', concept='LEFT JOIN', lvl=3, color='#ef4444',
             card='NULL é "sem valor". Compare com IS NULL, nunca com = NULL. LEFT JOIN mantém quem não tem par.',
             example='SELECT id FROM emprestimos WHERE devolucao IS NULL',
             ex=[('Empréstimos ainda não devolvidos: id e saída.', 'SELECT id, saida FROM emprestimos WHERE devolucao IS NULL', False),
                 ('Livros que nunca foram emprestados: só o título.', 'SELECT l.titulo FROM livros l LEFT JOIN emprestimos e ON e.livro_id = l.id WHERE e.id IS NULL', False),
                 ('Quantos empréstimos cada leitor fez (inclusive zero)? Nome e quantidade.', 'SELECT r.nome, COUNT(e.id) FROM leitores r LEFT JOIN emprestimos e ON e.leitor_id = r.id GROUP BY r.nome', False)]),
        dict(id='having', title='Filtrar grupos', concept='HAVING', lvl=3, color='#ec4899',
             card='WHERE filtra linhas antes do grupo. HAVING filtra o grupo depois da conta.',
             example='SELECT genero, COUNT(*) FROM livros GROUP BY genero HAVING COUNT(*) >= 3',
             ex=[('Gêneros com 3 livros ou mais: gênero e quantidade.', 'SELECT genero, COUNT(*) FROM livros GROUP BY genero HAVING COUNT(*) >= 3', False),
                 ('Leitores com mais de 4 empréstimos: id do leitor e quantidade.', 'SELECT leitor_id, COUNT(*) FROM emprestimos GROUP BY leitor_id HAVING COUNT(*) > 4', False),
                 ('Autores com mais de 600 páginas somadas: id do autor e soma.', 'SELECT autor_id, SUM(paginas) FROM livros GROUP BY autor_id HAVING SUM(paginas) > 600', False)]),
        dict(id='sub', title='Consulta dentro de consulta', concept='Subconsulta', lvl=4, color='#0ea5e9',
             card='Uma consulta entre parênteses vira um valor ou uma lista para a de fora usar.',
             example='SELECT titulo FROM livros WHERE paginas > (SELECT AVG(paginas) FROM livros)',
             ex=[('Livros com mais páginas que a média: título.', 'SELECT titulo FROM livros WHERE paginas > (SELECT AVG(paginas) FROM livros)', False),
                 ('Leitores que já pegaram algum livro: só o nome.', 'SELECT nome FROM leitores WHERE id IN (SELECT leitor_id FROM emprestimos)', False),
                 ('O livro mais antigo: título e ano (use MIN numa subconsulta).', 'SELECT titulo, ano FROM livros WHERE ano = (SELECT MIN(ano) FROM livros)', False)]),
        dict(id='case', title='Se isso, então aquilo', concept='CASE', lvl=4, color='#14b8a6',
             card='CASE WHEN cria uma coluna nova com regra: cada linha cai no primeiro WHEN que bater.',
             example="SELECT titulo, CASE WHEN paginas > 300 THEN 'longo' ELSE 'curto' END FROM livros",
             ex=[("Título e 'longo' (mais de 300 páginas) ou 'curto'.", "SELECT titulo, CASE WHEN paginas > 300 THEN 'longo' ELSE 'curto' END FROM livros", False),
                 ("Nome e 'jovem' (menos de 30), senão 'adulto'.", "SELECT nome, CASE WHEN idade < 30 THEN 'jovem' ELSE 'adulto' END FROM leitores", False),
                 ("Quantos livros antes de 1950 e quantos depois? Coluna 'epoca' (antigo/novo) e quantidade.", "SELECT CASE WHEN ano < 1950 THEN 'antigo' ELSE 'novo' END AS epoca, COUNT(*) FROM livros GROUP BY epoca", False)]),
    ]
    db = open_db(sql)
    out = []
    for b in books:
        check(db, b['example'], 'livro %s exemplo' % b['id'])
        exs = []
        for k, (msg, sol, ordered) in enumerate(b['ex']):
            check(db, sol, 'livro %s ex %d' % (b['id'], k))
            exs.append(dict(msg=msg, sol=sol, ordered=ordered))
        bb = dict(b)
        bb['ex'] = exs
        out.append(bb)
    open(os.path.join(OUT, 'biblioteca.sql'), 'w', encoding='utf-8').write(sql)
    json.dump(out, open(os.path.join(OUT, 'livros.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    return len(out)


# --------------------------------------------------------------------------- Bar do Zé (quiz)
def bar():
    petiscos = [(1, 'Batata frita', 'Frito', 28.0), (2, 'Pastel', 'Frito', 22.0), (3, 'Frango a passarinho', 'Frito', 36.0),
                (4, 'Bolinho de mandioca', 'Frito', 30.0), (5, 'Tábua de frios', 'Frio', 48.0), (6, 'Azeitonas', 'Frio', 15.0),
                (7, 'Caldinho de feijão', 'Quente', 14.0)]
    mesas = [(1, 2, 'dentro'), (2, 4, 'dentro'), (3, 4, 'calçada'), (4, 6, 'calçada'), (5, 2, 'calçada')]
    comandas = [(1, 1, 1, 2, 'quinta'), (2, 1, 6, 1, 'quinta'), (3, 2, 2, 3, 'quinta'), (4, 3, 1, 1, 'sexta'),
                (5, 3, 5, 1, 'sexta'), (6, 4, 3, 2, 'sexta'), (7, 4, 1, 2, 'sexta'), (8, 5, 7, 2, 'sexta'),
                (9, 2, 3, 1, 'sábado'), (10, 4, 5, 2, 'sábado'), (11, 3, 2, 4, 'sábado'), (12, 1, 1, 1, 'sábado')]
    sql = '\n'.join([
        'CREATE TABLE petiscos (id INTEGER PRIMARY KEY, nome TEXT, tipo TEXT, preco REAL);',
        'CREATE TABLE mesas (id INTEGER PRIMARY KEY, lugares INTEGER, area TEXT);',
        'CREATE TABLE comandas (id INTEGER PRIMARY KEY, mesa_id INTEGER, petisco_id INTEGER, qtd INTEGER, dia TEXT);',
        inserts('petiscos', ['id', 'nome', 'tipo', 'preco'], petiscos),
        inserts('mesas', ['id', 'lugares', 'area'], mesas),
        inserts('comandas', ['id', 'mesa_id', 'petisco_id', 'qtd', 'dia'], comandas),
    ]) + '\n'
    # (consulta certa, [3 consultas parecidas com resultado diferente])
    qz = [
        ('SELECT nome FROM petiscos WHERE preco < 20',
         ['SELECT nome FROM petiscos WHERE preco > 20', 'SELECT nome FROM petiscos WHERE preco < 15', "SELECT nome FROM petiscos WHERE tipo = 'Frito'"]),
        ('SELECT COUNT(*) FROM mesas WHERE area = \'calçada\'',
         ['SELECT COUNT(*) FROM mesas', "SELECT COUNT(*) FROM mesas WHERE area = 'dentro'", "SELECT SUM(lugares) FROM mesas WHERE area = 'calçada'"]),
        ('SELECT tipo, COUNT(*) FROM petiscos GROUP BY tipo',
         ['SELECT tipo, SUM(preco) FROM petiscos GROUP BY tipo', "SELECT tipo, COUNT(*) FROM petiscos WHERE preco > 20 GROUP BY tipo", 'SELECT tipo, MAX(preco) FROM petiscos GROUP BY tipo']),
        ('SELECT nome FROM petiscos ORDER BY preco DESC LIMIT 2',
         ['SELECT nome FROM petiscos ORDER BY preco LIMIT 2', 'SELECT nome FROM petiscos ORDER BY nome LIMIT 2', 'SELECT nome FROM petiscos ORDER BY preco DESC LIMIT 3']),
        ('SELECT SUM(qtd) FROM comandas WHERE dia = \'sexta\'',
         ["SELECT COUNT(*) FROM comandas WHERE dia = 'sexta'", 'SELECT SUM(qtd) FROM comandas', "SELECT SUM(qtd) FROM comandas WHERE dia = 'quinta'"]),
        ('SELECT dia, COUNT(*) FROM comandas GROUP BY dia HAVING COUNT(*) > 3',
         ['SELECT dia, COUNT(*) FROM comandas GROUP BY dia', 'SELECT dia, COUNT(*) FROM comandas GROUP BY dia HAVING COUNT(*) > 4', 'SELECT dia, SUM(qtd) FROM comandas GROUP BY dia HAVING SUM(qtd) > 6']),
        ('SELECT p.nome FROM comandas c JOIN petiscos p ON p.id = c.petisco_id WHERE c.mesa_id = 4',
         ['SELECT p.nome FROM comandas c JOIN petiscos p ON p.id = c.petisco_id WHERE c.mesa_id = 3', 'SELECT p.nome FROM comandas c JOIN petiscos p ON p.id = c.mesa_id WHERE c.mesa_id = 4', "SELECT p.nome FROM comandas c JOIN petiscos p ON p.id = c.petisco_id WHERE c.dia = 'sexta' AND c.mesa_id = 4 AND c.qtd > 1"]),
        ('SELECT MAX(preco) - MIN(preco) FROM petiscos',
         ['SELECT MAX(preco) FROM petiscos', 'SELECT AVG(preco) FROM petiscos', "SELECT MAX(preco) - MIN(preco) FROM petiscos WHERE tipo = 'Frito'"]),
        ('SELECT area, SUM(lugares) FROM mesas GROUP BY area',
         ['SELECT area, COUNT(*) FROM mesas GROUP BY area', 'SELECT area, MAX(lugares) FROM mesas GROUP BY area', 'SELECT area, SUM(lugares) FROM mesas WHERE lugares > 2 GROUP BY area']),
        ('SELECT nome FROM petiscos WHERE id NOT IN (SELECT petisco_id FROM comandas)',
         ['SELECT nome FROM petiscos WHERE id IN (SELECT petisco_id FROM comandas WHERE dia = \'quinta\')', "SELECT nome FROM petiscos WHERE tipo = 'Frio'", 'SELECT nome FROM petiscos WHERE id IN (SELECT petisco_id FROM comandas WHERE qtd > 2)']),
        ('SELECT COUNT(DISTINCT petisco_id) FROM comandas',
         ['SELECT COUNT(petisco_id) FROM comandas', 'SELECT COUNT(DISTINCT mesa_id) FROM comandas', 'SELECT COUNT(*) FROM petiscos']),
        ("SELECT nome, CASE WHEN preco >= 30 THEN 'caro' ELSE 'ok' END FROM petiscos WHERE tipo = 'Frito'",
         ["SELECT nome, CASE WHEN preco > 30 THEN 'caro' ELSE 'ok' END FROM petiscos WHERE tipo = 'Frito'", "SELECT nome, CASE WHEN preco >= 30 THEN 'ok' ELSE 'caro' END FROM petiscos WHERE tipo = 'Frito'", "SELECT nome, CASE WHEN preco >= 25 THEN 'caro' ELSE 'ok' END FROM petiscos WHERE tipo = 'Frito'"]),
    ]
    db = open_db(sql)
    out = []
    for i, (good, bad) in enumerate(qz):
        cols, rows = check(db, good, 'bar %d' % i, 1, 5)
        opts = [dict(cols=cols, rows=rows)]
        seen = {json.dumps(rows, sort_keys=True)}
        for k, b in enumerate(bad):
            c2, r2 = check(db, b, 'bar %d.%d' % (i, k), 0, 6)
            key = json.dumps(r2, sort_keys=True)
            if key in seen:
                ERR.append('bar %d.%d: resultado igual a outra opção (%s)' % (i, k, b))
            seen.add(key)
            opts.append(dict(cols=c2, rows=r2))
        out.append(dict(id='bq%02d' % (i + 1), sql=good, opts=opts))
    open(os.path.join(OUT, 'bar.sql'), 'w', encoding='utf-8').write(sql)
    json.dump(out, open(os.path.join(OUT, 'bar.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    return len(out)


# --------------------------------------------------------------------------- Banca: manchetes
MANCHETES = [
    ('padaria', "SELECT p.nome AS a, SUM(v.qtd) AS n FROM vendas v JOIN produtos p ON p.id = v.produto_id GROUP BY p.nome ORDER BY n DESC LIMIT 1",
     '{a} é o campeão da Pão de Ouro: {n} vendidos'),
    ('padaria', "SELECT COUNT(*) AS n FROM encomendas WHERE pago = 0", 'Pão de Ouro tem {n} encomendas esperando pagamento'),
    ('loja', "SELECT uf AS a, COUNT(*) AS n FROM clientes GROUP BY uf ORDER BY n DESC LIMIT 1", 'Ponto Azul: {a} lidera em clientes, com {n}'),
    ('loja', "SELECT COUNT(*) AS n FROM chamados WHERE resolvido = 0", 'Suporte da Ponto Azul tem {n} chamados abertos'),
    ('atlas', "SELECT p.nome AS a, COUNT(*) AS n FROM envios e JOIN paises p ON p.id = e.destino_pais_id GROUP BY p.nome ORDER BY n DESC LIMIT 1",
     'Grupo Atlas: {a} recebe mais cargas, {n} envios'),
    ('atlas', "SELECT COUNT(*) AS n FROM ocorrencias", 'Atlas registra {n} ocorrências na rota'),
    ('oficina', "SELECT s.nome AS a, COUNT(*) AS n FROM ordens o JOIN servicos s ON s.id = o.servico_id GROUP BY s.nome ORDER BY n DESC LIMIT 1",
     'Oficina do bairro: {a} é o serviço mais pedido ({n})'),
    ('petshop', "SELECT especie AS a, COUNT(*) AS n FROM pets GROUP BY especie ORDER BY n DESC LIMIT 1", 'Pet shop: {a} domina a clientela, {n} bichos'),
    ('burger', "SELECT c.nome AS a, SUM(i.qtd) AS n FROM itens i JOIN cardapio c ON c.id = i.item_id GROUP BY c.nome ORDER BY n DESC LIMIT 1",
     'Hamburgueria: {a} sai {n} vezes e vira febre'),
    ('academia', "SELECT u.nome AS a, COUNT(*) AS n FROM checkins k JOIN unidades u ON u.id = k.unidade_id GROUP BY u.nome ORDER BY n DESC LIMIT 1",
     'Academia: unidade {a} lota com {n} check-ins'),
    ('idiomas', "SELECT idioma AS a, COUNT(*) AS n FROM turmas GROUP BY idioma ORDER BY n DESC LIMIT 1", 'Escola de idiomas: {a} tem {n} turmas'),
    ('moda', "SELECT motivo AS a, COUNT(*) AS n FROM devolucoes GROUP BY motivo ORDER BY n DESC LIMIT 1", 'Moda online: "{a}" lidera as devoluções ({n})'),
    ('banco', "SELECT COUNT(*) AS n FROM alertas", 'Banco digital barra {n} transações suspeitas'),
    ('hotel', "SELECT h.cidade AS a, ROUND(AVG(v.nota), 1) AS n FROM avaliacoes v JOIN reservas r ON r.id = v.reserva_id JOIN quartos q ON q.id = r.quarto_id JOIN hoteis h ON h.id = q.hotel_id GROUP BY h.cidade ORDER BY n DESC LIMIT 1",
     'Hotéis: {a} tem a melhor nota dos hóspedes, {n}'),
    ('stream', "SELECT t.nome AS a, COUNT(*) AS n FROM sessoes s JOIN episodios e ON e.id = s.episodio_id JOIN titulos t ON t.id = e.titulo_id GROUP BY t.nome ORDER BY n DESC LIMIT 1",
     'Streaming: {a} é a série mais vista ({n} sessões)'),
]


def manchetes():
    out = []
    for i, (emp, sql, fmt) in enumerate(MANCHETES):
        path = os.path.join(DATA, emp + '.sql')
        if not os.path.exists(path):
            ERR.append('manchete %d: sem banco %s' % (i, emp))
            continue
        db = open_db(open(path, encoding='utf-8').read())
        cols, rows = check(db, sql, 'manchete %d (%s)' % (i, emp), 1, 1)
        if rows:
            vals = dict(zip(cols, rows[0]))
            try:
                fmt.format(**vals)
            except KeyError as e:
                ERR.append('manchete %d: falta %s' % (i, e))
        out.append(dict(company=emp, sql=sql, fmt=fmt))
    json.dump(out, open(os.path.join(OUT, 'manchetes.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    return len(out)


if __name__ == '__main__':
    n = (cafe(), biblioteca(), bar(), manchetes())
    if ERR:
        print('\n'.join(ERR))
        sys.exit(1)
    print('ok: %d consultas do café, %d livros, %d perguntas do bar, %d manchetes' % n)
