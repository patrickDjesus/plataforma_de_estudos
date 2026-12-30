"""Fala Fácil Idiomas: escola de idiomas em Campinas (média, níveis 1–3)."""
import random, datetime as dt
from valida import inserts, pessoa, Pedidos

META = dict(
    id='idiomas', name='Fala Fácil Idiomas', size='media', ramo='Escola de idiomas',
    pitch='Escola de idiomas em Campinas com 5 línguas e muita turma. A coordenação quer saber quem está faltando, quem está indo mal e qual turma lotou.',
    learn='GROUP BY, HAVING, JOIN, LEFT JOIN, datas, CASE, LAG, AVG OVER, RANK, subconsulta',
    pay=165, per_day=6, base_lvl=1, max_lvl=3, today='2026-12-30', color='#6366f1', color2='#3730a3',
    boss='otavio', help='',
    people=[
        dict(id='otavio', name='Otávio', role='Dono da escola', look='x22', trait='ansioso', likes='cafe', floor=4),
        dict(id='jenny', name='Teacher Jenny', role='Coordenadora pedagógica', look='x19', trait='mentor', likes='cha', floor=1),
        dict(id='ramon', name='Prof. Ramón', role='Professor de espanhol', look='x20', trait='piadista', likes='cafe', floor=1),
        dict(id='sueli', name='Sueli', role='Secretária', look='x21', trait='fofoqueiro', likes='doce', floor=0),
        dict(id='lia', name='Lia', role='Estagiária de dados', look='x23', trait='cafeinado', likes='livro', floor=2),
    ],
    floors=[dict(name='Recepção', kind='frente'), dict(name='Salas de aula', kind='reuniao'), dict(name='Dados', kind='dados'),
            dict(name='Copa', kind='copa'), dict(name='Diretoria', kind='diretoria')],
    player_floor=2,
)

PROFS = [(1, 'Jenny Lopes', 'Inglês'), (2, 'Marcos Andrade', 'Inglês'), (3, 'Kate Moura', 'Inglês'), (4, 'Paulo Reis', 'Inglês'),
         (5, 'Ramón Díaz', 'Espanhol'), (6, 'Lucía Pérez', 'Espanhol'), (7, 'Claire Dubois', 'Francês'),
         (8, 'Hans Becker', 'Alemão'), (9, 'Giulia Bianchi', 'Italiano')]
DIAS = ['segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado']
NIVEIS = ['Básico 1', 'Básico 2', 'Intermediário', 'Avançado']
CIDADES = ['Campinas'] * 6 + ['Valinhos', 'Vinhedo', 'Sumaré', 'Hortolândia', 'Paulínia']


def build():
    r = random.Random(5205)
    sql = ['''CREATE TABLE professores (id INTEGER PRIMARY KEY, nome TEXT, idioma TEXT);
CREATE TABLE turmas (id INTEGER PRIMARY KEY, idioma TEXT, nivel TEXT, professor_id INTEGER, dia_semana TEXT, hora TEXT);
CREATE TABLE alunos (id INTEGER PRIMARY KEY, nome TEXT, cidade TEXT, nascimento TEXT);
CREATE TABLE matriculas (id INTEGER PRIMARY KEY, aluno_id INTEGER, turma_id INTEGER, inicio TEXT, status TEXT, nota1 REAL, nota2 REAL);
CREATE TABLE presencas (aluno_id INTEGER, turma_id INTEGER, data TEXT, presente INTEGER);''']
    sql.append(inserts('professores', ['id', 'nome', 'idioma'], PROFS))
    turmas = []
    tid = 1
    horas = ['07:30', '09:00', '14:00', '17:00', '18:30', '19:00', '20:30']
    for d in DIAS[:4]:  # inglês todo dia útil
        for _ in range(2):
            turmas.append([tid, 'Inglês', r.choice(NIVEIS), r.choice([1, 2, 3, 4]), d, r.choice(horas)]); tid += 1
    for idi, profs, n in [('Inglês', [1, 2, 3, 4], 4), ('Espanhol', [5, 6], 5), ('Francês', [7], 3), ('Alemão', [8], 2), ('Italiano', [9], 2)]:
        for _ in range(n):
            turmas.append([tid, idi, r.choice(NIVEIS), r.choice(profs), r.choice(DIAS), r.choice(horas)]); tid += 1
    turmas[20][3] = 2   # turma de Alemão com professor de Inglês (erro de cadastro)
    turmas[11][3] = 7   # turma de Inglês com a professora de Francês
    sql.append(inserts('turmas', ['id', 'idioma', 'nivel', 'professor_id', 'dia_semana', 'hora'], turmas))
    usados = set()
    alunos = [(i, pessoa(r, usados), r.choice(CIDADES), (dt.date(1965, 1, 1) + dt.timedelta(days=r.randint(0, 15000))).isoformat()) for i in range(1, 271)]
    sql.append(inserts('alunos', ['id', 'nome', 'cidade', 'nascimento'], alunos))
    sem = set(r.sample(range(1, 271), 11))
    popular = {1, 3, 9, 14}
    mats, pres = [], []
    mid = 1
    wd = {d: i for i, d in enumerate(DIAS)}
    faltoes = set(r.sample(range(1, 271), 14))
    for a in alunos:
        if a[0] in sem:
            continue
        for t in r.sample(turmas, r.choices([1, 2], weights=[75, 25])[0]):
            if t[0] not in popular and r.random() < .35:
                t = turmas[r.choice(list(popular)) - 1]
            if any(m[1] == a[0] and m[2] == t[0] for m in mats):
                continue
            ini = dt.date(2026, 2, 2) + dt.timedelta(days=r.randint(0, 180))
            st = r.choices(['ativa', 'trancada', 'cancelada'], weights=[74, 8, 18])[0]
            bom = r.gauss(7.0, 1.6)
            n1 = round(min(10, max(0, bom + r.gauss(0, .8))), 1)
            n2 = None if st != 'ativa' or r.random() < .2 else round(min(10, max(0, bom + r.gauss(.4, 1.1))), 1)
            mats.append((mid, a[0], t[0], ini.isoformat(), st, n1, n2)); mid += 1
            if st != 'ativa':
                continue
            d = dt.date(2026, 8, 3)
            while d.weekday() != wd[t[4]]:
                d += dt.timedelta(days=1)
            pf = .45 if a[0] in faltoes else .1
            while d <= dt.date(2026, 12, 12):
                pres.append((a[0], t[0], d.isoformat(), 0 if r.random() < pf else 1))
                d += dt.timedelta(days=7)
    sql.append(inserts('matriculas', ['id', 'aluno_id', 'turma_id', 'inicio', 'status', 'nota1', 'nota2'], mats))
    sql.append(inserts('presencas', ['aluno_id', 'turma_id', 'data', 'presente'], pres))

    T = Pedidos()
    T.t('ff01', 1, 'sueli', 'Inglês no dia', 'Uma mãe quer pôr o filho no inglês na {dia}. Quais turmas de Inglês tem nesse dia? Id da turma, nível e hora, da mais cedo pra mais tarde.',
        "SELECT id, nivel, hora FROM turmas WHERE idioma = 'Inglês' AND dia_semana = '{dia}' ORDER BY hora",
        "Duas condições com AND: idioma = 'Inglês' AND dia_semana = '...'. Os dias estão em minúsculas no banco.", concept='WHERE',
        params={'dia': ['segunda', 'terça', 'quarta', 'quinta']})
    T.t('ff02', 1, 'jenny', 'Nosso time', 'Hello! Para o site novo: nome e idioma de cada professor, em ordem de idioma e, dentro do idioma, por nome.',
        'SELECT nome, idioma FROM professores ORDER BY idioma, nome',
        'ORDER BY idioma, nome: a segunda coluna desempata a primeira.', concept='ORDER BY')
    T.t('ff03', 1, 'otavio', 'Matrículas ativas', 'Quantas matrículas estão com status "ativa"? Só o número. O banco vai me perguntar.',
        "SELECT COUNT(*) FROM matriculas WHERE status = 'ativa'",
        "COUNT(*) com WHERE status = 'ativa'.", concept='COUNT')
    T.t('ff04', 1, 'sueli', 'Vizinhos', 'Vou mandar o folheto do ônibus fretado pra quem mora em Valinhos, Vinhedo ou Sumaré. Nome e cidade desses alunos.',
        "SELECT nome, cidade FROM alunos WHERE cidade IN ('Valinhos', 'Vinhedo', 'Sumaré')",
        "WHERE cidade IN ('Valinhos', 'Vinhedo', 'Sumaré').", concept='IN')
    T.t('ff05', 1, 'otavio', 'Que línguas', 'Quais idiomas a escola tem em turma hoje? Cada um uma vez.',
        'SELECT DISTINCT idioma FROM turmas',
        'SELECT DISTINCT idioma FROM turmas.', concept='DISTINCT')
    T.t('ff06', 1, 'sueli', 'Turmas da noite', 'Muita gente quer estudar depois do trabalho. Quais turmas começam às 18:00 ou mais tarde? Id, idioma e hora, da mais cedo pra mais tarde.',
        "SELECT id, idioma, hora FROM turmas WHERE hora >= '18:00' ORDER BY hora",
        "Hora com 2 dígitos ('18:30') pode ser comparada como texto: hora >= '18:00'.", concept='WHERE')
    T.t('ff07', 1, 'lia', 'Cadê as Anas', 'Quero achar as alunas cujo nome começa com "Ana" (Ana Silva, Ana Souza...). Fiz assim e veio vazio! Só o nome.',
        "SELECT nome FROM alunos WHERE nome LIKE 'Ana%'",
        "LIKE sem % é igual a =. Para \"começa com\", ponha o % no fim: 'Ana%'.", concept='LIKE', kind='fix',
        given="SELECT nome FROM alunos WHERE nome LIKE 'Ana'")
    T.t('ff08', 1, 'jenny', 'Prova 2', 'Quantas matrículas existem e quantas já têm nota da prova 2? Duas colunas: total e com nota2.',
        'SELECT COUNT(*), COUNT(nota2) FROM matriculas',
        'COUNT(nota2) pula as linhas em que nota2 é NULL.', concept='COUNT')
    T.t('ff09', 2, 'jenny', 'Frequência por turma', 'Qual a frequência de cada turma? Id da turma e % de presença (1 casa), da menor pra maior. presente é 1 ou 0.',
        'SELECT turma_id, ROUND(100.0 * AVG(presente), 1) AS pct FROM presencas GROUP BY turma_id ORDER BY pct',
        'A média de uma coluna 0/1 já é a proporção: 100.0 * AVG(presente).', concept='AVG')
    T.t('ff10', 2, 'jenny', 'Precisa de reforço', 'Quais alunos têm média da prova 1 abaixo de 6 (considerando todas as matrículas dele)? Nome e média com 1 casa.',
        'SELECT a.nome, ROUND(AVG(m.nota1), 1) FROM matriculas m JOIN alunos a ON a.id = m.aluno_id GROUP BY a.id, a.nome HAVING AVG(m.nota1) < 6',
        'GROUP BY aluno e HAVING AVG(m.nota1) < 6 (filtro do grupo vai no HAVING).', concept='HAVING')
    T.t('ff11', 2, 'otavio', 'Turma lotada', 'Quais turmas têm mais de 12 matrículas ativas? Id da turma e quantidade, da mais cheia pra menos. Talvez eu abra outra.',
        "SELECT turma_id, COUNT(*) AS n FROM matriculas WHERE status = 'ativa' GROUP BY turma_id HAVING COUNT(*) > 12 ORDER BY n DESC",
        "WHERE status = 'ativa', GROUP BY turma_id, HAVING COUNT(*) > 12.", concept='HAVING')
    T.t('ff12', 2, 'ramon', 'Mis clases', '¡Hola! Quais são as turmas de {idioma}? Id, nível, dia da semana e o nome do professor.',
        "SELECT t.id, t.nivel, t.dia_semana, p.nome FROM turmas t JOIN professores p ON p.id = t.professor_id WHERE t.idioma = '{idioma}'",
        'JOIN professores p ON p.id = t.professor_id para trazer o nome.', concept='JOIN',
        params={'idioma': ['Espanhol', 'Francês', 'Italiano', 'Alemão']})
    T.t('ff13', 2, 'sueli', 'Cadastrou e não veio', 'Tem aluno cadastrado sem nenhuma matrícula. Nome e cidade deles, que eu vou ligar oferecendo aula grátis.',
        'SELECT a.nome, a.cidade FROM alunos a LEFT JOIN matriculas m ON m.aluno_id = a.id WHERE m.id IS NULL',
        'LEFT JOIN matriculas e WHERE m.id IS NULL.', concept='LEFT JOIN')
    T.t('ff14', 2, 'sueli', 'Bolo do mês', 'Quem faz aniversário em janeiro? Nome e data de nascimento. Bolo na copa!',
        "SELECT nome, nascimento FROM alunos WHERE strftime('%m', nascimento) = '01'",
        "strftime('%m', nascimento) = '01'.", concept='strftime')
    T.t('ff15', 2, 'lia', 'Frequência sem vírgula', 'Calculei a % de presença por turma e veio tudo número inteiro, meio errado. Quero id da turma e a % com 1 casa.',
        'SELECT turma_id, ROUND(SUM(presente) * 100.0 / COUNT(*), 1) FROM presencas GROUP BY turma_id',
        'Inteiro dividido por inteiro dá inteiro no SQLite (corta a parte decimal). Use 100.0 no lugar de 100.', concept='tipos', kind='fix',
        given='SELECT turma_id, SUM(presente) * 100 / COUNT(*) FROM presencas GROUP BY turma_id')
    T.t('ff16', 2, 'otavio', 'Dia mais cheio', 'Quantas turmas temos em cada dia da semana? Dia e quantidade, do dia com mais turmas pro com menos.',
        'SELECT dia_semana, COUNT(*) AS n FROM turmas GROUP BY dia_semana ORDER BY n DESC',
        'GROUP BY dia_semana, ORDER BY a contagem DESC.', concept='GROUP BY')
    T.t('ff17', 3, 'jenny', 'Quem mais evoluiu', 'Os 5 que mais subiram da prova 1 pra prova 2 (nota2 − nota1, só quem tem nota2): nome do aluno, id da turma e a diferença (1 casa), da maior pra menor; empate, por nome.',
        'SELECT a.nome, m.turma_id, ROUND(m.nota2 - m.nota1, 1) AS evol FROM matriculas m JOIN alunos a ON a.id = m.aluno_id WHERE m.nota2 IS NOT NULL ORDER BY evol DESC, a.nome LIMIT 5',
        'Conta no SELECT (m.nota2 - m.nota1), ORDER BY ela DESC e o nome, LIMIT 5.', concept='ORDER BY')
    T.t('ff18', 3, 'jenny', 'Três faltas seguidas', 'Regra da escola: 3 faltas seguidas na mesma turma, a coordenação liga. Quem já fez isso? Nome do aluno e id da turma (cada par uma vez).',
        'WITH x AS (SELECT aluno_id, turma_id, presente, LAG(presente, 1) OVER (PARTITION BY aluno_id, turma_id ORDER BY data) AS p1, LAG(presente, 2) OVER (PARTITION BY aluno_id, turma_id ORDER BY data) AS p2 FROM presencas) SELECT DISTINCT a.nome, x.turma_id FROM x JOIN alunos a ON a.id = x.aluno_id WHERE x.presente = 0 AND x.p1 = 0 AND x.p2 = 0',
        'LAG(presente, 1) e LAG(presente, 2) OVER (PARTITION BY aluno_id, turma_id ORDER BY data) trazem as 2 aulas anteriores. Três zeros = 3 faltas seguidas.', concept='LAG')
    T.t('ff19', 3, 'ramon', 'Comparado com a turma', 'Para a turma {turma}: nome de cada aluno, nota da prova 1 e a média da prova 1 da turma toda (2 casas) na mesma linha.',
        'SELECT a.nome, m.nota1, ROUND(AVG(m.nota1) OVER (PARTITION BY m.turma_id), 2) FROM matriculas m JOIN alunos a ON a.id = m.aluno_id WHERE m.turma_id = {turma}',
        'AVG(m.nota1) OVER (PARTITION BY m.turma_id) calcula a média do grupo sem juntar as linhas.', concept='AVG OVER',
        params={'turma': [1, 3, 9, 14]})
    T.t('ff20', 3, 'otavio', 'Professor trocado', 'Acho que tem turma cadastrada com professor de outro idioma. Id da turma, idioma da turma, nome do professor e o idioma dele.',
        'SELECT t.id, t.idioma, p.nome, p.idioma FROM turmas t JOIN professores p ON p.id = t.professor_id WHERE t.idioma <> p.idioma',
        'JOIN professores e compare t.idioma <> p.idioma.', concept='JOIN')
    T.t('ff21', 3, 'jenny', 'Ranking de professores', 'Ranking dos professores pela média da prova 2 dos alunos deles: nome, média (2 casas) e posição com RANK, do 1º ao último.',
        'SELECT p.nome, ROUND(AVG(m.nota2), 2) AS media, RANK() OVER (ORDER BY AVG(m.nota2) DESC) AS pos FROM matriculas m JOIN turmas t ON t.id = m.turma_id JOIN professores p ON p.id = t.professor_id WHERE m.nota2 IS NOT NULL GROUP BY p.id, p.nome ORDER BY pos',
        'matriculas → turmas → professores, GROUP BY professor, RANK() OVER (ORDER BY AVG(m.nota2) DESC).', concept='RANK')
    T.t('ff22', 3, 'lia', 'Os craques', 'Quais matrículas têm nota da prova 1 pelo menos 2 pontos acima da média geral da prova 1? Nome do aluno, id da turma e nota1.',
        'SELECT a.nome, m.turma_id, m.nota1 FROM matriculas m JOIN alunos a ON a.id = m.aluno_id WHERE m.nota1 >= (SELECT AVG(nota1) FROM matriculas) + 2',
        'Média geral numa subconsulta: m.nota1 >= (SELECT AVG(nota1) FROM matriculas) + 2.', concept='subconsulta')
    T.t('ff23', 3, 'otavio', 'Idioma que perde aluno', 'Para cada idioma: % das matrículas que foram canceladas (status "cancelada", 1 casa), da maior pra menor.',
        "SELECT t.idioma, ROUND(100.0 * SUM(CASE WHEN m.status = 'cancelada' THEN 1 ELSE 0 END) / COUNT(*), 1) AS pct FROM matriculas m JOIN turmas t ON t.id = m.turma_id GROUP BY t.idioma ORDER BY pct DESC",
        "SUM(CASE WHEN status = 'cancelada' THEN 1 ELSE 0 END) * 100.0 / COUNT(*).", concept='CASE')
    return '\n'.join(sql), list(T), META
