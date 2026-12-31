"""Conteúdo das histórias (leva G). Uma função por empresa devolve a temporada.
Validado e gravado em data/historia/<empresa>.json por tools/historia.py.

Pedido:   T(id, kind, quem, nível, minuto, título, msg, sol, dica, conceito, pegadinha, find=, max_rows=, need=, ok=)
Capítulo: C(id, título, abre, recap, gancho, pedidos, escolha=, patch=, min_days=, min_rep=, min_cargo=, ambient=)
Escolha:  Q(quem, pergunta, [O(id, texto, resposta, set={}, aff={}, need={}, need_aff={}, recap=)])
"""
import datetime as dt
import os
import random
import sqlite3

DATA = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data')


def calc(cid, patches, sql):
    """Roda uma consulta no banco da empresa com os patches (para tirar o valor-chave da própria base)."""
    db = sqlite3.connect(':memory:')
    db.executescript(open(os.path.join(DATA, cid + '.sql')).read())
    for p in patches:
        db.executescript(p)
    return db.execute(sql).fetchall()


def T(id, kind, frm, lvl, at, title, msg, sol, hint, concept, trap, find=None, max_rows=None, need=None, ok=''):
    t = dict(id=id, kind=kind, **{'from': frm}, lvl=lvl, at=at, title=title, msg=msg, sol=sol, hint=hint,
             concept=concept, trap=trap)
    if kind == 'clue':
        t['find'] = find
        t['max_rows'] = max_rows
        if need is not None:
            t['need'] = need
    if ok:
        t['ok_say'] = ok
    return t


def C(id, title, opener, recap, teaser, tasks, choice=None, patch='', min_days=0, min_rep=0, min_cargo=0,
      ambient='', need=None):
    c = dict(id=id, title=title, open=dict(zip(('from', 'subj', 'text'), opener)), recap=recap,
             teaser=dict(zip(('from', 'text'), teaser)), tasks=tasks, patch=patch.strip(),
             min_days=min_days, min_rep=min_rep, min_cargo=min_cargo, ambient=ambient)
    if choice:
        c['choice'] = choice
    if need:
        c['need'] = need
    return c


def Q(who, ask, opts):
    return dict(who=who, ask=ask, opts=opts)


def O(id, t, reply, set=None, aff=None, need=None, need_aff=None, recap=''):
    o = dict(id=id, t=t, reply=reply, set=set or {}, aff=aff or {})
    if need:
        o['need'] = need
    if need_aff:
        o['need_aff'] = need_aff
    if recap:
        o['recap'] = recap
    return o


def F(id, cond, title, text, frm):
    return {'id': id, 'if': cond, 'title': title, 'text': text, 'from': frm}


def q(v):
    if v is None:
        return 'NULL'
    if isinstance(v, (int, float)):
        return str(v)
    return "'" + str(v).replace("'", "''") + "'"


def ins(table, cols, rows):
    return f"INSERT INTO {table} ({', '.join(cols)}) VALUES " + ', '.join(
        '(' + ', '.join(q(v) for v in r) + ')' for r in rows) + ';'


def dias(a, b):
    d = dt.date.fromisoformat(a)
    e = dt.date.fromisoformat(b)
    while d <= e:
        yield d.isoformat()
        d += dt.timedelta(days=1)


# ================================================================ PADARIA: O caderninho sumido (SQL básico)

def padaria():
    fiado = [  # id, data, hora, produto, qtd
        (901, '2026-12-14', '20:25', 16, 6), (902, '2026-12-15', '20:40', 14, 1), (903, '2026-12-16', '10:12', 1, 20),
        (904, '2026-12-17', '21:05', 12, 1), (905, '2026-12-18', '20:30', 16, 8), (906, '2026-12-20', '21:15', 14, 1),
        (907, '2026-12-21', '20:50', 23, 3), (908, '2026-12-22', '15:30', 9, 4), (909, '2026-12-23', '21:20', 16, 10),
        (910, '2026-12-24', '21:10', 23, 4), (911, '2026-12-26', '20:35', 23, 2), (912, '2026-12-28', '21:40', 23, 3),
    ]
    p1 = ins('vendas', ['id', 'data', 'hora', 'produto_id', 'qtd', 'pagamento'],
             [(i, d, h, p, n, 'fiado') for i, d, h, p, n in fiado])
    noites = {d for _, d, h, _, _ in fiado if h >= '20:00'}
    turno = {1: ('06:00', '15:00'), 2: ('04:30', '13:00'), 3: ('05:30', '14:00'), 4: ('13:00', '20:05'),
             5: ('05:30', '14:00'), 6: ('13:00', '20:05'), 7: ('13:00', '20:10'), 8: ('13:00', '19:30')}
    ponto = []
    for d in dias('2026-12-14', '2026-12-28'):
        for f, (e, s) in turno.items():
            if f == 6 and d in noites:
                s = '21:55'
            if f == 3 and d in ('2026-12-22', '2026-12-28'):
                s = '20:45'  # a Carla ficou para o inventário: pista falsa
            ponto.append((f, d, e, s))
    p3 = 'CREATE TABLE ponto (funcionario_id INTEGER, data TEXT, entrada TEXT, saida TEXT);\n' + \
        ins('ponto', ['funcionario_id', 'data', 'entrada', 'saida'], ponto)
    tel = '(31) 98877-1406'
    enc = [(101, 'Turma do futebol', 23, 6, '2026-12-21'), (102, 'Léo da rua de cima', 14, 2, '2026-12-23'),
           (103, 'Turma do futebol', 16, 40, '2026-12-24'), (104, 'Vizinha do 12', 12, 1, '2026-12-24'),
           (105, 'Turma do futebol', 23, 5, '2026-12-26'), (106, 'Léo da rua de cima', 23, 4, '2026-12-28'),
           (107, 'Primo Juca', 14, 1, '2026-12-28')]
    p4 = ins('encomendas', ['id', 'cliente', 'telefone', 'produto_id', 'qtd', 'data_entrega', 'pago'],
             [(i, c, tel, p, n, d, 0) for i, c, p, n, d in enc]) + '\n' + \
        'CREATE TABLE telefones (funcionario_id INTEGER, telefone TEXT);\n' + \
        ins('telefones', ['funcionario_id', 'telefone'], [(1, '(31) 99120-4471'), (2, '(31) 98410-2290'),
            (3, '(31) 99731-5502'), (4, '(31) 97215-0083'), (5, '(31) 99018-6634'), (6, tel), (7, '(31) 98222-1190'),
            (8, '(31) 97650-3318')])
    chapters = [
        C('pd1', 'O caixa não fecha',
          ('lucia', 'O caixa não fecha', 'Meu bem, faz duas semanas que o caixa não bate. Achei a palavra "fiado" no sistema e o meu caderninho de fiado sumiu.'),
          'Você achou vendas no fiado. Dez delas com a padaria fechada.',
          ('lucia', 'Venda com a padaria fechada... Quem tem a chave à noite? Amanhã a gente vê.'),
          [T('pd_h01', 'write', 'lucia', 1, 570, 'O tal do fiado',
             "Me mostra data, hora e quantidade das vendas pagas no 'fiado'. Quero ver isso com meus olhos.",
             "SELECT data, hora, qtd FROM vendas WHERE pagamento = 'fiado'",
             "Filtre a coluna pagamento: WHERE pagamento = 'fiado' (texto entre aspas simples).", 'WHERE',
             "SELECT data, hora, qtd FROM vendas WHERE pagamento = 'dinheiro'",
             ok='Fiado no sistema e nada no caderno. Tem coisa aí.'),
           T('pd_h02', 'clue', 'lucia', 1, 680, 'Depois de fechar',
             'A padaria fecha às 20h. Quantas vendas no fiado foram depois das 20:00?',
             "SELECT COUNT(*) FROM vendas WHERE pagamento = 'fiado' AND hora >= '20:00'",
             "COUNT(*) com duas condições: pagamento = 'fiado' AND hora >= '20:00'. Hora é texto: use aspas.", 'COUNT',
             "SELECT COUNT(*) FROM vendas WHERE pagamento = 'fiado'",
             find=[10], max_rows=1, ok='Dez! Com a porta fechada. Alguém tem a chave.')],
          Q('lucia', 'Venda com a padaria fechada. Por onde a gente começa?', [
              O('jorge', 'Perguntar ao Seu Jorge, ele abre cedo', 'Boa. O Jorge sabe tudo que entra e sai do forno.',
                set={'pergunta_jorge': True}, aff={'jorge': 3}, recap='Você pediu ajuda ao Seu Jorge.'),
              O('numeros', 'Olhar o que foi vendido no fiado', 'Isso, vai nos números. Eu confio neles mais que em gente.',
                aff={'lucia': 3}, recap='Você decidiu seguir os números do fiado.')]),
          patch=p1, min_days=1, ambient='A Dona Lúcia revirou a gaveta do caixa atrás do caderninho.'),
        C('pd2', 'Roscas que somem',
          ('jorge', 'Minhas roscas', 'Faço rosca de coco todo dia e de manhã a bandeja está quase vazia. Não fecha com o que vendemos.'),
          'O Seu Jorge contou roscas vendidas no fiado de madrugada. A última foi dia 28, às 21h40.',
          ('carla', 'Fiquei sabendo que vocês estão investigando. Amanhã eu te conto uma coisa.'),
          [T('pd_h03', 'clue', 'jorge', 1, 590, 'A última rosca',
             'Quando foi a última rosca de coco (produto 23) vendida no fiado? Me mostra data e hora, no máximo 3 linhas, da mais nova pra mais velha.',
             "SELECT data, hora, qtd FROM vendas WHERE produto_id = 23 AND pagamento = 'fiado' ORDER BY data DESC, hora DESC LIMIT 3",
             'Filtre produto_id = 23 e o fiado, depois ORDER BY data DESC, hora DESC e LIMIT 3.', 'ORDER BY',
             "SELECT data, hora, qtd FROM vendas WHERE produto_id = 23 AND pagamento = 'fiado' ORDER BY data LIMIT 3",
             find=['2026-12-28', '21:40'], max_rows=3, ok='Dia 28, quase dez da noite. Eu tava dormindo!'),
           T('pd_h04', 'write', 'jorge', 1, 720, 'Quantas roscas',
             'Somando tudo, quantas roscas de coco saíram no fiado? Quero o número de roscas, não de vendas.',
             "SELECT SUM(qtd) AS roscas FROM vendas WHERE produto_id = 23 AND pagamento = 'fiado'",
             'Cada venda tem qtd. SUM(qtd) soma as roscas; COUNT(*) contaria só as vendas.', 'SUM',
             "SELECT COUNT(*) AS roscas FROM vendas WHERE produto_id = 23 AND pagamento = 'fiado'",
             ok='Doze roscas no fiado. Doze! Isso é uma fornada.')],
          Q('jorge', 'Conto pra Dona Lúcia agora ou espera?', [
              O('conta', 'Conta já, Seu Jorge', 'Contei. Ela ficou pálida. Agora é achar quem.',
                set={'contou_cedo': True}, aff={'jorge': 2, 'lucia': 2}),
              O('espera', 'Espera, ainda não sabemos quem', 'Tá certo. Sem nome, vira fofoca. E fofoca aqui voa.',
                aff={'jorge': 4})]),
          min_days=1, ambient='O Seu Jorge agora conta as roscas duas vezes antes de ir embora.'),
        C('pd3', 'Quem fica até tarde',
          ('carla', 'Ponto eletrônico', 'Instalaram o ponto eletrônico há duas semanas. Tá tudo lá, quem entra e quem sai.'),
          'O ponto mostrou o Diego, da tarde, saindo às 21h55 nas noites do fiado.',
          ('lucia', 'O Diego é meu sobrinho. Amanhã eu preciso que você me mostre tudo.'),
          [T('pd_h05', 'write', 'jorge', 1, 580, 'Quem sai tarde',
             "Do ponto, me mostra id do funcionário, data e saída de quem saiu depois das 20:30.",
             "SELECT funcionario_id, data, saida FROM ponto WHERE saida > '20:30'",
             "A tabela é ponto. WHERE saida > '20:30' (hora é texto, com aspas).", 'WHERE',
             "SELECT funcionario_id, data, saida FROM ponto WHERE saida > '20:00'",
             ok='Dois ids aparecem: o 3 e o 6. A Carla é a 3...'),
           T('pd_h06', 'clue', 'lucia', 1, 700, 'Dia 28, 21h40',
             'A última venda no fiado foi dia 28 às 21h40. Quem ainda estava aqui depois das 21:00 nesse dia, pelo nome (uma linha)?',
             'SELECT nome FROM funcionarios WHERE id = 6',
             "Dois passos: no ponto, filtre data = '2026-12-28' AND saida > '21:00' para achar o id; depois SELECT nome FROM funcionarios WHERE id = esse id.",
             'WHERE',
             "SELECT nome FROM funcionarios WHERE id IN (SELECT funcionario_id FROM ponto WHERE data = '2026-12-28' AND saida > '20:30')",
             find=['Diego Alves'], max_rows=1, ok='O Diego... meu sobrinho.')],
          Q('lucia', 'A Carla também ficou até tarde. Foi ela ou o Diego?', [
              O('carla', 'Foi a Carla, ela também ficou', 'Vou falar com ela. Que tristeza.',
                set={'acusou_carla': True}, aff={'carla': -25, 'lucia': -3},
                recap='Você apontou a Carla, mesmo com os números indicando o Diego.'),
              O('diego', 'Os números apontam o Diego', 'Eu sei. Só não queria que fosse ele.',
                set={'suspeita_diego': True}, aff={'lucia': 5},
                recap='Os números apontaram o Diego, sobrinho da Dona Lúcia.'),
              O('ouvir', 'Ouvir a Carla antes', 'A Carla diz que ficou fazendo inventário a pedido do Jorge. Confere.',
                set={'ouviu_carla': True}, aff={'carla': 8}, need_aff={'carla': 40},
                recap='A Carla explicou: ficou até tarde no inventário. O ponto aponta o Diego.')]),
          patch=p3, min_days=2, ambient='A Carla está mais quieta que o normal no caixa.'),
        C('pd4', 'O telefone repetido',
          ('lucia', 'Encomendas sem pagar', 'Tem encomenda que ninguém pagou e o caderninho sumiu justo agora. Olha as encomendas pra mim.'),
          'Um telefone com 7 encomendas sem pagar: o celular do Diego.',
          ('lucia', 'Amanhã o contador vem. Preciso de tudo em números, bem certinho.'),
          [T('pd_h07', 'clue', 'lucia', 2, 590, 'Telefone repetido',
             'Tem algum telefone com mais de 5 encomendas sem pagar (pago = 0)? Me mostra o telefone e quantas.',
             'SELECT telefone, COUNT(*) AS n FROM encomendas WHERE pago = 0 GROUP BY telefone HAVING COUNT(*) > 5',
             'WHERE pago = 0, GROUP BY telefone e HAVING COUNT(*) > 5 (HAVING filtra os grupos).', 'HAVING',
             'SELECT telefone, COUNT(*) AS n FROM encomendas GROUP BY telefone HAVING COUNT(*) > 3',
             find=['(31) 98877-1406', 7], max_rows=2, ok='Sete encomendas fiado no mesmo número.'),
           T('pd_h08', 'clue', 'carla', 1, 720, 'De quem é o número',
             "De quem é o telefone (31) 98877-1406? A tabela telefones liga o número ao id do funcionário.",
             "SELECT funcionario_id FROM telefones WHERE telefone = '(31) 98877-1406'",
             "Copie o número igualzinho, com parênteses e traço: WHERE telefone = '(31) 98877-1406'.", 'WHERE',
             "SELECT funcionario_id FROM telefones WHERE telefone = '98877-1406'",
             find=[6], max_rows=1, ok='Id 6. É o Diego, não tem mais dúvida.')],
          Q('lucia', 'É o Diego. O que eu faço com o meu sobrinho?', [
              O('expor', 'Mostrar os números pra família toda', 'Números não mentem. Vou chamar a família no domingo.',
                set={'expor': True}, aff={'lucia': 4}),
              O('chance', 'Dar uma chance: ele paga trabalhando', 'Você tem coração bom. Vou conversar com ele primeiro.',
                set={'chance': True}, aff={'lucia': 2, 'jorge': 2}),
              O('desculpas', 'Pedir desculpas à Carla primeiro', 'Isso. Eu também devo desculpas a ela.',
                set={'desculpas': True}, aff={'carla': 30, 'lucia': 3}, need={'acusou_carla': True})]),
          patch=p4, min_days=3, ambient='O Diego não apareceu no turno da tarde hoje.'),
        C('pd5', 'Relatório pro contador',
          ('lucia', 'O contador chegou', 'O contador quer o tamanho do buraco. Preciso de dois números e acabou essa novela.'),
          'O relatório do fiado ficou pronto para o contador.',
          ('lucia', 'Caso encerrado. Obrigada por cuidar da minha padaria como se fosse sua.'),
          [T('pd_h09', 'write', 'lucia', 2, 600, 'Quem deve',
             'Quantas encomendas sem pagar cada cliente tem? Cliente e quantidade.',
             'SELECT cliente, COUNT(*) AS n FROM encomendas WHERE pago = 0 GROUP BY cliente',
             'WHERE pago = 0 antes do GROUP BY cliente; COUNT(*) conta por cliente.', 'GROUP BY',
             'SELECT cliente, COUNT(*) AS n FROM encomendas GROUP BY cliente',
             ok='O contador vai gostar. Tá tudo aqui.'),
           T('pd_h10', 'clue', 'lucia', 2, 760, 'O que mais saiu',
             'No fiado, qual produto saiu mais em unidades? Produto e total, só os 3 maiores.',
             "SELECT produto_id, SUM(qtd) AS total FROM vendas WHERE pagamento = 'fiado' GROUP BY produto_id ORDER BY total DESC LIMIT 3",
             'GROUP BY produto_id com SUM(qtd), ORDER BY total DESC e LIMIT 3.', 'GROUP BY',
             "SELECT produto_id, COUNT(*) AS total FROM vendas WHERE pagamento = 'fiado' GROUP BY produto_id ORDER BY total DESC LIMIT 3",
             find=[16, 24], max_rows=3, ok='Brigadeiro! Vinte e quatro. O moleque é formiga.')],
          Q('lucia', 'Relatório pronto. Como a gente fecha isso?', [
              O('tudo', 'Entregar o relatório com tudo', 'Tudo às claras. É assim que se toca um negócio.',
                set={'fecha_tudo': True}, aff={'lucia': 5}),
              O('entregador', 'Propor que o Diego vire entregador', 'Entregador... com a moto do Beto. Ele ia gostar. Vou pensar.',
                set={'fecha_chance': True}, aff={'lucia': 3, 'jorge': 3})]),
          min_days=4, ambient='O contador elogiou a planilha. Ninguém sabe que foi SQL.'),
    ]
    finals = [
        F('C', {'acusou_carla': True, 'desculpas': False}, 'Caderno fechado',
          'A Carla pediu as contas. A Dona Lúcia sabe que errou junto com você e ficou mais fria.', 'lucia'),
        F('A', {'fecha_tudo': True}, 'A chave da padaria',
          'A Dona Lúcia te deu uma cópia da chave e um caderno novo: "Agora o fiado é no sistema, e você cuida."', 'lucia'),
        F('B', {}, 'Diego, o entregador',
          'O Diego paga o que deve fazendo entregas. A Dona Lúcia diz que ele nunca trabalhou tão bem.', 'lucia'),
    ]
    return dict(title='O caderninho sumido', who='lucia', chapters=chapters, finals=finals)



# ================================================================ PONTO AZUL: Cupom fantasma (JOIN, GROUP BY, HAVING)

def loja():
    r = random.Random(7714)
    nomes = ['Ana Teste', 'Bruno Teste', 'Carla Fake', 'Davi Bot', 'Eva Promo', 'Fábio Zero', 'Gil Cupom', 'Hana Livre',
             'Ivo Grátis', 'Júlia Oferta', 'Kaio Volta', 'Lara Desc', 'Mauro Net', 'Nina Clique', 'Otto Link',
             'Pietra Pix', 'Quim Bônus', 'Rui Promo']
    cli = [(901 + i, n, n.split()[0].lower() + str(10 + i) + '@tempmail.net', 'São Paulo', 'SP', '2026-12-19')
           for i, n in enumerate(nomes)]
    peds, itens = [], []
    caros = [(30, 1490.0), (16, 1290.0), (32, 1190.0), (27, 699.0), (3, 899.0)]
    stt = ['pendente', 'enviado', 'entregue', 'pendente', 'enviado']
    for i in range(30):
        pid = 9001 + i
        c = cli[i % len(cli)][0]
        d = (dt.date(2026, 12, 19) + dt.timedelta(days=i % 6)).isoformat()
        peds.append((pid, c, d, stt[i % 5], 0.0, 'VOLTA50'))
        prod, preco = caros[i % len(caros)]
        itens.append((pid, prod, 1 + (i % 3 == 0), round(preco * 0.5, 2)))
    p1 = ('CREATE TABLE cupons (codigo TEXT, desconto INTEGER, criado_por TEXT, criado_em TEXT);\n' +
          ins('cupons', ['codigo', 'desconto', 'criado_por', 'criado_em'],
              [('BEMVINDO10', 10, 'Bia', '2025-01-10'), ('FRETEGRATIS', 0, 'Caio', '2025-06-01'),
               ('NATAL15', 15, 'Caio', '2026-12-01'), ('VOLTA5', 5, 'Duda', '2026-03-02'),
               ('PASCOA20', 20, 'Caio', '2026-03-20')]) + '\n' +
          ins('clientes', ['id', 'nome', 'email', 'cidade', 'uf', 'criado_em'], cli) + '\n' +
          ins('pedidos', ['id', 'cliente_id', 'data', 'status', 'frete', 'cupom'], peds) + '\n' +
          ins('itens', ['pedido_id', 'produto_id', 'qtd', 'preco_unit'], itens))
    # chamados e quem fechou
    base_ch = calc('loja', [], 'SELECT id, resolvido FROM chamados')
    at = [(i, ['Rafa', 'Tati', 'Joel'][i % 3], None) for i, res in base_ch if res == 1]
    novos = [(96 + i, cli[i][0], f'2026-12-{20 + i % 6} 1{i % 10}:15', 'Cupom não aplicado', 1) for i in range(14)]
    at += [(cid, 'Rafa', None) for cid, *_ in novos]
    p3 = (ins('chamados', ['id', 'cliente_id', 'aberto_em', 'assunto', 'resolvido'], novos) + '\n' +
          'CREATE TABLE atendimentos (chamado_id INTEGER, atendente TEXT);\n' +
          ins('atendimentos', ['chamado_id', 'atendente'], [(a, b) for a, b, _ in at]))
    log = [(1, '2026-12-02 10:12', 'caio.lima', 'producao', 'criou cupom NATAL15'),
           (2, '2026-12-05 16:40', 'duda.reis', 'producao', 'exportou relatório de margem'),
           (3, '2026-12-11 09:03', 'leo.martins', 'teste', 'criou cupom VOLTA50 para testar o checkout'),
           (4, '2026-12-18 23:40', 'leo.martins', 'producao', 'subiu versão do checkout com cupom VOLTA50'),
           (5, '2026-12-21 08:30', 'rafa.souza', 'producao', 'fechou 14 chamados em lote (pedido da Bia)'),
           (6, '2026-12-22 14:10', 'bia.costa', 'producao', 'aprovou campanha de fim de ano'),
           (7, '2026-12-23 11:00', 'leo.martins', 'teste', 'apagou base de teste')]
    p4 = ('CREATE TABLE log_sistema (id INTEGER PRIMARY KEY, em TEXT, usuario TEXT, ambiente TEXT, acao TEXT);\n' +
          ins('log_sistema', ['id', 'em', 'usuario', 'ambiente', 'acao'], log))
    desc_sql = ("SELECT ROUND(SUM((pr.preco - i.preco_unit) * i.qtd), 2) FROM itens i JOIN pedidos p ON p.id = i.pedido_id "
                "JOIN produtos pr ON pr.id = i.produto_id WHERE p.cupom = 'VOLTA50'")
    desconto = calc('loja', [p1], desc_sql)[0][0]
    chapters = [
        C('pa1', 'A margem caiu',
          ('duda', 'Margem de dezembro', 'A margem de dezembro despencou e eu não sei por quê. Desconfio de cupom.'),
          'A Duda achou um cupom que ninguém criou: VOLTA50, metade do preço.',
          ('duda', 'VOLTA50... cinquenta por cento. Quem é que usou isso? Amanhã a gente descobre.'),
          [T('pa_h01', 'write', 'duda', 1, 580, 'Cupons de dezembro',
             'Quantos pedidos usaram cada cupom em dezembro (data a partir de 2026-12-01)? Cupom e quantidade, sem os pedidos sem cupom.',
             "SELECT cupom, COUNT(*) AS n FROM pedidos WHERE data >= '2026-12-01' AND cupom IS NOT NULL GROUP BY cupom",
             "WHERE data >= '2026-12-01' AND cupom IS NOT NULL, depois GROUP BY cupom com COUNT(*).", 'GROUP BY',
             'SELECT cupom, COUNT(*) AS n FROM pedidos WHERE cupom IS NOT NULL GROUP BY cupom',
             ok='Trinta pedidos com um tal de VOLTA50 em uma semana?!'),
           T('pa_h02', 'clue', 'duda', 1, 700, 'O cupom intruso',
             'Os cupons oficiais estão na tabela cupons. Qual cupom aparece nos pedidos e não está lá (cada cupom uma vez só)?',
             'SELECT DISTINCT cupom FROM pedidos WHERE cupom IS NOT NULL',
             'SELECT DISTINCT cupom FROM pedidos mostra cada cupom uma vez; compare com SELECT codigo FROM cupons.', 'DISTINCT',
             'SELECT cupom FROM pedidos WHERE cupom IS NOT NULL',
             find=['VOLTA50'], max_rows=6, ok='VOLTA50 não é nosso. Ninguém criou isso aqui.')],
          Q('duda', 'Bloqueio o VOLTA50 agora?', [
              O('bloqueia', 'Bloqueia já', 'Bloqueado. Mas o estrago de dezembro já tá feito.', set={'bloqueou': True},
                aff={'duda': 3}, recap='O cupom foi bloqueado.'),
              O('espera', 'Espera: vamos ver quem usou', 'Ok, deixo rodando mais um dia. Se der ruim, a culpa é sua.',
                aff={'duda': 1, 'caio': 2}, recap='O cupom ficou ativo para a investigação.')]),
          patch=p1, min_days=1, ambient='A Duda imprimiu a margem de dezembro e colou no monitor.'),
        C('pa2', 'Clientes de mentira',
          ('caio', 'Quem usou o cupom?', 'Os pedidos com VOLTA50 vêm de clientes que eu nunca vi. Me ajuda a olhar quem são.'),
          'Os clientes do VOLTA50 são de mentira: todos com e-mail @tempmail.net, cadastrados no mesmo dia.',
          ('rafa', 'Esses clientes abriram chamado reclamando do cupom. Fui eu que atendi... amanhã eu explico.'),
          [T('pa_h03', 'clue', 'caio', 2, 590, 'Quem usou',
             "Quem usou o cupom VOLTA50? Nome e e-mail dos clientes, cada cliente uma vez (até 20 linhas).",
             "SELECT DISTINCT c.nome, c.email FROM pedidos p JOIN clientes c ON c.id = p.cliente_id WHERE p.cupom = 'VOLTA50'",
             "JOIN clientes c ON c.id = p.cliente_id, WHERE p.cupom = 'VOLTA50' e DISTINCT para não repetir.", 'JOIN',
             "SELECT DISTINCT c.nome, c.email FROM pedidos p JOIN clientes c ON c.id = p.cliente_id WHERE p.cupom = 'VOLTA5'",
             find=['@tempmail.net'], max_rows=20, ok='Tempmail? É e-mail descartável. Isso é robô ou é golpe.'),
           T('pa_h04', 'write', 'caio', 2, 720, 'Dia de cadastro',
             'Em que dias entraram mais de 5 clientes novos? Dia (criado_em) e quantidade.',
             'SELECT criado_em, COUNT(*) AS n FROM clientes GROUP BY criado_em HAVING COUNT(*) > 5',
             'GROUP BY criado_em e HAVING COUNT(*) > 5. HAVING filtra os grupos, WHERE não serve aqui.', 'HAVING',
             'SELECT criado_em, COUNT(*) AS n FROM clientes GROUP BY criado_em HAVING COUNT(*) > 1',
             ok='Dezoito cadastros no dia 19. A gente nunca passou de três.')],
          Q('caio', 'Dezoito clientes falsos. O que eu faço com eles?', [
              O('marca', 'Marcar como suspeitos', 'Marcados. O marketing vai chorar, mas tudo bem.', set={'marcou': True},
                aff={'caio': 3}),
              O('guarda', 'Deixar quieto e seguir a pista', 'Beleza. Quem fez isso não pode saber que a gente viu.',
                aff={'caio': 2, 'bia': 2})]),
          min_days=2, ambient='O Caio criou uma regra no e-mail: tudo de tempmail vai pra uma pasta.'),
        C('pa3', 'Chamados fechados',
          ('bia', 'Chamados do cupom', 'Os clientes falsos abriram chamados e alguém fechou todos. Quero saber quem.'),
          'Todos os 14 chamados dos clientes falsos foram fechados pelo Rafa.',
          ('leo', 'Ei... você tem um minuto amanhã? Preciso te contar uma coisa. Só pra você.'),
          [T('pa_h05', 'clue', 'bia', 2, 600, 'Quem fechou',
             "Quem fechou os chamados dos clientes com e-mail @tempmail.net? Atendente e quantos (a tabela atendimentos diz quem fechou).",
             "SELECT a.atendente, COUNT(*) AS n FROM chamados ch JOIN atendimentos a ON a.chamado_id = ch.id JOIN clientes c ON c.id = ch.cliente_id WHERE c.email LIKE '%@tempmail.net' GROUP BY a.atendente",
             "Dois JOINs: chamados com atendimentos (chamado_id) e com clientes (cliente_id). Filtre c.email LIKE '%@tempmail.net' e agrupe por atendente.",
             'JOIN',
             "SELECT a.atendente, COUNT(*) AS n FROM chamados ch JOIN atendimentos a ON a.chamado_id = ch.id GROUP BY a.atendente",
             find=['Rafa', 14], max_rows=3, ok='Catorze. Todos com o Rafa.')],
          Q('bia', 'Todos fechados pelo Rafa. Foi ele?', [
              O('rafa', 'Foi o Rafa. Os números mostram', 'Vou chamar o Rafa na minha sala. Que decepção.',
                set={'rafa_culpado': True}, aff={'rafa': -20, 'bia': 2}, recap='Você apontou o Rafa para a Bia.'),
              O('defende', 'Fechar chamado não é criar cupom', 'Justo. O Rafa fecha chamado o dia inteiro. Falta prova.',
                set={'defendeu': True}, aff={'rafa': 10}, need_aff={'rafa': 40},
                recap='Você defendeu o Rafa: fechar chamado não é criar cupom.'),
              O('espera', 'Me dá mais um dia', 'Um dia. Depois eu decido sozinha.', aff={'bia': -1},
                recap='Você pediu mais um dia para a Bia.')]),
          patch=p3, min_days=3, ambient='O Rafa está almoçando sozinho na copa.'),
        C('pa4', 'O teste que vazou',
          ('leo', 'Preciso falar', 'Acho que sei de onde veio o cupom. Olha o log do sistema antes de me julgar.'),
          'Reviravolta: o VOLTA50 nasceu num teste do Léo que subiu para produção. O Rafa só fechou os chamados a pedido da Bia.',
          ('bia', 'Amanhã eu quero a lista do que cancelar e quanto isso custou. Sem desculpa.'),
          [T('pa_h06', 'clue', 'leo', 1, 580, 'O log do sistema',
             "No log_sistema, quais ações mexeram com cupom em produção (ambiente = 'producao')? Quero data, usuário e ação.",
             "SELECT em, usuario, acao FROM log_sistema WHERE acao LIKE '%cupom%' AND ambiente = 'producao'",
             "LIKE '%cupom%' acha a palavra em qualquer parte do texto. Junte com AND ambiente = 'producao'.", 'LIKE',
             "SELECT em, usuario, acao FROM log_sistema WHERE acao LIKE 'cupom%' AND ambiente = 'producao'",
             find=['leo.martins', 'VOLTA50'], max_rows=3, ok='Fui eu. Subi o teste com o cupom junto. Desculpa.'),
           T('pa_h07', 'write', 'bia', 2, 720, 'Cupons oficiais',
             'Para cada cupom oficial da tabela cupons, quantos pedidos em dezembro (data >= 2026-12-01)? Inclua os que tiveram zero.',
             "SELECT cu.codigo, COUNT(p.id) AS n FROM cupons cu LEFT JOIN pedidos p ON p.cupom = cu.codigo AND p.data >= '2026-12-01' GROUP BY cu.codigo",
             'LEFT JOIN mantém o cupom sem pedido. A data vai no ON (no WHERE ela some com os zeros). COUNT(p.id) conta zero.',
             'LEFT JOIN',
             "SELECT cu.codigo, COUNT(p.id) AS n FROM cupons cu JOIN pedidos p ON p.cupom = cu.codigo WHERE p.data >= '2026-12-01' GROUP BY cu.codigo",
             ok='O PASCOA20 com zero, como devia. Os nossos estão limpos.')],
          Q('leo', 'Fui eu. E agora? Você vai contar pra Bia?', [
              O('leva', 'Vamos juntos contar pra Bia agora', 'Tá. Vamos. Minha perna tá tremendo.',
                set={'leo_exposto': True, 'rafa_culpado': False}, aff={'leo': 2, 'rafa': 8, 'bia': 3},
                recap='Você levou o Léo até a Bia e o Rafa ficou limpo.'),
              O('conta', 'Conta você. Eu fico do seu lado', 'Obrigado. Você podia ter me entregado.',
                set={'leo_contou': True, 'rafa_culpado': False}, aff={'leo': 12, 'rafa': 8},
                recap='O Léo contou tudo à Bia, com você do lado.'),
              O('quieto', 'Fica quieto por enquanto', 'Tá... mas isso vai me comer por dentro.', set={'quieto': True},
                aff={'leo': 3}, recap='O segredo do Léo ficou entre vocês dois.')]),
          patch=p4, min_days=4, ambient='O Léo não tirou o fone de ouvido o dia todo.'),
        C('pa5', 'Lista de cancelamento',
          ('bia', 'Fechamento do caso', 'Preciso cancelar os pedidos falsos e saber o tamanho do prejuízo.'),
          'A lista de cancelamento e o prejuízo do VOLTA50 foram para a Bia.',
          ('bia', 'Caso fechado. Na segunda a gente conversa sobre o futuro de algumas pessoas.'),
          [T('pa_h08', 'write', 'bia', 3, 600, 'Pedidos a cancelar',
             "Pedidos de clientes cadastrados em 2026-12-19 que ainda não foram entregues: id e status.",
             "SELECT id, status FROM pedidos WHERE cliente_id IN (SELECT id FROM clientes WHERE criado_em = '2026-12-19') AND status <> 'entregue'",
             "Subconsulta: cliente_id IN (SELECT id FROM clientes WHERE criado_em = '2026-12-19') AND status <> 'entregue'.",
             'subconsulta',
             "SELECT id, status FROM pedidos WHERE cliente_id IN (SELECT id FROM clientes WHERE criado_em = '2026-12-19')",
             ok='Vou cancelar agora. Pelo menos esses não saem do estoque.'),
           T('pa_h09', 'clue', 'duda', 3, 740, 'Quanto custou',
             'Quanto o VOLTA50 deu de desconto? Soma de (preço de tabela menos preço pago) vezes a quantidade, num número só.',
             desc_sql,
             'JOIN itens com pedidos (cupom) e com produtos (preco). SUM((pr.preco - i.preco_unit) * i.qtd).', 'JOIN',
             "SELECT ROUND(SUM(pr.preco - i.preco_unit), 2) FROM itens i JOIN pedidos p ON p.id = i.pedido_id JOIN produtos pr ON pr.id = i.produto_id WHERE p.cupom = 'VOLTA50'",
             find=[desconto], max_rows=1, ok='Esse é o buraco. Dói, mas pelo menos agora tem número.')],
          Q('bia', 'E o Léo? Fico com ele ou não?', [
              O('fica', 'Ele fica. Eu reviso o SQL dele', 'Então ele é sua responsabilidade. Revisão toda sexta.',
                set={'fica_leo': True}, aff={'leo': 10, 'bia': 2}),
              O('decide', 'A decisão é sua, Bia', 'Eu decido, então. Não vai ser fácil.', aff={'bia': 3})]),
          min_days=5, ambient='Alguém colou um papel no checkout: "teste NÃO é produção".'),
    ]
    finals = [
        F('C', {'rafa_culpado': True}, 'O Rafa saiu',
          'O Rafa pediu demissão antes de a verdade aparecer. O suporte nunca mais foi o mesmo.', 'bia'),
        F('A', {'fica_leo': True}, 'O aprendiz',
          'O Léo ficou e agora te pede revisão de SQL toda sexta. Ele nunca mais subiu teste em produção.', 'bia'),
        F('B', {}, 'Desligado',
          'A Bia desligou o Léo. O checkout ganhou duas travas novas e ninguém fala do VOLTA50.', 'bia'),
    ]
    return dict(title='Cupom fantasma', who='bia', chapters=chapters, finals=finals)


# ================================================================ ATLAS: Carga 7714 (CTE, janelas, self join)

def atlas():
    p1 = (ins('paises', ['id', 'nome', 'continente'], [(15, 'Uruguai', 'América do Sul')]) + '\n' +
          ins('clientes', ['id', 'empresa', 'pais_id', 'segmento'], [(161, 'Ômega Dados', 9, 'Tecnologia')]) + '\n' +
          ins('envios', ['id', 'cliente_id', 'filial_id', 'destino_pais_id', 'despachado_em', 'entregue_em', 'peso_kg', 'valor', 'status'],
              [(7714, 161, 13, 15, '2026-12-18', '2026-12-15', 420.0, 182000.0, 'entregue')]))
    oc = [(9001, 7714, 'Coleta', '2026-12-08'), (9002, 7714, 'Reetiquetado', '2026-12-18'),
          (9003, 7714, 'Em trânsito', '2026-12-09'), (9004, 7714, 'Retido na alfândega', '2026-12-10'),
          (9005, 7714, 'Entregue', '2026-12-15'), (9006, 7714, 'Liberado', '2026-12-11')]
    p2 = ins('ocorrencias', ['id', 'envio_id', 'tipo', 'registrada_em'], oc)
    r = random.Random(14)
    reg = [(o, r.randint(8, 185)) for o in range(1, 734, 3)]
    reg += [(9001, 44), (9002, 186), (9003, 61), (9004, 61), (9005, 188), (9006, 61)]
    p3 = (ins('funcionarios', ['id', 'nome', 'cargo', 'filial_id', 'gerente_id', 'salario', 'admitido_em'],
              [(186, 'Vítor Saldanha', 'Analista de cargas', 13, 999, 9800.0, '2026-11-02'),
               (188, 'Nelson Prado', 'Assistente de cargas', 13, 186, 6100.0, '2026-11-20'),
               (187, 'Priya Kapoor', 'Analista', 13, 188, 8900.0, '2021-04-12')]) + '\n' +
          'CREATE TABLE registros (ocorrencia_id INTEGER, funcionario_id INTEGER);\n' +
          ins('registros', ['ocorrencia_id', 'funcionario_id'], reg))
    env = [(7715, 161, 13, 15, '2026-12-19', '2026-12-16', 300.0, 96000.0), (7716, 161, 13, 9, '2026-12-20', '2026-12-17', 150.0, 41000.0),
           (7717, 20, 13, 15, '2026-12-20', '2026-12-18', 80.0, 23500.0), (7718, 45, 13, 15, '2026-12-21', '2026-12-19', 60.0, 17250.0),
           (7719, 20, 13, 9, '2026-12-22', '2026-12-20', 40.0, 12800.0)]
    oc5, reg5 = [], []
    for i, e in enumerate(env):
        oc5.append((9010 + i, e[0], 'Reetiquetado', e[4]))
        reg5.append((9010 + i, [186, 188, 187][i % 3]))
    p5 = (ins('envios', ['id', 'cliente_id', 'filial_id', 'destino_pais_id', 'despachado_em', 'entregue_em', 'peso_kg', 'valor', 'status'],
              [e + ('entregue',) for e in env]) + '\n' +
          ins('ocorrencias', ['id', 'envio_id', 'tipo', 'registrada_em'], oc5) + '\n' +
          ins('registros', ['ocorrencia_id', 'funcionario_id'], reg5))
    rank_sol = ("WITH f AS (SELECT DISTINCT o.envio_id FROM ocorrencias o JOIN registros r ON r.ocorrencia_id = o.id "
                "WHERE r.funcionario_id IN (186, 187, 188)) "
                "SELECT c.empresa, SUM(e.valor) AS total, RANK() OVER (ORDER BY SUM(e.valor) DESC) AS pos "
                "FROM envios e JOIN f ON f.envio_id = e.id JOIN clientes c ON c.id = e.cliente_id GROUP BY c.empresa ORDER BY pos")
    chapters = [
        C('at1', 'Entregue antes de sair',
          ('kenji', 'Uma data estranha', 'O auditor de Londres achou um envio entregue antes de despachado. Quero entender isso hoje.'),
          'Um envio de 182 mil para o Uruguai, a carga 7714, foi entregue três dias antes de sair.',
          ('helena', 'Carga 7714. Amanhã eu puxo o histórico inteiro dela com você.'),
          [T('at_h01', 'clue', 'kenji', 2, 600, 'Antes de sair',
             'Tem envio entregue antes de ser despachado? Me mostra o id e as duas datas.',
             'SELECT id, despachado_em, entregue_em FROM envios WHERE julianday(entregue_em) < julianday(despachado_em)',
             'Datas são texto: compare com julianday(entregue_em) < julianday(despachado_em). Subtrair texto não funciona.',
             'datas',
             'SELECT id, despachado_em, entregue_em FROM envios WHERE entregue_em - despachado_em < 0',
             find=[7714], max_rows=3, ok='Sete, sete, um, quatro. Guarde esse número.'),
           T('at_h02', 'write', 'helena', 2, 730, 'Atraso por filial',
             'Atraso médio em dias por filial, só dos envios entregues: filial_id e a média com 1 casa decimal.',
             "SELECT filial_id, ROUND(AVG(julianday(entregue_em) - julianday(despachado_em)), 1) AS dias FROM envios WHERE status = 'entregue' GROUP BY filial_id",
             "AVG(julianday(entregue_em) - julianday(despachado_em)) com WHERE status = 'entregue' e GROUP BY filial_id; ROUND(..., 1).",
             'datas',
             "SELECT filial_id, ROUND(AVG(entregue_em - despachado_em), 1) AS dias FROM envios WHERE status = 'entregue' GROUP BY filial_id",
             ok='Londres com média menor que todo mundo. Rápida demais para ser verdade.')],
          Q('kenji', 'Erro de digitação ou coisa pior?', [
              O('erro', 'Pode ser digitação. Vou conferir', 'Confira. Eu odeio alarme falso, mas odeio mais surpresa.',
                aff={'kenji': 2}),
              O('pior', 'Isso não é erro. Vou investigar', 'Com cuidado. E sem falar disso no café.',
                set={'sigilo': True}, aff={'kenji': 4})]),
          patch=p1, min_days=1, ambient='O Sr. Kenji passou duas vezes perto da sua mesa hoje.'),
        C('at2', 'O buraco no histórico',
          ('helena', 'Histórico da 7714', 'Puxei as ocorrências da 7714 e a ordem não faz sentido. Me ajuda com uma janela.'),
          'O histórico da 7714 tem um buraco de 4 dias antes da entrega e um "Reetiquetado" depois de entregue.',
          ('marcos', 'Reetiquetado depois de entregue? Alguém mexeu na mão. Amanhã a gente acha quem.'),
          [T('at_h03', 'clue', 'helena', 3, 620, 'O maior buraco',
             'Ocorrências do envio 7714 em ordem de data, com os dias desde a ocorrência anterior (LAG). Qual veio depois do maior buraco?',
             "SELECT tipo, registrada_em, julianday(registrada_em) - julianday(LAG(registrada_em) OVER (ORDER BY registrada_em)) AS dias FROM ocorrencias WHERE envio_id = 7714",
             'LAG(registrada_em) OVER (ORDER BY registrada_em) traz a data anterior. Ordene pela DATA, não pelo id: os ids foram gravados fora de ordem.',
             'janela',
             "SELECT tipo, registrada_em, julianday(registrada_em) - julianday(LAG(registrada_em) OVER (ORDER BY id)) AS dias FROM ocorrencias WHERE envio_id = 7714",
             find=['Entregue', 4], max_rows=6, ok='Quatro dias sem nada e depois "Entregue". E um reetiquetado no fim.')],
          Q('helena', 'Quem a gente procura primeiro?', [
              O('julia', 'Perguntar à Júlia, ela cuida dos registros', 'A Júlia vai adorar. Ela odeia dado torto.',
                aff={'julia': 4}),
              O('log', 'Ir direto na tabela de registros', 'Direto ao ponto. Gosto disso.', aff={'helena': 3})]),
          patch=p2, min_days=2, ambient='A Helena desenhou a linha do tempo da 7714 no quadro branco.'),
        C('at3', 'O chefe que não existe',
          ('marcos', 'Quem registrou', 'Liberaram a tabela registros: diz quem gravou cada ocorrência. Bora ver quem reetiquetou a 7714.'),
          'Quem reetiquetou a 7714 foi o Vítor Saldanha, e o chefe dele, o 999, não existe na folha.',
          ('helena', 'Um chefe fantasma. Amanhã a gente monta a equipe inteira dele.'),
          [T('at_h04', 'clue', 'marcos', 2, 590, 'Quem reetiquetou',
             "Quem registrou a ocorrência 'Reetiquetado' do envio 7714? Quero só o id do funcionário.",
             "SELECT r.funcionario_id FROM registros r JOIN ocorrencias o ON o.id = r.ocorrencia_id WHERE o.envio_id = 7714 AND o.tipo = 'Reetiquetado'",
             "JOIN registros r com ocorrencias o ON o.id = r.ocorrencia_id. Filtre envio_id = 7714 e tipo = 'Reetiquetado'.",
             'JOIN',
             "SELECT r.funcionario_id FROM registros r JOIN ocorrencias o ON o.envio_id = r.ocorrencia_id WHERE o.envio_id = 7714 AND o.tipo = 'Reetiquetado'",
             find=[186], max_rows=1, ok='Funcionário 186. Nunca ouvi falar.'),
           T('at_h05', 'clue', 'helena', 3, 720, 'Chefe fantasma',
             'Liste quem tem um gerente_id que não existe na folha: id, nome e gerente_id.',
             'SELECT f.id, f.nome, f.gerente_id FROM funcionarios f LEFT JOIN funcionarios g ON g.id = f.gerente_id WHERE f.gerente_id IS NOT NULL AND g.id IS NULL',
             'Self join com LEFT JOIN: funcionarios f LEFT JOIN funcionarios g ON g.id = f.gerente_id. Quem não tem par fica com g.id IS NULL.',
             'self join',
             'SELECT f.id, f.nome, f.gerente_id FROM funcionarios f JOIN funcionarios g ON g.id = f.gerente_id WHERE f.gerente_id IS NOT NULL AND g.id IS NULL',
             find=['Vítor Saldanha', 999], max_rows=3, ok='Gerente 999. Não existe ninguém com esse id.')],
          Q('helena', 'Conto isso pro Sr. Kenji já?', [
              O('espera', 'Ainda não: falta saber quem mais', 'Concordo. Se avisar agora, eles somem.', aff={'helena': 3}),
              O('conta', 'Conta, mas pede sigilo', 'Feito. Ele ficou branco. Agora é com a gente.', set={'kenji_sabe': True},
                aff={'kenji': 3})]),
          patch=p3, min_days=3, ambient='Ninguém em Londres conhece um tal de Vítor.'),
        C('at4', 'A equipe fantasma',
          ('julia', 'A árvore do 999', 'Se o 999 é fantasma, quem está embaixo dele? Precisa descer a árvore inteira.'),
          'A equipe fantasma tem três nomes. Um deles é a Priya, de Londres.',
          ('kenji', 'Amanhã eu quero o tamanho do desvio, cliente por cliente. E quero na minha mesa.'),
          [T('at_h06', 'clue', 'julia', 4, 600, 'Descendo a árvore',
             'Quem está abaixo do gerente 999, em qualquer nível? id, nome e o nível (1 = direto).',
             'WITH RECURSIVE equipe(id, nome, nivel) AS (SELECT id, nome, 1 FROM funcionarios WHERE gerente_id = 999 UNION ALL SELECT f.id, f.nome, e.nivel + 1 FROM funcionarios f JOIN equipe e ON f.gerente_id = e.id) SELECT id, nome, nivel FROM equipe',
             'WITH RECURSIVE: comece com quem tem gerente_id = 999 e, no UNION ALL, junte funcionarios f ON f.gerente_id = e.id.',
             'CTE recursiva',
             'SELECT id, nome, 1 AS nivel FROM funcionarios WHERE gerente_id = 999',
             find=['Nelson Prado', 'Priya Kapoor'], max_rows=5, ok='A Priya?! Ela trabalha aqui há cinco anos.')],
          Q('kenji', 'O nome da Priya está na equipe fantasma. O que você faz?', [
              O('priya', 'Avisar a Priya pelo chat', 'Ela respondeu em dez segundos: "Esse login não sou eu. Eu estava de férias."',
                set={'avisou_priya': True}, aff={'priya': 10}, recap='Você avisou a Priya. Ela jura que o login não é dela.'),
              O('kenji', 'Levar tudo ao Sr. Kenji', 'Fez certo. A partir de agora, ninguém de Londres sabe de nada.',
                set={'levou_kenji': True}, aff={'kenji': 6}, recap='Você levou tudo ao Sr. Kenji, em sigilo.'),
              O('cliente', 'Cruzar com o cliente antes', 'Ômega Dados... esse nome não me é estranho.',
                set={'cruzou': True}, aff={'helena': 3}, recap='Você foi atrás do cliente: Ômega Dados.')]),
          min_days=4, ambient='A Priya mandou bom dia no chat como se nada tivesse acontecido.'),
        C('at5', 'O desvio',
          ('kenji', 'Relatório do desvio', 'Preciso saber quem recebeu as cargas mexidas pela equipe fantasma, em ordem de valor.'),
          'O ranking do desvio está pronto: a Ômega Dados no topo.',
          ('kenji', 'Obrigado. Você acaba de ganhar um nome nesta empresa.'),
          [T('at_h07', 'write', 'kenji', 4, 620, 'Ranking do desvio',
             'Para cada cliente com envio que teve ocorrência registrada pela equipe fantasma (186, 187, 188): empresa, valor total e a posição no ranking (RANK, maior primeiro).',
             rank_sol,
             'CTE com os envios (DISTINCT!) que têm ocorrência registrada por 186, 187 ou 188. Depois JOIN envios e clientes, GROUP BY empresa e RANK() OVER (ORDER BY SUM(e.valor) DESC).',
             'RANK',
             rank_sol.replace('SELECT DISTINCT o.envio_id', 'SELECT o.envio_id'),
             ok='Ômega Dados. Essa empresa vai ouvir falar de nós.')],
          Q('kenji', 'Relatório pronto. Assina com o seu nome?', [
              O('assina', 'Assino. Fui eu que achei', 'Coragem. Gosto disso.', set={'assinou': True}, aff={'kenji': 5}),
              O('time', 'Assina o time todo', 'Time. A Helena vai gostar de ouvir isso.', aff={'helena': 5, 'marcos': 3})]),
          patch=p5, min_days=5, ambient='A sala do Sr. Kenji ficou de porta fechada a tarde inteira.'),
    ]
    finals = [
        F('A', {'avisou_priya': True}, 'A Priya era inocente',
          'O login da Priya foi usado enquanto ela estava de férias. Ela virou sua aliada em Londres.', 'helena'),
        F('B', {'levou_kenji': True}, 'Nome na diretoria',
          'O Sr. Kenji abriu uma auditoria e agora te chama pelo nome nas reuniões. A equipe fantasma sumiu da folha.', 'kenji'),
        F('C', {}, 'Ômega Dados',
          'A Ômega Dados some do mapa, mas o nome dela aparece em bancos de outras empresas. Isso não acabou.', 'kenji'),
    ]
    return dict(title='Carga 7714', who='kenji', chapters=chapters, finals=finals)


# ================================================================ mini-arcos (2 capítulos) das outras 9 empresas

def mini(title, who, ch1, ch2, finals):
    return dict(title=title, who=who, chapters=[ch1, ch2], finals=finals)


def oficina():
    p1 = (ins('clientes', ['id', 'nome', 'telefone', 'bairro'], [(43, 'Marlene Prates', '(31) 99812-4400', 'Eldorado')]) + '\n' +
          ins('veiculos', ['id', 'cliente_id', 'placa', 'modelo', 'ano'], [(63, 43, 'MRL1A23', 'Fiat Uno', 2004)]) + '\n' +
          ins('ordens', ['id', 'veiculo_id', 'servico_id', 'mecanico', 'aberta_em', 'fechada_em', 'status', 'valor'],
              [(191 + i, 63, sv, 'Tião', d, d, 'fechada', 0.0) for i, (sv, d) in
               enumerate([(1, '2026-12-03'), (2, '2026-12-09'), (5, '2026-12-15'), (3, '2026-12-22')])]))
    return mini('Serviço de graça', 'valdir',
        C('of1', 'Ordem de zero real',
          ('katia', 'Ordens estranhas', 'Fechando o mês, achei ordem fechada que não cobrou nada. Me ajuda a ver.'),
          'A Kátia achou quatro ordens fechadas de graça, todas com o Tião.',
          ('neide', 'Zero real, quatro vezes no mesmo mês? Amanhã eu quero saber de quem é esse carro.'),
          [T('of_h01', 'clue', 'katia', 1, 600, 'Zero real',
             "Quais ordens foram fechadas (status = 'fechada') com valor 0? id, mecânico e veiculo_id.",
             "SELECT id, mecanico, veiculo_id FROM ordens WHERE status = 'fechada' AND valor = 0",
             "Duas condições com AND: status = 'fechada' AND valor = 0.", 'AND',
             "SELECT id, mecanico, veiculo_id FROM ordens WHERE valor = 0",
             find=['Tião', 63], max_rows=4, ok='Quatro de graça, sempre o mesmo carro. E sempre o Tião.')],
          patch=p1, min_days=1, ambient='O Tião anda assobiando mais alto que o normal.'),
        C('of2', 'De quem é o Uno',
          ('neide', 'O carro 63', 'O veículo 63 apareceu em todas as ordens de graça. Quero o nome do dono.'),
          'O Uno é da Dona Marlene, sogra do Seu Valdir. O Tião consertava escondido para agradar o patrão.',
          ('valdir', 'Família é família, mas oficina é oficina. Obrigado por me contar.'),
          [T('of_h02', 'clue', 'neide', 2, 620, 'O dono do Uno',
             'De quem é o veículo 63? Nome do cliente, placa e modelo.',
             'SELECT c.nome, v.placa, v.modelo FROM veiculos v JOIN clientes c ON c.id = v.cliente_id WHERE v.id = 63',
             'JOIN clientes c ON c.id = v.cliente_id e WHERE v.id = 63.', 'JOIN',
             'SELECT c.nome, v.placa, v.modelo FROM veiculos v JOIN clientes c ON c.id = v.id WHERE v.id = 63',
             find=['Marlene Prates'], max_rows=1, ok='Marlene Prates... é a sogra do Seu Valdir!')],
          Q('valdir', 'Era a minha sogra. Cobro dela ou não?', [
              O('cobra', 'Cobrar, com desconto de família', 'Com desconto. Ela vai reclamar, mas paga.', set={'cobra': True},
                aff={'valdir': 4, 'neide': 3}),
              O('cortesia', 'Deixar de graça, mas registrar como cortesia', 'Cortesia registrada. Pelo menos agora ninguém some com número.',
                aff={'valdir': 3, 'katia': 3})]),
          min_days=2, ambient='A Dona Marlene trouxe um bolo para a oficina.'),
        [F('A', {'cobra': True}, 'Conta paga', 'A sogra pagou com desconto e o Tião levou um elogio por ser honesto no fim.', 'valdir'),
         F('B', {}, 'Cortesia da casa', 'Agora existe um serviço "cortesia" no sistema. A Kátia nunca mais achou ordem de zero real.', 'valdir')])


def petshop():
    p1 = (ins('tutores', ['id', 'nome', 'telefone', 'bairro'], [(46, 'Cauê Ribeiro', '(81) 98700-1122', 'Boa Viagem')]) + '\n' +
          ins('pets', ['id', 'tutor_id', 'nome', 'especie', 'porte', 'nascimento'], [(73, 46, 'Thor', 'cachorro', 'grande', '2021-02-10')]) + '\n' +
          ins('agendamentos', ['id', 'pet_id', 'servico', 'data', 'preco', 'compareceu'],
              [(231 + i, 73, 'Banho e tosa', d, 0.0, 1) for i, d in enumerate(['2026-12-02', '2026-12-09', '2026-12-16', '2026-12-23'])]))
    return mini('A tosa fantasma', 'gisele',
        C('ps1', 'Banho de graça',
          ('gisele', 'Agenda estranha', 'Tem banho e tosa na agenda sem preço. Ou alguém esqueceu, ou alguém não quis cobrar.'),
          'Quatro banhos e tosas de graça, sempre no mesmo pet: o 73.',
          ('lu', 'Pet 73... eu acho que sei quem é. Amanhã eu te conto.'),
          [T('ps_h01', 'clue', 'gisele', 1, 610, 'Preço zero',
             'Quais agendamentos têm preço 0? Data, serviço e pet_id.',
             'SELECT data, servico, pet_id FROM agendamentos WHERE preco = 0',
             'WHERE preco = 0 (número não leva aspas).', 'WHERE',
             'SELECT data, servico, pet_id FROM agendamentos WHERE preco < 60',
             find=[73], max_rows=4, ok='Sempre o pet 73. Toda semana, no dia de menos movimento.')],
          patch=p1, min_days=1, ambient='O Cauê chegou hoje com pelo de cachorro grande no uniforme.'),
        C('ps2', 'O Thor',
          ('lu', 'O pet 73', 'O pet 73 tem nome e tutor. Puxa pra mim de quem ele é.'),
          'O pet 73 é o Thor, cachorro do próprio Cauê, o tosador.',
          ('gisele', 'Resolvido. Agora o Thor tem ficha, e a gente tem regra.'),
          [T('ps_h02', 'clue', 'lu', 2, 640, 'De quem é o Thor',
             'De quem é o pet 73? Nome do pet e nome do tutor.',
             'SELECT p.nome, t.nome FROM pets p JOIN tutores t ON t.id = p.tutor_id WHERE p.id = 73',
             'JOIN tutores t ON t.id = p.tutor_id e WHERE p.id = 73.', 'JOIN',
             'SELECT p.nome, t.nome FROM pets p JOIN tutores t ON t.id = p.id WHERE p.id = 73',
             find=['Thor', 'Cauê Ribeiro'], max_rows=1, ok='É o cachorro do Cauê! Ele dava banho no Thor no horário vago.')],
          Q('gisele', 'O Cauê tosava o próprio cachorro de graça. E agora?', [
              O('desconto', 'Cobrar com desconto de funcionário', 'Metade do preço. Justo para todo mundo.', set={'desconto': True},
                aff={'gisele': 3, 'caue': 2}),
              O('gratis', 'Liberar 1 banho por mês de graça', 'Benefício oficial, então. O Cauê quase chorou.', aff={'caue': 8})]),
          min_days=2, ambient='O Thor agora tem foto no mural da loja.'),
        [F('A', {'desconto': True}, 'Desconto da casa', 'Funcionário paga metade. O Thor continua o cachorro mais cheiroso do bairro.', 'gisele'),
         F('B', {}, 'Benefício do mês', 'Todo funcionário ganhou um banho por mês para o próprio pet. O Cauê virou seu fã.', 'gisele')])


def burger():
    peds = [(241 + i, 61 + i % 3, 'WhatsApp', f'2026-12-{26 + i % 4} 20:{10 + i * 5}', None, 6.0, 'Biel') for i in range(8)]
    p1 = (ins('clientes', ['id', 'nome', 'bairro'], [(61, 'Vó Zuleica', 'Sítio Cercado'), (62, 'Seu Aníbal', 'Sítio Cercado'),
                                                     (63, 'Dona Neusa', 'Sítio Cercado')]) + '\n' +
          ins('pedidos', ['id', 'cliente_id', 'canal', 'feito_em', 'entregue_em', 'taxa', 'motoboy'], peds) + '\n' +
          ins('itens', ['pedido_id', 'item_id', 'qtd'], [(p[0], 1, 2) for p in peds]))
    return mini('O motoboy sumido', 'tonhao',
        C('bg1', 'Entrega sem fim',
          ('tonhao', 'Pedido sem entrega', 'Tem pedido de entrega que nunca marcou entregue. Cliente reclamou? Não. Estranho.'),
          'Oito entregas sem horário de chegada, todas com o Biel.',
          ('jessica', 'Oito entregas do Biel sem marcar. Amanhã eu quero saber para onde foram.'),
          [T('bg_h01', 'clue', 'tonhao', 1, 600, 'Sem entrega',
             'Quais pedidos de entrega (motoboy preenchido) não têm entregue_em? id e motoboy.',
             'SELECT id, motoboy FROM pedidos WHERE motoboy IS NOT NULL AND entregue_em IS NULL',
             'Campo vazio se acha com IS NULL (nunca = NULL). Junte com motoboy IS NOT NULL.', 'IS NULL',
             'SELECT id, motoboy FROM pedidos WHERE motoboy IS NOT NULL AND entregue_em = NULL',
             find=['Biel'], max_rows=8, ok='Todos do Biel. Oito!')],
          patch=p1, min_days=1, ambient='A moto do Biel está parada no fundo há uma semana.'),
        C('bg2', 'Sítio Cercado',
          ('jessica', 'Para onde foram', 'Os pedidos do Biel sem entrega: quero saber o bairro dos clientes.'),
          'Os pedidos eram todos para o Sítio Cercado, a rua da avó do Biel. Ele entregava a pé, depois do expediente.',
          ('biel', 'A moto quebrou e eu não quis deixar a vó sem lanche. Entreguei a pé. Juro.'),
          [T('bg_h02', 'clue', 'jessica', 2, 650, 'O bairro',
             'Desses pedidos sem entrega do Biel, quantos por bairro do cliente? Bairro e quantidade.',
             "SELECT c.bairro, COUNT(*) AS n FROM pedidos p JOIN clientes c ON c.id = p.cliente_id WHERE p.motoboy = 'Biel' AND p.entregue_em IS NULL GROUP BY c.bairro",
             "JOIN clientes, filtre motoboy = 'Biel' AND entregue_em IS NULL e GROUP BY c.bairro.", 'GROUP BY',
             "SELECT c.bairro, COUNT(*) AS n FROM pedidos p JOIN clientes c ON c.id = p.cliente_id GROUP BY c.bairro",
             find=['Sítio Cercado', 8], max_rows=2, ok='Tudo no Sítio Cercado. É a rua da avó do Biel!')],
          Q('tonhao', 'O Biel entregou a pé pra avó e os vizinhos. Acredito?', [
              O('bike', 'Acredito. Compra uma bike pra ele', 'Bike com baú do Tonhão! Ele vai entregar voando.', set={'bike': True},
                aff={'biel': 10, 'tonhao': 2}),
              O('desconta', 'Desconta do Biel e marca certo', 'Regra é regra. Mas eu pago o conserto da moto.', aff={'tonhao': 3})]),
          min_days=2, ambient='A Vó Zuleica mandou um bilhete de agradecimento para o Tonhão.'),
        [F('A', {'bike': True}, 'Bike do Tonhão', 'O Biel ganhou uma bike com baú e o Sítio Cercado virou bairro de entrega oficial.', 'tonhao'),
         F('B', {}, 'Regra é regra', 'O Biel pagou os lanches, a moto voltou e ele nunca mais esqueceu de marcar entrega.', 'tonhao')])


def academia():
    ck = [(7871 + i, 2, 2, f'2026-12-{10 + i:02d} 06:{10 + i:02d}') for i in range(12)]
    p1 = ins('checkins', ['id', 'aluno_id', 'unidade_id', 'em'], ck)
    return mini('Carteirinha emprestada', 'marcela',
        C('ac1', 'Aluno que saiu e voltou',
          ('paty', 'Catraca estranha', 'A catraca está liberando gente que já cancelou. Me ajuda a achar quem.'),
          'Um ex-aluno, o Rafael Nunes, passou na catraca 12 vezes em dezembro.',
          ('osvaldo', 'Cancelou em julho e entra todo dia? Amanhã eu quero hora e unidade.'),
          [T('ac_h01', 'clue', 'paty', 2, 600, 'Quem saiu e entra',
             'Quais ex-alunos (saiu_em preenchido) fizeram check-in depois de sair? Nome e quantos check-ins.',
             'SELECT a.nome, COUNT(*) AS n FROM checkins c JOIN alunos a ON a.id = c.aluno_id WHERE a.saiu_em IS NOT NULL AND c.em > a.saiu_em GROUP BY a.nome',
             'JOIN alunos, WHERE a.saiu_em IS NOT NULL AND c.em > a.saiu_em, GROUP BY a.nome com COUNT(*).', 'JOIN',
             'SELECT a.nome, COUNT(*) AS n FROM checkins c JOIN alunos a ON a.id = c.aluno_id WHERE a.saiu_em IS NOT NULL GROUP BY a.nome',
             find=['Rafael Nunes', 12], max_rows=6, ok='Doze vezes! Cancelou e continua vindo.')],
          patch=p1, min_days=1, ambient='A Paty colou um aviso na catraca: "carteirinha é pessoal".'),
        C('ac2', 'Seis da manhã',
          ('osvaldo', 'Horário dos check-ins', 'Quero ver os check-ins do aluno 2 em dezembro: dia, hora e unidade.'),
          'Os check-ins eram às 6h na unidade Marista: o irmão do Rafael usava a carteirinha dele.',
          ('marcela', 'O irmão dele usa a carteirinha. Resolvido. Agora é decidir como a gente fica.'),
          [T('ac_h02', 'clue', 'osvaldo', 2, 650, 'Onde e quando',
             "Check-ins do aluno 2 a partir de 2026-12-01: em e o nome da unidade.",
             "SELECT c.em, u.nome FROM checkins c JOIN unidades u ON u.id = c.unidade_id WHERE c.aluno_id = 2 AND c.em >= '2026-12-01'",
             "JOIN unidades u ON u.id = c.unidade_id, WHERE c.aluno_id = 2 AND c.em >= '2026-12-01'.", 'JOIN',
             "SELECT c.em, u.nome FROM checkins c JOIN unidades u ON u.id = c.unidade_id WHERE c.aluno_id = 2 AND c.em = '2026-12-01'",
             find=['Marista', '2026-12-21 06:21'], max_rows=12, ok='Marista, seis da manhã. O Rafael mora no Oeste...')],
          Q('marcela', 'O irmão do Rafael usava a carteirinha dele. O que a gente faz?', [
              O('bloqueia', 'Bloquear a carteirinha', 'Bloqueada. E a catraca agora pede a digital.', set={'bloqueia': True},
                aff={'osvaldo': 4}),
              O('plano', 'Oferecer um plano para o irmão', 'Gostei! Cliente novo em vez de briga.', aff={'marcela': 5, 'paty': 2})]),
          min_days=2, ambient='Tem um rapaz parecido com o Rafael treinando na Marista.'),
        [F('A', {'bloqueia': True}, 'Digital na catraca', 'A catraca pede digital agora. Carteirinha emprestada virou coisa do passado.', 'marcela'),
         F('B', {}, 'Cliente novo', 'O irmão do Rafael assinou o plano anual. A Marcela usou o caso no treinamento da recepção.', 'marcela')])


def idiomas():
    mat = [(333 + i, 255 + i, 25, '2026-09-01', 'ativa', 7.0 + i % 3, None) for i in range(8)]
    pres = [(255 + i, 25, d, 1) for i in range(8) for d in ['2026-12-05', '2026-12-12']]
    p1 = (ins('turmas', ['id', 'idioma', 'nivel', 'professor_id', 'dia_semana', 'hora'], [(25, 'Francês', 'Conversação', 99, 'sábado', '10:00')]) + '\n' +
          ins('matriculas', ['id', 'aluno_id', 'turma_id', 'inicio', 'status', 'nota1', 'nota2'], mat) + '\n' +
          ins('presencas', ['aluno_id', 'turma_id', 'data', 'presente'], pres))
    return mini('A turma sem professor', 'otavio',
        C('id1', 'Professor 99',
          ('sueli', 'Turma esquisita', 'Tem uma turma no sistema que eu nunca abri. E o professor dela não aparece na lista.'),
          'A turma 25, de Francês Conversação, aponta para um professor 99 que não existe.',
          ('otavio', 'Turma que eu não abri, com aluno pagando? Amanhã eu quero números.'),
          [T('id_h01', 'clue', 'sueli', 2, 600, 'Turma órfã',
             'Quais turmas têm professor_id que não existe na tabela professores? id da turma, idioma e professor_id.',
             'SELECT t.id, t.idioma, t.professor_id FROM turmas t LEFT JOIN professores p ON p.id = t.professor_id WHERE p.id IS NULL',
             'LEFT JOIN professores p ON p.id = t.professor_id e WHERE p.id IS NULL acha quem não tem par.', 'LEFT JOIN',
             'SELECT t.id, t.idioma, t.professor_id FROM turmas t JOIN professores p ON p.id = t.professor_id WHERE p.id IS NULL',
             find=[25, 99], max_rows=2, ok='Turma 25, professor 99. Isso não existe!')],
          patch=p1, min_days=1, ambient='Tem gente falando francês no corredor aos sábados.'),
        C('id2', 'Sábado em francês',
          ('otavio', 'Turma 25', 'Quantos alunos ativos a turma 25 tem e quantas presenças em dezembro?'),
          'A turma 25 era do Prof. Ramón, que dava francês aos sábados por fora, com oito alunos.',
          ('ramon', 'Perdón! Eu só queria ajudar os alunos. Mas agora é com o Otávio.'),
          [T('id_h02', 'clue', 'otavio', 2, 640, 'Quantos e quantas',
             "Turma 25: quantos alunos com matrícula ativa e quantas presenças (presente = 1) em dezembro? Duas consultas, mostre a das presenças.",
             "SELECT COUNT(*) AS presencas FROM presencas WHERE turma_id = 25 AND presente = 1 AND data >= '2026-12-01'",
             "COUNT(*) em presencas com turma_id = 25 AND presente = 1 AND data >= '2026-12-01'.", 'COUNT',
             "SELECT COUNT(*) AS presencas FROM presencas WHERE presente = 1 AND data >= '2026-12-01'",
             find=[16], max_rows=1, ok='Dezesseis presenças. O Ramón dava aula de francês aos sábados!')],
          Q('otavio', 'O Ramón dava francês escondido. O que eu faço?', [
              O('contrata', 'Oficializar: o Ramón vira professor de francês', 'Vamos cadastrar ele direito. Professor 99 nunca mais.',
                set={'oficial': True}, aff={'ramon': 10, 'otavio': 2}),
              O('fecha', 'Fechar a turma e passar os alunos para a Claire', 'Certo. A Claire vai gostar dos alunos novos.',
                aff={'otavio': 3, 'sueli': 2})]),
          min_days=2, ambient='O Prof. Ramón trouxe croissant para a sala dos professores.'),
        [F('A', {'oficial': True}, 'Bonjour, Ramón', 'O Ramón agora tem cadastro e turma de francês oficial. Os alunos fizeram festa.', 'otavio'),
         F('B', {}, 'Turma fechada', 'A turma 25 fechou e os alunos foram para a Claire. O Ramón voltou só para o espanhol.', 'otavio')])


def moda():
    peds = [(1101 + i, 321, f'2026-12-{5 + i * 3:02d} 10:00', 'entregue', None) for i in range(6)]
    itens = [(1101 + i, 33 + i % 4, 1, 259.9) for i in range(6)]
    dev = [(501 + i, 1101 + i, 33 + i % 4, 'Não gostei', f'2026-12-{7 + i * 3:02d}') for i in range(6)]
    p1 = (ins('clientes', ['id', 'nome', 'uf', 'criado_em'], [(321, 'Bel Festeira', 'SP', '2026-11-30')]) + '\n' +
          ins('pedidos', ['id', 'cliente_id', 'feito_em', 'status', 'cupom'], peds) + '\n' +
          ins('itens', ['pedido_id', 'produto_id', 'qtd', 'preco_pago'], itens) + '\n' +
          ins('devolucoes', ['id', 'pedido_id', 'produto_id', 'motivo', 'em'], dev))
    return mini('Devolução em série', 'nanda',
        C('mo1', 'A recordista',
          ('mel', 'Devolução demais', 'Uma cliente devolve tudo que compra. Me ajuda a achar quem é.'),
          'A cliente 321 devolveu seis compras em dezembro.',
          ('rose', 'Seis devoluções da mesma pessoa? Amanhã eu quero ver o que ela devolve.'),
          [T('mo_h01', 'clue', 'mel', 2, 600, 'Quem mais devolve',
             'Quais clientes têm mais de 4 devoluções? cliente_id e quantas.',
             'SELECT p.cliente_id, COUNT(*) AS n FROM devolucoes d JOIN pedidos p ON p.id = d.pedido_id GROUP BY p.cliente_id HAVING COUNT(*) > 4',
             'JOIN pedidos (pedido_id), GROUP BY p.cliente_id e HAVING COUNT(*) > 4.', 'HAVING',
             'SELECT p.cliente_id, COUNT(*) AS n FROM devolucoes d JOIN pedidos p ON p.id = d.pedido_id GROUP BY p.cliente_id HAVING COUNT(*) > 2',
             find=[321, 6], max_rows=2, ok='Cliente 321, seis devoluções. Recorde da loja.')],
          patch=p1, min_days=1, ambient='A Mel apelidou a cliente 321 de "a recordista".'),
        C('mo2', 'Vestido de festa',
          ('rose', 'O que ela devolve', 'Quero ver o que a 321 devolveu: produto e data, em ordem.'),
          'A cliente comprava vestido longo antes de cada festa e devolvia dois dias depois.',
          ('nanda', 'Ela usa e devolve. E se isso for uma ideia de negócio?'),
          [T('mo_h02', 'clue', 'rose', 2, 640, 'Sempre o mesmo',
             'Produtos que a cliente 321 devolveu: nome do produto, tamanho e data da devolução.',
             'SELECT pr.nome, pr.tamanho, d.em FROM devolucoes d JOIN pedidos p ON p.id = d.pedido_id JOIN produtos pr ON pr.id = d.produto_id WHERE p.cliente_id = 321',
             'Dois JOINs: devolucoes com pedidos (para o cliente) e com produtos (para o nome).', 'JOIN',
             'SELECT pr.nome, pr.tamanho, d.em FROM devolucoes d JOIN pedidos p ON p.id = d.pedido_id JOIN produtos pr ON pr.id = p.id WHERE p.cliente_id = 321',
             find=['Vestido longo floral'], max_rows=6, ok='Vestido longo, toda vez. Ela usa na festa e devolve!')],
          Q('nanda', 'Ela usa o vestido na festa e devolve. O que a gente faz?', [
              O('trava', 'Devolução só com etiqueta', 'Etiqueta presa e lacre. Simples e resolve.', set={'trava': True},
                aff={'rose': 3, 'henrique': 3}),
              O('aluguel', 'Criar aluguel de vestido de festa', 'Aluguel! O Gui vai amar fazer a campanha.', aff={'nanda': 5, 'gui': 4})]),
          min_days=2, ambient='O Gui já desenhou três versões de anúncio de vestido.'),
        [F('A', {'trava': True}, 'Etiqueta e lacre', 'Vestido agora vem com lacre. As devoluções caíram pela metade.', 'nanda'),
         F('B', {}, 'Veste Bem Festa', 'Nasceu o aluguel de vestidos. A cliente 321 virou a primeira assinante.', 'nanda')])


def banco():
    contas = [12, 57, 88, 140, 203, 266, 301, 377, 412, 480]
    tr = [(4810 + i, c, 'pix_enviado', 900.0 + i * 37.5, f'2026-12-{18 + i % 8} 03:{10 + i * 4:02d}:00', 9999)
          for i, c in enumerate(contas)]
    p1 = ins('transacoes', ['id', 'conta_id', 'tipo', 'valor', 'em', 'contraparte_id'], tr)
    return mini('Pix de madrugada', 'albuquerque',
        C('bc1', 'Três da manhã',
          ('bruna', 'Pix de madrugada', 'O modelo de risco apitou com pix entre 2h e 4h da manhã. Qual destino recebe mais?'),
          'Dez contas mandaram pix de madrugada para o mesmo destino: a conta 9999, de fora do banco.',
          ('hiro', 'Destino 9999 não é conta nossa. Amanhã eu cruzo os clientes que mandaram.'),
          [T('bc_h01', 'clue', 'bruna', 2, 600, 'Destino da madrugada',
             "Pix enviados entre 02:00 e 04:00 (hora do campo em): contraparte_id e quantos, só quem recebeu mais de 3.",
             "SELECT contraparte_id, COUNT(*) AS n FROM transacoes WHERE tipo = 'pix_enviado' AND time(em) BETWEEN '02:00:00' AND '04:00:00' GROUP BY contraparte_id HAVING COUNT(*) > 3",
             "time(em) tira a hora. WHERE tipo = 'pix_enviado' AND time(em) BETWEEN '02:00:00' AND '04:00:00', GROUP BY contraparte_id, HAVING COUNT(*) > 3.",
             'HAVING',
             "SELECT contraparte_id, COUNT(*) AS n FROM transacoes WHERE tipo = 'pix_enviado' AND em BETWEEN '02:00:00' AND '04:00:00' GROUP BY contraparte_id HAVING COUNT(*) > 3",
             find=[9999, 10], max_rows=2, ok='Dez pix para o 9999. Golpe do falso suporte, certeza.')],
          patch=p1, min_days=1, ambient='O Dr. Albuquerque pediu um café duplo e fechou a porta.'),
        C('bc2', 'Quem caiu no golpe',
          ('hiro', 'As vítimas', 'Preciso dos clientes que mandaram para o 9999, com a ordem de cada pix no dia.'),
          'Os dez clientes caíram no golpe do falso suporte. O destino 9999 foi bloqueado.',
          ('albuquerque', 'Compliance agradece. Agora vem a parte difícil: o que dizer aos clientes.'),
          [T('bc_h02', 'clue', 'hiro', 3, 650, 'Clientes do 9999',
             'Clientes que mandaram pix para o 9999: nome, valor e a posição do valor (RANK, maior primeiro).',
             'SELECT cl.nome, t.valor, RANK() OVER (ORDER BY t.valor DESC) AS pos FROM transacoes t JOIN contas c ON c.id = t.conta_id JOIN clientes cl ON cl.id = c.cliente_id WHERE t.contraparte_id = 9999',
             'JOIN contas e clientes; WHERE t.contraparte_id = 9999; RANK() OVER (ORDER BY t.valor DESC).', 'RANK',
             'SELECT cl.nome, t.valor, RANK() OVER (ORDER BY t.valor DESC) AS pos FROM transacoes t JOIN contas c ON c.id = t.conta_id JOIN clientes cl ON cl.id = c.id WHERE t.contraparte_id = 9999',
             find=[calc('banco', [p1], 'SELECT cl.nome FROM contas c JOIN clientes cl ON cl.id = c.cliente_id WHERE c.id = 480')[0][0], 1237.5],
             max_rows=10, ok='Dez vítimas. A maior mandou mais de mil reais.')],
          Q('albuquerque', 'Ressarcir os clientes agora ou esperar a investigação?', [
              O('ressarcir', 'Ressarcir agora e avisar todos', 'Caro, mas é o certo. A Vânia vai aprovar.', set={'ressarciu': True},
                aff={'albuquerque': 4, 'vania': 3}),
              O('espera', 'Esperar a investigação', 'Prudente. Mas os clientes vão ligar.', aff={'bruna': 3})]),
          min_days=2, ambient='O Téo propôs um aviso no app: "o banco nunca liga pedindo pix".'),
        [F('A', {'ressarciu': True}, 'Cliente em primeiro lugar', 'O banco devolveu o dinheiro e ganhou dez clientes fiéis. O aviso no app virou padrão.', 'albuquerque'),
         F('B', {}, 'Investigação aberta', 'A polícia achou a quadrilha do 9999 em um mês. Os clientes receberam depois, mas receberam.', 'albuquerque')])


def hotel():
    res = [(5672 + i, 151, 1301 + i % 2, f'2026-12-{10 + i * 3:02d}', f'2026-12-{11 + i * 3:02d}', 'Balcão', 'cancelada', 0.0) for i in range(5)]
    cons = [(2368 + i, 5672 + i, 'bar', 680.0 + i * 40) for i in range(5)]
    p1 = (ins('quartos', ['id', 'hotel_id', 'numero', 'tipo', 'diaria'], [(151, 1, '1313', 'suíte', 0.0)]) + '\n' +
          ins('hospedes', ['id', 'nome', 'pais'], [(1301, 'Convidado Sem Nome', 'Brasil'), (1302, 'Convidado Sem Nome', 'Brasil')]) + '\n' +
          ins('reservas', ['id', 'quarto_id', 'hospede_id', 'checkin', 'checkout', 'canal', 'status', 'valor'], res) + '\n' +
          ins('consumo', ['id', 'reserva_id', 'item', 'valor'], cons))
    return mini('O quarto 1313', 'iolanda',
        C('ho1', 'Consumo de quem cancelou',
          ('gabi', 'Conta do bar', 'O bar do Jurerê lançou consumo em reserva cancelada. Isso não devia existir.'),
          'Cinco reservas canceladas tiveram consumo de bar, todas no quarto 151.',
          ('rui', 'Quarto 151? O Jurerê tem 14 quartos e eles vão do 101 ao 114. Amanhã eu olho isso.'),
          [T('ho_h01', 'clue', 'gabi', 2, 600, 'Bar de cancelada',
             "Reservas canceladas que têm consumo: id da reserva, quarto_id e total consumido.",
             "SELECT r.id, r.quarto_id, SUM(c.valor) AS total FROM reservas r JOIN consumo c ON c.reserva_id = r.id WHERE r.status = 'cancelada' GROUP BY r.id, r.quarto_id",
             "JOIN consumo c ON c.reserva_id = r.id, WHERE r.status = 'cancelada', GROUP BY r.id, r.quarto_id com SUM(c.valor).",
             'JOIN',
             "SELECT r.id, r.quarto_id, SUM(c.valor) AS total FROM reservas r JOIN consumo c ON c.reserva_id = r.quarto_id WHERE r.status = 'cancelada' GROUP BY r.id, r.quarto_id",
             find=[151], max_rows=5, ok='Tudo no quarto 151. Que quarto é esse?')],
          patch=p1, min_days=1, ambient='A Gabi disse que não existe quarto treze no Jurerê.'),
        C('ho2', 'Treze, treze',
          ('rui', 'Quarto 151', 'Me diz que quarto é o 151: hotel, número e diária. E o total do bar nele.'),
          'O quarto 1313 não existe: era o terraço, onde a equipe fazia festa e lançava tudo como reserva cancelada.',
          ('iolanda', 'Festa no terraço, por minha conta, sem eu saber. Agora eu decido.'),
          [T('ho_h02', 'clue', 'rui', 3, 650, 'Quarto que não existe',
             'Hotel, número e diária do quarto 151, com o total de consumo das reservas dele.',
             'SELECT h.nome, q.numero, q.diaria, SUM(c.valor) AS bar FROM quartos q JOIN hoteis h ON h.id = q.hotel_id JOIN reservas r ON r.quarto_id = q.id JOIN consumo c ON c.reserva_id = r.id WHERE q.id = 151 GROUP BY h.nome, q.numero, q.diaria',
             'Três JOINs: quartos com hoteis, reservas e consumo. WHERE q.id = 151 e SUM(c.valor).', 'JOIN',
             'SELECT h.nome, q.numero, q.diaria, SUM(c.valor) AS bar FROM quartos q JOIN hoteis h ON h.id = q.id JOIN reservas r ON r.quarto_id = q.id JOIN consumo c ON c.reserva_id = r.id WHERE q.id = 151 GROUP BY h.nome, q.numero, q.diaria',
             find=['1313', 3800], max_rows=1, ok='Quarto 1313, diária zero. É o terraço!')],
          Q('iolanda', 'O pessoal fazia festa no terraço e escondia a conta. O que eu faço?', [
              O('fecha', 'Fechar o quarto 1313 e cobrar', 'Fechado. E a conta vai para quem bebeu.', set={'fecha': True},
                aff={'iolanda': 3, 'gabi': 2}),
              O('festa', 'Transformar em festa oficial da equipe', 'Uma festa por mês, oficial. Quem diria.', aff={'nina': 4, 'rui': 4})]),
          min_days=2, ambient='Alguém trocou a placa do terraço por "1313".'),
        [F('A', {'fecha': True}, 'Terraço fechado', 'O quarto 1313 sumiu do sistema e a conta do bar foi para quem bebeu.', 'iolanda'),
         F('B', {}, 'Festa do 1313', 'Toda última sexta tem festa no terraço, agora oficial e no orçamento. Você é convidado de honra.', 'iolanda')])


def stream():
    us = [(701 + i, f'Usuário {701 + i}', 'Brasil', 'Básico', '2026-12-10', None) for i in range(40)]
    eps = calc('stream', [], 'SELECT id FROM episodios WHERE titulo_id = 12 ORDER BY id')
    ses = [(6917 + i, 701 + i % 40, eps[i % len(eps)][0], f'2026-12-{11 + i % 15:02d} 04:{i % 60:02d}:00', 50, 'TV')
           for i in range(240)]
    p1 = (ins('usuarios', ['id', 'nome', 'pais', 'plano', 'assinou_em', 'cancelou_em'], us) + '\n' +
          ins('sessoes', ['id', 'usuario_id', 'episodio_id', 'inicio', 'minutos_vistos', 'dispositivo'], ses))
    return mini('A série que ninguém vê', 'amanda',
        C('st1', 'Sucesso do nada',
          ('lucas', 'Ranking de dezembro', 'Uma série de terror de 2025 virou o maior sucesso de dezembro. Do nada.'),
          'Noite Sem Fim disparou em dezembro, com sessões sempre às 4 da manhã.',
          ('tati', 'Quatro da manhã, todo dia, na TV? Amanhã eu olho quem são esses usuários.'),
          [T('st_h01', 'clue', 'lucas', 2, 600, 'Top 3 de dezembro',
             "Minutos vistos por título em dezembro (inicio >= '2026-12-01'): nome do título e total, só os 3 maiores.",
             "SELECT t.nome, SUM(s.minutos_vistos) AS total FROM sessoes s JOIN episodios e ON e.id = s.episodio_id JOIN titulos t ON t.id = e.titulo_id WHERE s.inicio >= '2026-12-01' GROUP BY t.nome ORDER BY total DESC LIMIT 3",
             'sessoes → episodios → titulos com dois JOINs. GROUP BY t.nome, ORDER BY total DESC, LIMIT 3.', 'JOIN',
             "SELECT t.nome, SUM(s.minutos_vistos) AS total FROM sessoes s JOIN episodios e ON e.id = s.episodio_id JOIN titulos t ON t.id = e.titulo_id GROUP BY t.nome ORDER BY total DESC LIMIT 3",
             find=['Noite Sem Fim'], max_rows=3, ok='Noite Sem Fim em primeiro? Ninguém aqui nem lembrava dela.')],
          patch=p1, min_days=1, ambient='O Zé Bigode jura que Noite Sem Fim é uma obra-prima injustiçada.'),
        C('st2', 'Robôs de pijama',
          ('tati', 'Quem assiste', 'Quero saber quando assinaram os usuários que viram Noite Sem Fim de madrugada.'),
          'Quarenta contas criadas no mesmo dia assistiam Noite Sem Fim às 4h: robôs para inflar o ranking.',
          ('amanda', 'Robôs para subir a série. Alguém pagou por isso. Agora eu decido o que fazer.'),
          [T('st_h02', 'clue', 'tati', 3, 650, 'Assinaram juntos',
             "Dos usuários com sessão de Noite Sem Fim antes das 05:00, quantos assinaram em cada dia? Dia e quantidade, só dias com mais de 10.",
             "SELECT u.assinou_em, COUNT(DISTINCT u.id) AS n FROM sessoes s JOIN episodios e ON e.id = s.episodio_id JOIN titulos t ON t.id = e.titulo_id JOIN usuarios u ON u.id = s.usuario_id WHERE t.nome = 'Noite Sem Fim' AND time(s.inicio) < '05:00:00' GROUP BY u.assinou_em HAVING COUNT(DISTINCT u.id) > 10",
             "JOIN até usuarios, filtre t.nome = 'Noite Sem Fim' AND time(s.inicio) < '05:00:00', GROUP BY u.assinou_em e HAVING COUNT(DISTINCT u.id) > 10.",
             'HAVING',
             "SELECT u.assinou_em, COUNT(*) AS n FROM sessoes s JOIN episodios e ON e.id = s.episodio_id JOIN titulos t ON t.id = e.titulo_id JOIN usuarios u ON u.id = s.usuario_id WHERE t.nome = 'Noite Sem Fim' GROUP BY u.assinou_em HAVING COUNT(*) > 10",
             find=['2026-12-10', 40], max_rows=2, ok='Quarenta contas no mesmo dia. São robôs.')],
          Q('amanda', 'Robôs inflaram a série. O que eu faço?', [
              O('apaga', 'Apagar as visualizações falsas', 'Apagadas. O ranking volta a ser de verdade.', set={'apaga': True},
                aff={'amanda': 3, 'tati': 4}),
              O('cobra', 'Cobrar a produtora que pagou os robôs', 'Multa no contrato. A Olga vai sorrir.', aff={'olga': 6})]),
          min_days=2, ambient='A Cris bloqueou acessos de TV às 4h vindos do mesmo lugar.'),
        [F('A', {'apaga': True}, 'Ranking limpo', 'O ranking ganhou filtro de robô e Noite Sem Fim voltou para o fundo do catálogo.', 'amanda'),
         F('B', {}, 'Multa da produtora', 'A produtora pagou multa e o dinheiro virou uma série nova. O Zé Bigode está feliz.', 'amanda')])


STORIES = {
    'padaria': padaria,
    'loja': loja,
    'atlas': atlas,
    'oficina': oficina,
    'petshop': petshop,
    'burger': burger,
    'academia': academia,
    'idiomas': idiomas,
    'moda': moda,
    'banco': banco,
    'hotel': hotel,
    'stream': stream,
}
