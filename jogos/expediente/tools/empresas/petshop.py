"""Pet Shop Au Au Miau: banho, tosa e lojinha em Recife (pequena, níveis 1–2)."""
import random, datetime as dt
from valida import inserts, pessoa, Pedidos

META = dict(
    id='petshop', name='Pet Shop Au Au Miau', size='pequena', ramo='Pet shop com banho e tosa',
    pitch='Banho, tosa e lojinha de ração em Recife. Muito latido, muita agenda furada e ninguém sabe quem faltou.',
    learn='WHERE, LIKE, IN, ORDER BY, GROUP BY, HAVING, LEFT JOIN, datas, COUNT(coluna)',
    pay=80, per_day=5, base_lvl=1, max_lvl=2, today='2026-12-30', color='#ec4899', color2='#9d174d',
    boss='gisele', help='',
    people=[
        dict(id='gisele', name='Gisele', role='Dona do pet shop', look='x01', trait='festeiro', likes='doce', floor=2),
        dict(id='lu', name='Lu', role='Atendente', look='x03', trait='fofoqueiro', likes='doce', floor=0),
        dict(id='caue', name='Cauê', role='Tosador', look='x00', trait='piadista', likes='salgado', floor=1),
        dict(id='drfernando', name='Dr. Fernando', role='Veterinário (quintas)', look='x02', trait='mentor', likes='cha', floor=1),
    ],
    floors=[dict(name='Lojinha', kind='frente'), dict(name='Banho e tosa', kind='oficina'), dict(name='Escritório', kind='dados')],
    player_floor=2,
)

BAIRROS = ['Boa Viagem', 'Casa Forte', 'Graças', 'Espinheiro', 'Madalena', 'Pina', 'Torre']
NOMES_PET = ['Bob', 'Bolinha', 'Bidu', 'Boris', 'Bela', 'Mel', 'Thor', 'Luna', 'Pipoca', 'Nina', 'Fred', 'Mia', 'Simba',
             'Pandora', 'Tobias', 'Paçoca', 'Amora', 'Floquinho', 'Bento', 'Cacau', 'Zeca', 'Lola', 'Biscoito', 'Frida',
             'Chico', 'Maya', 'Pretinha', 'Rex', 'Jujuba', 'Bisteca', 'Dengo', 'Tapioca', 'Kiko', 'Sushi']
ESPECIES = ['cachorro', 'gato', 'coelho', 'hamster', 'calopsita']
PRODUTOS = [('Ração premium cães 15kg', 'Ração', 289.9, 6), ('Ração gatos castrados 10kg', 'Ração', 219.9, 4), ('Ração filhotes 3kg', 'Ração', 89.9, 11),
            ('Petisco de frango', 'Petisco', 19.9, 30), ('Bifinho de carne', 'Petisco', 14.5, 3), ('Sachê de atum', 'Petisco', 4.9, 60),
            ('Coleira antipulgas', 'Saúde', 139.0, 2), ('Vermífugo', 'Saúde', 42.0, 9), ('Shampoo neutro', 'Higiene', 36.9, 14),
            ('Tapete higiênico 30un', 'Higiene', 79.9, 1), ('Areia para gatos 4kg', 'Higiene', 29.9, 18), ('Bolinha que apita', 'Brinquedo', 17.0, 25),
            ('Arranhador', 'Brinquedo', 159.0, 2), ('Cama redonda M', 'Acessório', 129.0, 5), ('Comedouro inox', 'Acessório', 34.0, 0),
            ('Gaiola para hamster', 'Acessório', 199.0, 3), ('Feno para coelho', 'Ração', 24.9, 7), ('Alpiste 1kg', 'Ração', 12.9, 4),
            ('Roupinha de Natal', 'Acessório', 49.9, 8), ('Escova de dentes pet', 'Higiene', 22.0, 0)]
SERV = {'Banho': 70.0, 'Banho e tosa': 120.0, 'Tosa higiênica': 55.0, 'Hidratação': 90.0, 'Consulta': 160.0}


def build():
    r = random.Random(4202)
    sql = ['''CREATE TABLE tutores (id INTEGER PRIMARY KEY, nome TEXT, telefone TEXT, bairro TEXT);
CREATE TABLE pets (id INTEGER PRIMARY KEY, tutor_id INTEGER, nome TEXT, especie TEXT, porte TEXT, nascimento TEXT);
CREATE TABLE agendamentos (id INTEGER PRIMARY KEY, pet_id INTEGER, servico TEXT, data TEXT, preco REAL, compareceu INTEGER);
CREATE TABLE produtos (id INTEGER PRIMARY KEY, nome TEXT, categoria TEXT, preco REAL, estoque INTEGER);''']
    usados = set()
    tut = []
    for i in range(1, 46):
        tel = None if r.random() < .18 else f'(81) 9{r.randint(1000, 9999)}-{r.randint(1000, 9999)}'
        tut.append((i, pessoa(r, usados), tel, r.choice(BAIRROS)))
    sql.append(inserts('tutores', ['id', 'nome', 'telefone', 'bairro'], tut))
    pets = []
    pid = 1
    for t in tut:
        for _ in range(4 if t[0] == 7 else r.choices([1, 2, 3], weights=[65, 27, 8])[0]):
            esp = r.choices(ESPECIES, weights=[55, 30, 6, 5, 4])[0]
            porte = r.choice(['pequeno', 'médio', 'grande']) if esp == 'cachorro' else (r.choice(['pequeno', 'médio', 'médio', 'grande']) if esp == 'gato' else 'pequeno')
            nasc = dt.date(2011, 1, 1) + dt.timedelta(days=r.randint(0, 5300))
            pets.append((pid, t[0], r.choice(NOMES_PET), esp, porte, nasc.isoformat()))
            pid += 1
    sql.append(inserts('pets', ['id', 'tutor_id', 'nome', 'especie', 'porte', 'nascimento'], pets))
    ags = []
    sem_agenda = set(r.sample([p[0] for p in pets], 9))
    faltoes = set(r.sample([t[0] for t in tut], 6))
    for i in range(1, 231):
        p = r.choice([x for x in pets if x[0] not in sem_agenda])
        serv = 'Consulta' if r.random() < .12 else r.choice(['Banho', 'Banho e tosa', 'Tosa higiênica', 'Hidratação'])
        if p[3] in ('hamster', 'calopsita'):
            serv = 'Consulta'
        d = dt.date(2026, 10, 1) + dt.timedelta(days=int(r.triangular(0, 91, 80)))
        while serv == 'Consulta' and d.weekday() != 3:
            d += dt.timedelta(days=1)  # o Dr. Fernando só vem às quintas
        falta = r.random() < (.35 if p[1] in faltoes else .06)
        comp = None if d >= dt.date(2026, 12, 30) else (0 if falta else 1)
        preco = SERV[serv] * (1.4 if p[4] == 'grande' else 1)
        ags.append((i, p[0], serv, d.isoformat(), round(preco, 2), comp))
    sql.append(inserts('agendamentos', ['id', 'pet_id', 'servico', 'data', 'preco', 'compareceu'], ags))
    sql.append(inserts('produtos', ['id', 'nome', 'categoria', 'preco', 'estoque'], [(i + 1, *x) for i, x in enumerate(PRODUTOS)]))

    T = Pedidos()
    T.t('pt01', 1, 'lu', 'Bicharada', 'Oi, amor! Um cliente quer indicação de quem tem {especie}. Me passa o nome e o porte de todos os pets dessa espécie (está escrito "{especie}" no banco).',
        "SELECT nome, porte FROM pets WHERE especie = '{especie}'",
        "WHERE especie = '...' com o texto entre aspas simples.", concept='WHERE', params={'especie': ['gato', 'coelho', 'hamster', 'calopsita']})
    T.t('pt02', 1, 'gisele', 'Acabando', 'Quais produtos estão com estoque abaixo de 5? Nome e estoque, do menor estoque pro maior, que eu vou ligar pro fornecedor.',
        'SELECT nome, estoque FROM produtos WHERE estoque < 5 ORDER BY estoque',
        'WHERE estoque < 5 e ORDER BY estoque (crescente é o padrão).', concept='ORDER BY')
    T.t('pt03', 1, 'caue', 'Os Bo', 'Tem um bicho aqui que só responde por "Bo-alguma-coisa" e eu esqueci o nome. Me lista os pets cujo nome começa com "Bo": nome e espécie.',
        "SELECT nome, especie FROM pets WHERE nome LIKE 'Bo%'",
        "LIKE 'Bo%' = começa com Bo e depois qualquer coisa.", concept='LIKE')
    T.t('pt04', 1, 'caue', 'Tamanho da clientela', 'Quantos pets tem de cada porte? Porte e quantidade. Quero saber quanto shampoo comprar, kkk.',
        'SELECT porte, COUNT(*) FROM pets GROUP BY porte',
        'GROUP BY porte junta os iguais; COUNT(*) conta cada grupo.', concept='GROUP BY')
    T.t('pt05', 1, 'lu', 'Agenda do dia', 'Quantos agendamentos tem no dia {dia}? Só o número.',
        "SELECT COUNT(*) FROM agendamentos WHERE data = '{dia}'",
        "COUNT(*) com WHERE data = 'AAAA-MM-DD'.", concept='COUNT', params={'dia': ['2026-12-19', '2026-12-23', '2026-12-17', '2026-12-28']})
    T.t('pt06', 1, 'gisele', 'Vitrine chique', 'Vou montar a vitrine com os 5 produtos mais caros. Nome e preço, do mais caro pro mais barato.',
        'SELECT nome, preco FROM produtos ORDER BY preco DESC LIMIT 5',
        'ORDER BY preco DESC e LIMIT 5.', concept='LIMIT')
    T.t('pt07', 1, 'drfernando', 'Que bichos atendemos', 'Bom dia. Para o meu relatório: quais espécies aparecem no cadastro? Cada uma uma vez.',
        'SELECT DISTINCT especie FROM pets',
        'SELECT DISTINCT especie.', concept='DISTINCT')
    T.t('pt08', 1, 'drfernando', 'Pacientes pequenos', 'Vou fazer um mutirão de vacina dos bichos pequenos. Nome e espécie de todos os coelhos, hamsters e calopsitas.',
        "SELECT nome, especie FROM pets WHERE especie IN ('coelho', 'hamster', 'calopsita')",
        "IN pega uma lista: WHERE especie IN ('coelho', 'hamster', 'calopsita').", concept='IN')
    T.t('pt09', 2, 'gisele', 'Os faltosos', 'Tem gente que marca e não aparece! Quais tutores faltaram 2 vezes ou mais (compareceu = 0)? Nome do tutor e quantas faltas, de quem mais faltou pra quem menos.',
        'SELECT t.nome, COUNT(*) AS faltas FROM agendamentos a JOIN pets p ON p.id = a.pet_id JOIN tutores t ON t.id = p.tutor_id WHERE a.compareceu = 0 GROUP BY t.id, t.nome HAVING COUNT(*) >= 2 ORDER BY faltas DESC',
        'agendamentos → pets → tutores. WHERE compareceu = 0, GROUP BY tutor e HAVING COUNT(*) >= 2.', concept='HAVING')
    T.t('pt10', 2, 'lu', 'Nunca vieram', 'Quais pets estão cadastrados mas nunca tiveram nenhum agendamento? Nome do pet e espécie. Vou mandar cupom!',
        'SELECT p.nome, p.especie FROM pets p LEFT JOIN agendamentos a ON a.pet_id = p.id WHERE a.id IS NULL',
        'LEFT JOIN mantém o pet sem agendamento; nele, as colunas de agendamentos ficam NULL.', concept='LEFT JOIN')
    T.t('pt11', 2, 'lu', 'Aniversariantes', 'Vou mandar parabéns pros pets que fazem aniversário em janeiro. Nome do pet e data de nascimento.',
        "SELECT nome, nascimento FROM pets WHERE strftime('%m', nascimento) = '01'",
        "strftime('%m', data) devolve o mês com 2 dígitos ('01' a '12').", concept='strftime')
    T.t('pt12', 2, 'gisele', 'Faturamento de dezembro', 'Quanto cada serviço rendeu em dezembro de 2026, só de quem compareceu? Serviço e total (2 casas), do que mais rendeu pro que menos.',
        "SELECT servico, ROUND(SUM(preco), 2) AS total FROM agendamentos WHERE compareceu = 1 AND data BETWEEN '2026-12-01' AND '2026-12-31' GROUP BY servico ORDER BY total DESC",
        'Filtre mês e comparecimento no WHERE, depois GROUP BY servico com SUM(preco).', concept='GROUP BY')
    T.t('pt13', 2, 'caue', 'Veio bicho pequeno', 'Queria os gatos e cachorros de porte grande pra separar a banheira grande, mas veio gato de todo tamanho! Conserta? Nome, espécie e porte.',
        "SELECT nome, especie, porte FROM pets WHERE (especie = 'gato' OR especie = 'cachorro') AND porte = 'grande'",
        'AND é resolvido antes do OR. Ponha o OR entre parênteses.', concept='OR', kind='fix',
        given="SELECT nome, especie, porte FROM pets WHERE especie = 'gato' OR especie = 'cachorro' AND porte = 'grande'")
    T.t('pt14', 2, 'gisele', 'Tutor coruja', 'Qual tutor tem mais pets? Nome do tutor e quantos pets, só o primeiro.',
        'SELECT t.nome, COUNT(*) AS n FROM tutores t JOIN pets p ON p.tutor_id = t.id GROUP BY t.id, t.nome ORDER BY n DESC LIMIT 1',
        'JOIN pets, GROUP BY tutor, ORDER BY a contagem DESC e LIMIT 1.', concept='JOIN')
    T.t('pt15', 2, 'lu', 'Agenda de amanhã', 'O que tem marcado pra amanhã, 2026-12-31? Serviço, nome do pet e nome do tutor.',
        "SELECT a.servico, p.nome, t.nome FROM agendamentos a JOIN pets p ON p.id = a.pet_id JOIN tutores t ON t.id = p.tutor_id WHERE a.data = '2026-12-31'",
        'Dois JOINs: agendamentos → pets (pet_id) → tutores (tutor_id).', concept='JOIN')
    T.t('pt16', 2, 'gisele', 'Quantos têm zap', 'Quantos tutores a gente tem e quantos deixaram telefone? Duas colunas: total e com telefone.',
        'SELECT COUNT(*), COUNT(telefone) FROM tutores',
        'COUNT(*) conta todas as linhas; COUNT(telefone) pula os NULL.', concept='COUNT')
    T.t('pt17', 2, 'drfernando', 'Minhas quintas', 'Quantas consultas eu atendi (compareceu = 1) em cada mês? Mês no formato AAAA-MM e quantidade, em ordem de mês.',
        "SELECT strftime('%Y-%m', data) AS mes, COUNT(*) FROM agendamentos WHERE servico = 'Consulta' AND compareceu = 1 GROUP BY mes ORDER BY mes",
        "strftime('%Y-%m', data) tira o mês; agrupe por ele.", concept='strftime')
    return '\n'.join(sql), list(T), META
