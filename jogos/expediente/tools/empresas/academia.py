"""Academia Shape Total: rede com 4 unidades em Goiânia (média, níveis 1–3)."""
import random, datetime as dt
from valida import inserts, pessoa, Pedidos

META = dict(
    id='academia', name='Academia Shape Total', size='media', ramo='Rede de academias',
    pitch='Rede de academias em Goiânia com 4 unidades. Matrícula, check-in na catraca e personal: tem número pra todo lado e muita gente sumindo depois de janeiro.',
    learn='GROUP BY, JOIN, LEFT JOIN, HAVING, datas, CASE, subconsulta, RANK',
    pay=150, per_day=6, base_lvl=1, max_lvl=3, today='2026-12-30', color='#22c55e', color2='#15803d',
    boss='marcela', help='',
    people=[
        dict(id='marcela', name='Marcela', role='Gerente regional', look='x15', trait='perfeccionista', likes='cha', floor=4),
        dict(id='paty', name='Paty', role='Recepção', look='x17', trait='fofoqueiro', likes='doce', floor=0),
        dict(id='dudu', name='Dudu', role='Personal trainer', look='x14', trait='festeiro', likes='salgado', floor=1),
        dict(id='osvaldo', name='Sr. Osvaldo', role='Financeiro', look='x16', trait='ansioso', likes='cafe', floor=2),
        dict(id='iago', name='Iago', role='Analista júnior', look='x18', trait='cafeinado', likes='cafe', floor=3),
    ],
    floors=[dict(name='Recepção', kind='frente'), dict(name='Musculação', kind='oficina'), dict(name='Financeiro', kind='escritorio'),
            dict(name='Dados', kind='dados'), dict(name='Diretoria', kind='diretoria')],
    player_floor=3,
)

UNIDADES = [(1, 'Shape Total Bueno', 'Setor Bueno'), (2, 'Shape Total Marista', 'Setor Marista'),
            (3, 'Shape Total Oeste', 'Setor Oeste'), (4, 'Shape Total Jardim Goiás', 'Jardim Goiás')]
PLANOS = [(1, 'Mensal', 149.9), (2, 'Trimestral', 129.9), (3, 'Semestral', 119.9), (4, 'Anual', 99.9), (5, 'Black', 189.9)]
PERSONAIS = {1: ['Dudu', 'Carol'], 2: ['Renan', 'Bia Fontes'], 3: ['Juca'], 4: ['Tati Reis']}


def build():
    r = random.Random(5104)
    sql = ['''CREATE TABLE unidades (id INTEGER PRIMARY KEY, nome TEXT, bairro TEXT);
CREATE TABLE planos (id INTEGER PRIMARY KEY, nome TEXT, mensalidade REAL);
CREATE TABLE alunos (id INTEGER PRIMARY KEY, nome TEXT, unidade_id INTEGER, plano_id INTEGER, entrou_em TEXT, saiu_em TEXT);
CREATE TABLE checkins (id INTEGER PRIMARY KEY, aluno_id INTEGER, unidade_id INTEGER, em TEXT);
CREATE TABLE aulas (id INTEGER PRIMARY KEY, personal TEXT, aluno_id INTEGER, data TEXT, valor REAL);''']
    sql.append(inserts('unidades', ['id', 'nome', 'bairro'], UNIDADES))
    sql.append(inserts('planos', ['id', 'nome', 'mensalidade'], PLANOS))
    hoje = dt.date(2026, 12, 30)
    usados = set()
    alunos = []
    for i in range(1, 431):
        u = r.choices([1, 2, 3, 4], weights=[35, 30, 25, 10])[0]
        if u == 4:  # unidade nova, abriu em novembro
            ent = dt.date(2026, 11, 1) + dt.timedelta(days=r.randint(0, 55))
        else:
            ent = dt.date(2025, 1, 2) + dt.timedelta(days=int(r.triangular(0, 720, 380)))
        plano = r.choices([1, 2, 3, 4, 5], weights=[35, 15, 15, 25, 10])[0]
        saiu = None
        chance = {1: .45, 2: .3, 3: .25, 4: .12, 5: .2}[plano]
        if u != 4 and r.random() < chance:
            s = ent + dt.timedelta(days=r.randint(25, 400))
            if s < hoje:
                saiu = s
        alunos.append((i, pessoa(r, usados), u, plano, ent.isoformat(), saiu.isoformat() if saiu else None))
    sql.append(inserts('alunos', ['id', 'nome', 'unidade_id', 'plano_id', 'entrou_em', 'saiu_em'], alunos))
    chk = []
    cid = 1
    ini = dt.date(2026, 10, 1)
    for a in alunos:
        ent = dt.date.fromisoformat(a[4])
        fim = dt.date.fromisoformat(a[5]) if a[5] else dt.date(2026, 12, 29)
        freq = r.choice([0.05, 0.15, 0.3, 0.45, 0.6])
        sumiu = a[5] is None and r.random() < .12  # ativo que parou de ir
        if sumiu:
            fim = min(fim, dt.date(2026, 11, 20))
        viajante = r.random() < .08
        d = max(ini, ent)
        while d <= fim:
            if r.random() < freq:
                h = r.choices([6, 7, 8, 12, 17, 18, 19, 20, 21], weights=[8, 7, 3, 3, 4, 9, 10, 6, 2])[0]
                un = r.choice([1, 2, 3]) if viajante and r.random() < .3 and a[2] != 4 else a[2]
                chk.append((cid, a[0], un, f'{d.isoformat()} {h:02d}:{r.randint(0, 59):02d}'))
                cid += 1
            d += dt.timedelta(days=1)
    sql.append(inserts('checkins', ['id', 'aluno_id', 'unidade_id', 'em'], chk))
    aulas = []
    ativos = [a for a in alunos if a[5] is None]
    clientes_pt = r.sample(ativos, 60)
    for i in range(1, 361):
        a = r.choice(clientes_pt)
        pt = r.choice(PERSONAIS[a[2]])
        d = max(dt.date.fromisoformat(a[4]), dt.date(2026, 9, 1)) + dt.timedelta(days=r.randint(0, 100))
        if d > dt.date(2026, 12, 29):
            d = dt.date(2026, 12, 29) - dt.timedelta(days=r.randint(0, 20))
        aulas.append((i, pt, a[0], d.isoformat(), r.choice([80.0, 90.0, 100.0, 120.0])))
    sql.append(inserts('aulas', ['id', 'personal', 'aluno_id', 'data', 'valor'], aulas))

    T = Pedidos()
    T.t('ac01', 1, 'paty', 'Tabela de planos', 'Gente, vou atualizar o cartaz da recepção. Nome e mensalidade de cada plano, do mais caro pro mais barato.',
        'SELECT nome, mensalidade FROM planos ORDER BY mensalidade DESC',
        'ORDER BY mensalidade DESC.', concept='ORDER BY')
    T.t('ac02', 1, 'marcela', 'Quantos estão ativos', 'Quantos alunos estão ativos hoje? Ativo é quem não tem data de saída (saiu_em vazio).',
        'SELECT COUNT(*) FROM alunos WHERE saiu_em IS NULL',
        'Vazio é NULL: WHERE saiu_em IS NULL.', concept='IS NULL')
    T.t('ac03', 1, 'osvaldo', 'Quem saiu em dezembro', 'Preciso cancelar a cobrança de quem saiu em dezembro de 2026. Nome e data de saída.',
        "SELECT nome, saiu_em FROM alunos WHERE saiu_em BETWEEN '2026-12-01' AND '2026-12-31'",
        "BETWEEN '2026-12-01' AND '2026-12-31' na coluna saiu_em.", concept='BETWEEN')
    T.t('ac04', 1, 'paty', 'Catraca girando', 'Quantos check-ins a catraca registrou no dia {dia} (todas as unidades)? A coluna em tem data e hora.',
        "SELECT COUNT(*) FROM checkins WHERE date(em) = '{dia}'",
        "date(em) tira só a data de '2026-12-01 18:30'. (LIKE '2026-12-01%' também funciona.)", concept='datas',
        params={'dia': ['2026-12-01', '2026-12-08', '2026-12-15', '2026-11-23']})
    T.t('ac05', 1, 'dudu', 'Time de personal', 'Fala, monstro! Quais personais já deram aula aqui? Cada nome uma vez. Quero montar o grupo do churrasco.',
        'SELECT DISTINCT personal FROM aulas',
        'SELECT DISTINCT personal FROM aulas.', concept='DISTINCT')
    T.t('ac06', 1, 'marcela', 'Os veteranos', 'Quero homenagear os 10 alunos ativos mais antigos. Nome e data de entrada, do mais antigo pro mais novo; empate na data, por nome.',
        'SELECT nome, entrou_em FROM alunos WHERE saiu_em IS NULL ORDER BY entrou_em, nome LIMIT 10',
        'WHERE saiu_em IS NULL, ORDER BY entrou_em, nome e LIMIT 10.', concept='LIMIT')
    T.t('ac07', 1, 'iago', 'Veio todo mundo', 'Tentei pegar quem entrou em 2026 e veio aluno de 2025 junto! Nome e data de entrada. O que tem de errado?',
        "SELECT nome, entrou_em FROM alunos WHERE entrou_em >= '2026-01-01'",
        "Data é texto e texto compara letra por letra: '2025-03-05' > '2025' é verdade. Compare com a data inteira: entrou_em >= '2026-01-01'.", concept='datas', kind='fix',
        given="SELECT nome, entrou_em FROM alunos WHERE entrou_em > '2025'")
    T.t('ac08', 1, 'osvaldo', 'Entrou e saiu', 'Quantos alunos já passaram pela rede e quantos já cancelaram (têm saiu_em)? Duas colunas: total e cancelados.',
        'SELECT COUNT(*), COUNT(saiu_em) FROM alunos',
        'COUNT(*) conta todo mundo; COUNT(saiu_em) só conta quem tem data de saída.', concept='COUNT')
    T.t('ac09', 2, 'marcela', 'Alunos por unidade', 'Quantos alunos ativos tem em cada unidade? Nome da unidade e quantidade.',
        'SELECT u.nome, COUNT(*) FROM alunos a JOIN unidades u ON u.id = a.unidade_id WHERE a.saiu_em IS NULL GROUP BY u.id, u.nome',
        'JOIN unidades para ter o nome, WHERE saiu_em IS NULL e GROUP BY unidade.', concept='JOIN')
    T.t('ac10', 2, 'osvaldo', 'Receita recorrente', 'Quanto entra por mês em cada unidade se todos os ativos pagarem? Unidade e soma das mensalidades (2 casas), da maior pra menor.',
        'SELECT u.nome, ROUND(SUM(p.mensalidade), 2) AS total FROM alunos a JOIN planos p ON p.id = a.plano_id JOIN unidades u ON u.id = a.unidade_id WHERE a.saiu_em IS NULL GROUP BY u.id, u.nome ORDER BY total DESC',
        'Dois JOINs (planos para a mensalidade, unidades para o nome), só ativos, SUM por unidade.', concept='JOIN')
    T.t('ac11', 2, 'dudu', 'Hora do pico', 'Quais são as 3 horas do dia com mais check-in? Hora (como o strftime devolve, ex. "18") e quantidade, da mais cheia pra menos.',
        "SELECT strftime('%H', em) AS hora, COUNT(*) AS n FROM checkins GROUP BY hora ORDER BY n DESC LIMIT 3",
        "strftime('%H', em) tira a hora. GROUP BY, ORDER BY a contagem DESC e LIMIT 3.", concept='strftime')
    T.t('ac12', 2, 'osvaldo', 'Personal que mais fatura', 'Quanto cada personal faturou em aulas no 4º trimestre (2026-10-01 a 2026-12-31)? Personal e total (2 casas), do maior pro menor.',
        "SELECT personal, ROUND(SUM(valor), 2) AS total FROM aulas WHERE data BETWEEN '2026-10-01' AND '2026-12-31' GROUP BY personal ORDER BY total DESC",
        'WHERE na data, GROUP BY personal, SUM(valor).', concept='GROUP BY')
    T.t('ac13', 2, 'dudu', 'Os viciados em treino', 'Quem fez 3 ou mais aulas de personal em dezembro de 2026? Nome do aluno e quantas aulas, de quem fez mais pra quem fez menos.',
        "SELECT a.nome, COUNT(*) AS n FROM aulas au JOIN alunos a ON a.id = au.aluno_id WHERE au.data BETWEEN '2026-12-01' AND '2026-12-31' GROUP BY a.id, a.nome HAVING COUNT(*) >= 3 ORDER BY n DESC",
        'JOIN alunos, filtre dezembro, GROUP BY aluno e HAVING COUNT(*) >= 3.', concept='HAVING')
    T.t('ac14', 2, 'paty', 'Dia mais cheio', 'Qual dia da semana lota mais? Dia da semana como o strftime(\'%w\') devolve (0 = domingo ... 6 = sábado) e quantidade de check-ins, em ordem de dia (0 a 6).',
        "SELECT strftime('%w', em) AS dia, COUNT(*) FROM checkins GROUP BY dia ORDER BY dia",
        "strftime('%w', em) dá o dia da semana de 0 a 6.", concept='strftime')
    T.t('ac15', 2, 'iago', 'Unidade com 1 fantasma', 'Quero TODAS as unidades com quantos alunos saíram em dezembro de 2026. Unidade que não perdeu ninguém aparece com 1! Unidade e quantidade.',
        "SELECT u.nome, COUNT(a.id) FROM unidades u LEFT JOIN alunos a ON a.unidade_id = u.id AND a.saiu_em BETWEEN '2026-12-01' AND '2026-12-31' GROUP BY u.id, u.nome",
        'Com LEFT JOIN, a unidade sem aluno vem numa linha com NULL. COUNT(*) conta essa linha; COUNT(a.id) não.', concept='LEFT JOIN', kind='fix',
        given="SELECT u.nome, COUNT(*) FROM unidades u LEFT JOIN alunos a ON a.unidade_id = u.id AND a.saiu_em BETWEEN '2026-12-01' AND '2026-12-31' GROUP BY u.id, u.nome")
    T.t('ac16', 2, 'osvaldo', 'Ticket da unidade', 'Qual a mensalidade média dos alunos ativos em cada unidade? Unidade e média com 2 casas.',
        'SELECT u.nome, ROUND(AVG(p.mensalidade), 2) FROM alunos a JOIN planos p ON p.id = a.plano_id JOIN unidades u ON u.id = a.unidade_id WHERE a.saiu_em IS NULL GROUP BY u.id, u.nome',
        'Igual à receita, só que com AVG no lugar de SUM.', concept='AVG')
    T.t('ac17', 3, 'marcela', 'Plano que espanta', 'Qual plano perde mais gente? Para cada plano, nome e % dos alunos que já cancelaram (1 casa), da maior % pra menor.',
        'SELECT p.nome, ROUND(100.0 * SUM(CASE WHEN a.saiu_em IS NOT NULL THEN 1 ELSE 0 END) / COUNT(*), 1) AS pct FROM alunos a JOIN planos p ON p.id = a.plano_id GROUP BY p.id, p.nome ORDER BY pct DESC',
        'SUM(CASE WHEN saiu_em IS NOT NULL THEN 1 ELSE 0 END) conta os cancelados; divida por COUNT(*) e use 100.0 para não virar divisão inteira.', concept='CASE')
    T.t('ac18', 3, 'paty', 'Rato de academia', 'Tem aluno que bate ponto em mais de uma unidade! Nome e em quantas unidades diferentes ele fez check-in, só quem foi em mais de uma; do maior pro menor e, no empate, por nome.',
        'SELECT a.nome, COUNT(DISTINCT c.unidade_id) AS n FROM checkins c JOIN alunos a ON a.id = c.aluno_id GROUP BY a.id, a.nome HAVING COUNT(DISTINCT c.unidade_id) > 1 ORDER BY n DESC, a.nome',
        'COUNT(DISTINCT c.unidade_id) por aluno e HAVING > 1.', concept='COUNT DISTINCT')
    T.t('ac19', 3, 'marcela', 'Pódio dos personais', 'Ranking dos personais pelo faturamento desde 2026-10-01: personal, total (2 casas) e posição com RANK, do 1º ao último.',
        "SELECT personal, ROUND(SUM(valor), 2) AS total, RANK() OVER (ORDER BY SUM(valor) DESC) AS pos FROM aulas WHERE data >= '2026-10-01' GROUP BY personal ORDER BY pos",
        'Depois do GROUP BY: RANK() OVER (ORDER BY SUM(valor) DESC).', concept='RANK')
    T.t('ac20', 3, 'marcela', 'Risco de cancelar', 'Quais alunos ativos não fazem check-in há 30 dias ou mais, ou seja, nenhum check-in desde 2026-11-30? Nome do aluno e nome da unidade. Vou mandar a Paty ligar.',
        "SELECT a.nome, u.nome FROM alunos a JOIN unidades u ON u.id = a.unidade_id WHERE a.saiu_em IS NULL AND NOT EXISTS (SELECT 1 FROM checkins c WHERE c.aluno_id = a.id AND c.em >= '2026-11-30')",
        "NOT EXISTS (SELECT 1 FROM checkins c WHERE c.aluno_id = a.id AND c.em >= '2026-11-30'). Quem nunca foi também entra.", concept='NOT EXISTS')
    T.t('ac21', 3, 'osvaldo', 'Turma de cada mês', 'Para quem entrou em 2026: mês de entrada (AAAA-MM), quantos entraram e a % que ainda está ativa (1 casa), em ordem de mês.',
        "SELECT strftime('%Y-%m', entrou_em) AS mes, COUNT(*), ROUND(100.0 * SUM(CASE WHEN saiu_em IS NULL THEN 1 ELSE 0 END) / COUNT(*), 1) FROM alunos WHERE entrou_em >= '2026-01-01' GROUP BY mes ORDER BY mes",
        "Agrupe por strftime('%Y-%m', entrou_em); a % é 100.0 * SUM(CASE ...) / COUNT(*).", concept='CASE')
    T.t('ac22', 3, 'iago', 'Acima da média', 'Quais alunos fizeram em dezembro (até hoje) pelo menos o dobro da média de check-ins de dezembro? A média é entre os alunos que foram pelo menos 1 vez no mês. Nome e check-ins, do maior pro menor.',
        "WITH c AS (SELECT aluno_id, COUNT(*) AS n FROM checkins WHERE em >= '2026-12-01' GROUP BY aluno_id) SELECT a.nome, c.n FROM c JOIN alunos a ON a.id = c.aluno_id WHERE c.n >= 2 * (SELECT AVG(n) FROM c) ORDER BY c.n DESC",
        'Faça uma CTE com os check-ins por aluno em dezembro; compare cada n com 2 * (SELECT AVG(n) FROM cte).', concept='subconsulta')
    T.t('ac23', 3, 'osvaldo', 'Planos premium', 'Quais planos têm mensalidade acima da média dos planos? Nome e mensalidade.',
        'SELECT nome, mensalidade FROM planos WHERE mensalidade > (SELECT AVG(mensalidade) FROM planos)',
        'A média vem de uma subconsulta: WHERE mensalidade > (SELECT AVG(mensalidade) FROM planos).', concept='subconsulta')
    return '\n'.join(sql), list(T), META
