# -*- coding: utf-8 -*-
"""Mapa de cada empresa para o gerador de pedidos (tools/gerar_pedidos.py).

ents  = tabelas de cadastro: nome da tabela, coluna de nome, como chamar (singular/plural/gênero),
        colunas de categoria, números (nome, unidade) e datas.
facts = tabelas de movimento (vendas, pedidos, sessões...): de quem são (parents), o que medir
        (expressão SQL usando f = a tabela e p = o pai), data e categorias.
ctx   = para que a pessoa quer (entra na mensagem).
"""

M = "R$"

MAPA = {
    "padaria": {
        "ctx": ["pra conferir o caixa", "pra ligar pro fornecedor", "pra Dona Lúcia ver no fim do dia", "pra organizar a vitrine",
                "pra planilha do contador", "pra decidir a fornada de amanhã"],
        "ents": [
            {"t": "produtos", "name": "nome", "sg": "produto", "pl": "produtos", "g": "o",
             "cats": {"categoria": "categoria"}, "nums": {"preco": ("preço", M), "estoque": ("estoque", "unidades")}},
            {"t": "funcionarios", "name": "nome", "sg": "funcionário", "pl": "funcionários", "g": "o",
             "cats": {"cargo": "cargo", "turno": "turno"}, "nums": {"salario": ("salário", M)}},
        ],
        "facts": [
            {"t": "vendas", "sg": "venda", "pl": "vendas", "g": "a", "parents": [("produto_id", "produtos")],
             "meas": [("f.qtd", "unidades vendidas", 0), ("f.qtd * p.preco", "faturamento", 2)], "date": "data",
             "cats": {"pagamento": "forma de pagamento"}},
        ],
    },
    "loja": {
        "ctx": ["pro relatório da semana", "pra campanha de e-mail", "pra Bia levar na reunião", "pro financeiro fechar o mês",
                "pra ajustar o estoque", "pro time de suporte"],
        "ents": [
            {"t": "clientes", "name": "nome", "sg": "cliente", "pl": "clientes", "g": "o",
             "cats": {"cidade": "cidade", "uf": "estado (UF)"}, "nums": {}, "dates": {"criado_em": "data de cadastro"}},
            {"t": "produtos", "name": "nome", "sg": "produto", "pl": "produtos", "g": "o",
             "cats": {"categoria": "categoria"}, "nums": {"preco": ("preço", M), "custo": ("custo", M)}},
        ],
        "facts": [
            {"t": "pedidos", "sg": "pedido", "pl": "pedidos", "g": "o", "parents": [("cliente_id", "clientes")],
             "meas": [("f.frete", "frete", 2)], "date": "data", "cats": {"status": "status", "cupom": "cupom"}},
            {"t": "chamados", "sg": "chamado", "pl": "chamados", "g": "o", "parents": [("cliente_id", "clientes")],
             "meas": [], "date": "aberto_em", "cats": {"assunto": "assunto"}},
            {"t": "itens", "sg": "item vendido", "pl": "itens vendidos", "g": "o", "parents": [("produto_id", "produtos")],
             "meas": [("f.qtd", "unidades vendidas", 0), ("f.qtd * f.preco_unit", "faturamento", 2)], "date": None, "cats": {}},
        ],
    },
    "oficina": {
        "ctx": ["pro Seu Valdir ver onde está o dinheiro", "pra organizar o box", "pra ligar pros clientes", "pro fechamento do caixa",
                "pra saber quem tá atrasado", "pra pedir peça"],
        "ents": [
            {"t": "clientes", "name": "nome", "sg": "cliente", "pl": "clientes", "g": "o", "cats": {"bairro": "bairro"}, "nums": {}},
            {"t": "veiculos", "name": "placa", "sg": "carro", "pl": "carros", "g": "o", "cats": {"modelo": "modelo"}, "nums": {"ano": ("ano", "")}},
            {"t": "servicos", "name": "nome", "sg": "serviço", "pl": "serviços", "g": "o", "cats": {},
             "nums": {"preco_base": ("preço base", M), "horas": ("horas de trabalho", "h")}},
        ],
        "facts": [
            {"t": "ordens", "sg": "ordem de serviço", "pl": "ordens de serviço", "g": "a",
             "parents": [("servico_id", "servicos"), ("veiculo_id", "veiculos")],
             "meas": [("f.valor", "valor cobrado", 2)], "date": "aberta_em", "cats": {"mecanico": "mecânico", "status": "situação"},
             "dur": ("aberta_em", "fechada_em", "dias até fechar")},
        ],
    },
    "petshop": {
        "ctx": ["pra Gisele ver a agenda", "pra mandar mensagem pros tutores", "pra repor a prateleira", "pro fechamento do mês",
                "pra organizar o banho e tosa", "pro Dr. Fernando"],
        "ents": [
            {"t": "tutores", "name": "nome", "sg": "tutor", "pl": "tutores", "g": "o", "cats": {"bairro": "bairro"}, "nums": {}},
            {"t": "pets", "name": "nome", "sg": "pet", "pl": "pets", "g": "o", "cats": {"especie": "espécie", "porte": "porte"},
             "nums": {}, "dates": {"nascimento": "nascimento"}, "nouniq": True},
            {"t": "produtos", "name": "nome", "sg": "produto", "pl": "produtos", "g": "o", "cats": {"categoria": "categoria"},
             "nums": {"preco": ("preço", M), "estoque": ("estoque", "unidades")}},
        ],
        "facts": [
            {"t": "agendamentos", "sg": "agendamento", "pl": "agendamentos", "g": "o", "parents": [("pet_id", "pets")],
             "meas": [("f.preco", "valor", 2)], "date": "data", "cats": {"servico": "serviço"}},
        ],
    },
    "burger": {
        "ctx": ["pro Tonhão decidir o cardápio", "pra fechar o caixa da noite", "pra pagar os motoboys", "pra campanha no Instagram",
                "pra comprar insumo", "pra Jéssica ver o movimento"],
        "ents": [
            {"t": "cardapio", "name": "nome", "sg": "item do cardápio", "pl": "itens do cardápio", "g": "o",
             "cats": {"categoria": "categoria"}, "nums": {"preco": ("preço", M)}},
            {"t": "clientes", "name": "nome", "sg": "cliente", "pl": "clientes", "g": "o", "cats": {"bairro": "bairro"}, "nums": {}},
        ],
        "facts": [
            {"t": "pedidos", "sg": "pedido", "pl": "pedidos", "g": "o", "parents": [("cliente_id", "clientes")],
             "meas": [("f.taxa", "taxa de entrega", 2)], "date": "feito_em", "cats": {"canal": "canal", "motoboy": "motoboy"}},
            {"t": "itens", "sg": "item pedido", "pl": "itens pedidos", "g": "o", "parents": [("item_id", "cardapio")],
             "meas": [("f.qtd", "unidades pedidas", 0), ("f.qtd * p.preco", "faturamento", 2)], "date": None, "cats": {}},
        ],
    },
    "academia": {
        "ctx": ["pra reunião das unidades", "pra campanha de renovação", "pro financeiro", "pra Marcela mostrar pra diretoria",
                "pra montar a escala dos personais", "pra ver quem sumiu"],
        "ents": [
            {"t": "unidades", "name": "nome", "sg": "unidade", "pl": "unidades", "g": "a", "cats": {"bairro": "bairro"}, "nums": {}},
            {"t": "planos", "name": "nome", "sg": "plano", "pl": "planos", "g": "o", "cats": {}, "nums": {"mensalidade": ("mensalidade", M)}},
            {"t": "alunos", "name": "nome", "sg": "aluno", "pl": "alunos", "g": "o", "cats": {}, "nums": {},
             "dates": {"entrou_em": "data de entrada", "saiu_em": "data de saída"}},
        ],
        "facts": [
            {"t": "alunos", "sg": "aluno", "pl": "alunos", "g": "o", "parents": [("unidade_id", "unidades"), ("plano_id", "planos")],
             "meas": [], "date": "entrou_em", "cats": {}},
            {"t": "checkins", "sg": "check-in", "pl": "check-ins", "g": "o", "parents": [("unidade_id", "unidades"), ("aluno_id", "alunos")],
             "meas": [], "date": "em", "cats": {}},
            {"t": "aulas", "sg": "aula de personal", "pl": "aulas de personal", "g": "a", "parents": [("aluno_id", "alunos")],
             "meas": [("f.valor", "valor", 2)], "date": "data", "cats": {"personal": "professor(a)"}},
        ],
    },
    "idiomas": {
        "ctx": ["pra reunião pedagógica", "pra Sueli ligar pros alunos", "pro Otávio decidir as turmas", "pro boletim",
                "pra abrir turma nova", "pra ver quem anda faltando"],
        "ents": [
            {"t": "professores", "name": "nome", "sg": "professor", "pl": "professores", "g": "o", "cats": {"idioma": "idioma"}, "nums": {}},
            {"t": "alunos", "name": "nome", "sg": "aluno", "pl": "alunos", "g": "o", "cats": {"cidade": "cidade"}, "nums": {},
             "dates": {"nascimento": "nascimento"}},
            {"t": "turmas", "name": "id", "sg": "turma", "pl": "turmas", "g": "a", "cats": {"idioma": "idioma", "nivel": "nível", "dia_semana": "dia da semana"},
             "nums": {}, "noname": True},
        ],
        "facts": [
            {"t": "matriculas", "sg": "matrícula", "pl": "matrículas", "g": "a", "parents": [("aluno_id", "alunos")],
             "meas": [("f.nota1", "nota da 1ª prova", 2), ("f.nota2", "nota da 2ª prova", 2)], "date": "inicio", "cats": {"status": "situação"}},
            {"t": "turmas", "sg": "turma", "pl": "turmas", "g": "a", "parents": [("professor_id", "professores")],
             "meas": [], "date": None, "cats": {"nivel": "nível"}},
        ],
    },
    "moda": {
        "ctx": ["pro relatório do e-commerce", "pra campanha do Gui", "pro Henrique fechar o mês", "pra Rose organizar o estoque",
                "pro atendimento", "pra reunião de coleção"],
        "ents": [
            {"t": "clientes", "name": "nome", "sg": "cliente", "pl": "clientes", "g": "o", "cats": {"uf": "estado (UF)"}, "nums": {},
             "dates": {"criado_em": "data de cadastro"}},
            {"t": "produtos", "name": "nome", "sg": "produto", "pl": "produtos", "g": "o", "cats": {"categoria": "categoria", "tamanho": "tamanho"},
             "nums": {"preco": ("preço", M), "custo": ("custo", M)}, "nouniq": True},
        ],
        "facts": [
            {"t": "pedidos", "sg": "pedido", "pl": "pedidos", "g": "o", "parents": [("cliente_id", "clientes")],
             "meas": [], "date": "feito_em", "cats": {"status": "status", "cupom": "cupom"}},
            {"t": "devolucoes", "sg": "devolução", "pl": "devoluções", "g": "a", "parents": [("produto_id", "produtos")],
             "meas": [], "date": "em", "cats": {"motivo": "motivo"}},
            {"t": "itens", "sg": "peça vendida", "pl": "peças vendidas", "g": "a", "parents": [("produto_id", "produtos")],
             "meas": [("f.qtd", "peças", 0), ("f.qtd * f.preco_pago", "faturamento", 2)], "date": None, "cats": {}},
        ],
    },
    "atlas": {
        "ctx": ["pro board de Londres (o Kenji vai apresentar)", "pro comitê de operações", "pra Helena revisar", "pro relatório trimestral",
                "pra reunião com o cliente", "pro time de Londres"],
        "ents": [
            {"t": "paises", "name": "nome", "sg": "país", "pl": "países", "g": "o", "cats": {"continente": "continente"}, "nums": {}},
            {"t": "filiais", "name": "cidade", "sg": "filial", "pl": "filiais", "g": "a", "cats": {}, "nums": {}, "dates": {"aberta_em": "data de abertura"}},
            {"t": "funcionarios", "name": "nome", "sg": "funcionário", "pl": "funcionários", "g": "o", "cats": {"cargo": "cargo"},
             "nums": {"salario": ("salário", M)}, "dates": {"admitido_em": "data de admissão"}},
            {"t": "clientes", "name": "empresa", "sg": "cliente", "pl": "clientes", "g": "o", "cats": {"segmento": "segmento"}, "nums": {}},
        ],
        "facts": [
            {"t": "envios", "sg": "envio", "pl": "envios", "g": "o", "parents": [("cliente_id", "clientes"), ("filial_id", "filiais")],
             "meas": [("f.valor", "valor enviado", 2), ("f.peso_kg", "peso (kg)", 1)], "date": "despachado_em", "cats": {"status": "status"},
             "dur": ("despachado_em", "entregue_em", "dias até entregar")},
            {"t": "ocorrencias", "sg": "ocorrência", "pl": "ocorrências", "g": "a", "parents": [], "meas": [], "date": "registrada_em",
             "cats": {"tipo": "tipo"}},
            {"t": "funcionarios", "sg": "funcionário", "pl": "funcionários", "g": "o", "parents": [("filial_id", "filiais")],
             "meas": [("f.salario", "folha de salários", 2)], "date": None, "cats": {}},
        ],
    },
    "banco": {
        "ctx": ["pro comitê de risco", "pra Vânia apresentar", "pro time de produto", "pro compliance", "pra campanha de cartão",
                "pro relatório do Banco Central"],
        "ents": [
            {"t": "clientes", "name": "nome", "sg": "cliente", "pl": "clientes", "g": "o", "cats": {"uf": "estado (UF)"},
             "nums": {"score": ("score de crédito", "")}, "dates": {"nascimento": "nascimento"}},
            {"t": "funcionarios", "name": "nome", "sg": "funcionário", "pl": "funcionários", "g": "o", "cats": {"cargo": "cargo"}, "nums": {}},
        ],
        "facts": [
            {"t": "contas", "sg": "conta", "pl": "contas", "g": "a", "parents": [("cliente_id", "clientes")], "meas": [],
             "date": "aberta_em", "cats": {"tipo": "tipo de conta"}},
            {"t": "transacoes", "sg": "transação", "pl": "transações", "g": "a", "parents": [], "meas": [("f.valor", "valor movimentado", 2)],
             "date": "em", "cats": {"tipo": "tipo de transação"}},
            {"t": "faturas", "sg": "fatura", "pl": "faturas", "g": "a", "parents": [], "meas": [("f.valor", "valor das faturas", 2)],
             "date": "vence_em", "cats": {"mes": "mês de referência"}},
            {"t": "alertas", "sg": "alerta de fraude", "pl": "alertas de fraude", "g": "o", "parents": [], "meas": [], "date": "em",
             "cats": {"regra": "regra"}},
        ],
    },
    "hotel": {
        "ctx": ["pro revenue do Mateus", "pra Iolanda apresentar pros sócios", "pra governança", "pro marketing", "pro fechamento do mês",
                "pra negociar com as OTAs"],
        "ents": [
            {"t": "hoteis", "name": "nome", "sg": "hotel", "pl": "hotéis", "g": "o", "cats": {"cidade": "cidade", "estrelas": "estrelas"}, "nums": {}},
            {"t": "hospedes", "name": "nome", "sg": "hóspede", "pl": "hóspedes", "g": "o", "cats": {"pais": "país"}, "nums": {}},
            {"t": "quartos", "name": "numero", "sg": "quarto", "pl": "quartos", "g": "o", "cats": {"tipo": "tipo"},
             "nums": {"diaria": ("diária", M)}, "nouniq": True},
        ],
        "facts": [
            {"t": "reservas", "sg": "reserva", "pl": "reservas", "g": "a", "parents": [("hospede_id", "hospedes")],
             "meas": [("f.valor", "receita", 2)], "date": "checkin", "cats": {"canal": "canal", "status": "status"},
             "dur": ("checkin", "checkout", "noites")},
            {"t": "quartos", "sg": "quarto", "pl": "quartos", "g": "o", "parents": [("hotel_id", "hoteis")],
             "meas": [("f.diaria", "diária", 2)], "date": None, "cats": {"tipo": "tipo"}},
            {"t": "consumo", "sg": "consumo", "pl": "consumos", "g": "o", "parents": [], "meas": [("f.valor", "valor consumido", 2)],
             "date": None, "cats": {"item": "item"}},
        ],
    },
    "stream": {
        "ctx": ["pro board de conteúdo", "pra Olga fechar o trimestre", "pro time de growth", "pra curadoria", "pro relatório de churn",
                "pra decidir a próxima temporada"],
        "ents": [
            {"t": "usuarios", "name": "nome", "sg": "usuário", "pl": "usuários", "g": "o", "cats": {"pais": "país", "plano": "plano"}, "nums": {},
             "dates": {"assinou_em": "data de assinatura", "cancelou_em": "data de cancelamento"}},
            {"t": "titulos", "name": "nome", "sg": "título", "pl": "títulos", "g": "o", "cats": {"tipo": "tipo", "genero": "gênero"}, "nums": {},
             "dates": {"lancado_em": "data de lançamento"}},
        ],
        "facts": [
            {"t": "sessoes", "sg": "sessão", "pl": "sessões", "g": "a", "parents": [("usuario_id", "usuarios")],
             "meas": [("f.minutos_vistos", "minutos assistidos", 0)], "date": "inicio", "cats": {"dispositivo": "dispositivo"}},
            {"t": "avaliacoes", "sg": "avaliação", "pl": "avaliações", "g": "a", "parents": [("titulo_id", "titulos")],
             "meas": [("f.estrelas", "estrelas", 2)], "date": None, "cats": {}},
            {"t": "episodios", "sg": "episódio", "pl": "episódios", "g": "o", "parents": [("titulo_id", "titulos")],
             "meas": [("f.minutos", "minutos de duração", 0)], "date": None, "cats": {}},
        ],
    },
}
