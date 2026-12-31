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


STORIES = {
    'padaria': padaria,
    'loja': loja,
    'atlas': atlas,
}
