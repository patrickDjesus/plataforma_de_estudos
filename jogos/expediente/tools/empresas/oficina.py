"""Oficina Chave de Roda: mecânica de bairro em Contagem-MG (pequena, níveis 1–2)."""
import random, datetime as dt
from valida import inserts, pessoa, Pedidos, NOMES_F, NOMES_M

META = dict(
    id='oficina', name='Oficina Chave de Roda', size='pequena', ramo='Mecânica de bairro',
    pitch='Oficina de bairro em Contagem que ainda anota tudo num caderno sujo de graxa. O Seu Valdir quer saber onde está o dinheiro.',
    learn='SELECT, WHERE, ORDER BY, LIKE, IS NULL, GROUP BY, JOIN, HAVING, datas',
    pay=85, per_day=5, base_lvl=1, max_lvl=2, today='2026-12-30', color='#ef4444', color2='#991b1b',
    boss='valdir', help='',
    people=[
        dict(id='valdir', name='Seu Valdir', role='Dono da oficina', look='x00', trait='perfeccionista', likes='cafe', floor=2),
        dict(id='katia', name='Kátia', role='Recepção', look='x01', trait='fofoqueiro', likes='doce', floor=0),
        dict(id='neide', name='Dona Neide', role='Caixa', look='x03', trait='ansioso', likes='cha', floor=0),
        dict(id='juninho', name='Juninho', role='Mecânico', look='x02', trait='piadista', likes='salgado', floor=1),
        dict(id='gil', name='Gil', role='Eletricista de autos', look='x04', trait='focado', likes='cafe', floor=1),
    ],
    floors=[dict(name='Balcão', kind='frente'), dict(name='Box de serviço', kind='oficina'), dict(name='Escritório', kind='dados')],
    player_floor=2,
)

BAIRROS = ['Eldorado', 'Industrial', 'Riacho', 'Novo Eldorado', 'Água Branca', 'Inconfidentes']
MODELOS = ['VW Gol', 'VW Fox', 'Fiat Uno', 'Fiat Palio', 'Fiat Strada', 'Chevrolet Onix', 'Chevrolet Celta',
           'Ford Ka', 'Ford Fiesta', 'Hyundai HB20', 'Renault Sandero', 'Toyota Corolla', 'Honda Civic', 'Fiat Argo']
SERVICOS = [('Troca de óleo', 120.0, 0.5), ('Alinhamento e balanceamento', 140.0, 1.0), ('Troca de pastilhas de freio', 260.0, 1.5),
            ('Revisão completa', 650.0, 4.0), ('Troca de correia dentada', 480.0, 3.0), ('Troca de embreagem', 1100.0, 6.0),
            ('Troca de bateria', 520.0, 0.5), ('Limpeza de bicos', 210.0, 1.2), ('Diagnóstico elétrico', 150.0, 1.3),
            ('Troca de amortecedores', 890.0, 3.5), ('Higienização do ar', 180.0, 0.8), ('Troca de lâmpadas', 60.0, 0.3),
            ('Retífica de motor', 3900.0, 20.0), ('Troca de velas', 190.0, 0.7)]
MECANICOS = ['Juninho', 'Gil', 'Tião']


def build():
    r = random.Random(4101)
    sql = ['''CREATE TABLE clientes (id INTEGER PRIMARY KEY, nome TEXT, telefone TEXT, bairro TEXT);
CREATE TABLE veiculos (id INTEGER PRIMARY KEY, cliente_id INTEGER, placa TEXT, modelo TEXT, ano INTEGER);
CREATE TABLE servicos (id INTEGER PRIMARY KEY, nome TEXT, preco_base REAL, horas REAL);
CREATE TABLE ordens (id INTEGER PRIMARY KEY, veiculo_id INTEGER, servico_id INTEGER, mecanico TEXT, aberta_em TEXT, fechada_em TEXT, status TEXT, valor REAL);''']
    usados = set()
    cli = []
    for i in range(1, 43):
        tel = None if r.random() < .15 else f'(31) 9{r.randint(1000, 9999)}-{r.randint(1000, 9999)}'
        cli.append((i, pessoa(r, usados), tel, r.choice(BAIRROS)))
    sql.append(inserts('clientes', ['id', 'nome', 'telefone', 'bairro'], cli))
    vei, placas = [], set()
    vid = 1
    for c in cli:
        for _ in range(r.choices([1, 2, 3], weights=[70, 22, 8])[0]):
            while True:
                pl = ''.join(r.choice('ABCDEFGHJKLMNPQRSTUVWXYZ') for _ in range(3)) + str(r.randint(0, 9)) + r.choice('ABCDEFGHIJ') + f'{r.randint(0, 99):02d}'
                if pl not in placas:
                    placas.add(pl); break
            vei.append((vid, c[0], pl, r.choice(MODELOS), r.randint(1998, 2024)))
            vid += 1
    sql.append(inserts('veiculos', ['id', 'cliente_id', 'placa', 'modelo', 'ano'], vei))
    sql.append(inserts('servicos', ['id', 'nome', 'preco_base', 'horas'], [(i + 1, *s) for i, s in enumerate(SERVICOS)]))
    ords = []
    peso = [20, 12, 10, 6, 5, 3, 5, 4, 6, 3, 4, 6, 1, 4]
    hoje = dt.date(2026, 12, 30)
    for i in range(1, 191):
        v = r.choice(vei)
        s = r.choices(range(1, len(SERVICOS) + 1), weights=peso)[0]
        ab = dt.date(2026, 9, 1) + dt.timedelta(days=int(r.triangular(0, 120, 110)))
        dur = max(0, int(SERVICOS[s - 1][2] / 4) + r.randint(0, 3))
        fe = ab + dt.timedelta(days=dur)
        st = 'fechada'
        if fe > hoje or (r.random() < .07 and (hoje - ab).days > 5):
            st, fe = 'aberta', None
        elif r.random() < .05:
            st, fe = 'cancelada', None
        valor = round(SERVICOS[s - 1][1] * r.uniform(.9, 1.25), 2) if st != 'cancelada' else 0.0
        ords.append((i, v[0], s, r.choices(MECANICOS, weights=[5, 3, 3])[0], ab.isoformat(), fe.isoformat() if fe else None, st, valor))
    sql.append(inserts('ordens', ['id', 'veiculo_id', 'servico_id', 'mecanico', 'aberta_em', 'fechada_em', 'status', 'valor'], ords))

    T = Pedidos()
    T.t('of01', 1, 'valdir', 'Carro velho', 'Rapaz, quero fazer uma promoção de revisão pra carro antigo. Me passa placa, modelo e ano dos carros fabricados antes de 2010.',
        'SELECT placa, modelo, ano FROM veiculos WHERE ano < 2010',
        'Filtro com número não leva aspas: WHERE ano < 2010.', concept='WHERE')
    T.t('of02', 1, 'katia', 'Tabela de preços', 'Oi! Vou imprimir a tabela de serviços pra pôr no balcão. Nome e preço base, do mais caro pro mais barato; se der empate no preço, por nome.',
        'SELECT nome, preco_base FROM servicos ORDER BY preco_base DESC, nome',
        'ORDER BY aceita mais de uma coluna: ORDER BY preco_base DESC, nome.', concept='ORDER BY')
    T.t('of03', 1, 'valdir', 'Pátio cheio', 'Quantas ordens de serviço estão com status "aberta" agora? Só o número, que o pátio tá entupido.',
        "SELECT COUNT(*) FROM ordens WHERE status = 'aberta'",
        "COUNT(*) conta as linhas que sobram depois do WHERE status = 'aberta'.", concept='COUNT')
    T.t('of04', 1, 'juninho', 'Que carros a gente vê', 'Fala, chefia! Quais modelos de carro já passaram aqui? Cada modelo uma vez só, que eu quero comprar ferramenta certa.',
        'SELECT DISTINCT modelo FROM veiculos',
        'DISTINCT tira as repetições: SELECT DISTINCT modelo FROM ...', concept='DISTINCT')
    T.t('of05', 1, 'katia', 'Clientes do bairro', 'Vou mandar mensagem pros clientes do bairro {bairro}. Nome e telefone de cada um.',
        "SELECT nome, telefone FROM clientes WHERE bairro = '{bairro}'",
        "Texto vai entre aspas simples, escrito igual ao banco: WHERE bairro = '...'.", concept='WHERE',
        params={'bairro': ['Eldorado', 'Industrial', 'Riacho', 'Água Branca']})
    T.t('of06', 1, 'gil', 'Os que mais demoram', 'Quais são os 3 serviços que mais tomam tempo (coluna horas)? Nome e horas, do mais demorado pro menos.',
        'SELECT nome, horas FROM servicos ORDER BY horas DESC LIMIT 3',
        'ORDER BY horas DESC e corte com LIMIT 3.', concept='LIMIT')
    T.t('of07', 1, 'juninho', 'Família Fiat', 'Chegou um kit de peças da Fiat. Quais carros são Fiat (o modelo começa com "Fiat")? Placa e modelo.',
        "SELECT placa, modelo FROM veiculos WHERE modelo LIKE 'Fiat%'",
        "LIKE 'Fiat%': o % no fim quer dizer \"qualquer coisa depois\".", concept='LIKE')
    T.t('of08', 1, 'neide', 'Não acha ninguém', 'Menino, fiz isso aqui pra achar cliente SEM telefone e veio vazio, mas eu sei que tem! Me passa o nome deles.',
        'SELECT nome FROM clientes WHERE telefone IS NULL',
        'Campo vazio é NULL, e NULL nunca é igual a nada, nem a NULL. Teste com IS NULL.', concept='IS NULL', kind='fix',
        given='SELECT nome FROM clientes WHERE telefone = NULL')
    T.t('of09', 1, 'valdir', 'Serviço do dia a dia', 'Quais serviços custam entre 100 e 300 reais (preço base, contando as pontas)? Nome e preço.',
        'SELECT nome, preco_base FROM servicos WHERE preco_base BETWEEN 100 AND 300',
        'BETWEEN 100 AND 300 já inclui o 100 e o 300.', concept='BETWEEN')
    T.t('of10', 2, 'neide', 'Quanto cada um trouxe', 'Quanto cada mecânico faturou com ordens fechadas? Mecânico e total (2 casas), do que mais trouxe pro que menos.',
        "SELECT mecanico, ROUND(SUM(valor), 2) AS total FROM ordens WHERE status = 'fechada' GROUP BY mecanico ORDER BY total DESC",
        "WHERE status = 'fechada', GROUP BY mecanico e SUM(valor).", concept='GROUP BY')
    T.t('of11', 2, 'katia', 'Quem está no pátio', 'Cliente ligando sem parar! Me passa as ordens abertas com placa e modelo do carro: número da ordem, placa e modelo, pelo número da ordem.',
        "SELECT o.id, v.placa, v.modelo FROM ordens o JOIN veiculos v ON v.id = o.veiculo_id WHERE o.status = 'aberta' ORDER BY o.id",
        'A placa está em veiculos: JOIN veiculos v ON v.id = o.veiculo_id.', concept='JOIN')
    T.t('of12', 2, 'valdir', 'Cliente frotista', 'Quem tem 2 carros ou mais cadastrados aqui? Nome do cliente e quantos carros.',
        'SELECT c.nome, COUNT(*) FROM clientes c JOIN veiculos v ON v.cliente_id = c.id GROUP BY c.id, c.nome HAVING COUNT(*) >= 2',
        'Conte por cliente (GROUP BY) e filtre o grupo com HAVING COUNT(*) >= 2.', concept='HAVING')
    T.t('of13', 2, 'valdir', 'Carro esquecido', 'Tem carro parado aqui há mais de 7 dias com a ordem aberta? Hoje é 2026-12-30. Número da ordem e data de abertura, da mais antiga pra mais nova.',
        "SELECT id, aberta_em FROM ordens WHERE status = 'aberta' AND aberta_em < date('2026-12-30', '-7 days') ORDER BY aberta_em",
        "date('2026-12-30', '-7 days') dá a data de 7 dias atrás.", concept='datas')
    T.t('of14', 2, 'gil', 'Serviço campeão', 'Qual serviço a gente mais fez (contando todas as ordens)? Nome do serviço e quantas vezes, só o primeiro.',
        'SELECT s.nome, COUNT(*) AS n FROM ordens o JOIN servicos s ON s.id = o.servico_id GROUP BY s.id, s.nome ORDER BY n DESC LIMIT 1',
        'JOIN servicos, GROUP BY serviço, ORDER BY a contagem DESC e LIMIT 1.', concept='JOIN')
    T.t('of15', 2, 'juninho', 'Meu JOIN tá doido', 'Tentei listar o nome do dono de cada carro com ordem aberta e veio gente nada a ver. Ordem, nome do cliente e placa. Conserta aí?',
        "SELECT o.id, c.nome, v.placa FROM ordens o JOIN veiculos v ON v.id = o.veiculo_id JOIN clientes c ON c.id = v.cliente_id WHERE o.status = 'aberta'",
        'O carro da ordem é o veiculo_id, e o dono do carro é o cliente_id do veículo. Confira as duas ligações do ON.', concept='JOIN', kind='fix',
        given="SELECT o.id, c.nome, v.placa FROM ordens o JOIN veiculos v ON v.id = o.veiculo_id JOIN clientes c ON c.id = v.id WHERE o.status = 'aberta'")
    T.t('of16', 2, 'neide', 'Fechou quando?', 'Lista das ordens de dezembro de 2026: número e data de fechamento. Quando ainda não fechou, escreve "em aberto".',
        "SELECT id, COALESCE(fechada_em, 'em aberto') FROM ordens WHERE aberta_em BETWEEN '2026-12-01' AND '2026-12-31'",
        "COALESCE(fechada_em, 'em aberto') troca o NULL pelo texto.", concept='COALESCE')
    T.t('of17', 2, 'valdir', 'Valor médio', 'Em média, quanto sai cada serviço de verdade (valor das ordens fechadas)? Nome do serviço e média com 2 casas, da maior pra menor.',
        "SELECT s.nome, ROUND(AVG(o.valor), 2) AS media FROM ordens o JOIN servicos s ON s.id = o.servico_id WHERE o.status = 'fechada' GROUP BY s.id, s.nome ORDER BY media DESC",
        'JOIN servicos, só fechadas, GROUP BY serviço e AVG(o.valor).', concept='AVG')
    T.t('of18', 2, 'katia', 'Ordens por bairro', 'Quantas ordens vieram de cada bairro? Bairro e quantidade, do maior pro menor.',
        'SELECT c.bairro, COUNT(*) AS n FROM ordens o JOIN veiculos v ON v.id = o.veiculo_id JOIN clientes c ON c.id = v.cliente_id GROUP BY c.bairro ORDER BY n DESC',
        'O bairro está no cliente: ordens → veiculos → clientes, depois GROUP BY bairro.', concept='JOIN')
    return '\n'.join(sql), list(T), META
