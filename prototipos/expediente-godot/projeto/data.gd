extends RefCounted

static func people() -> Dictionary:
	return {
		"Bia": {"cargo": "Gerente", "shirt": Color("7c3aed"), "skin": Color("f1c7a1"), "hair": Color("3b2416"), "style": "coque", "pants": Color("2b2f3a"), "tall": 0.97, "girl": true, "short": false},
		"Caio": {"cargo": "Vendas", "shirt": Color("f97316"), "skin": Color("8d5a3b"), "hair": Color("1a1110"), "style": "curto", "pants": Color("3a4a6b"), "tall": 1.02, "girl": false, "short": true},
		"Duda": {"cargo": "Financeiro", "shirt": Color("16a34a"), "skin": Color("e8b98f"), "hair": Color("8a4a26"), "style": "longo", "pants": Color("23262e"), "tall": 0.95, "girl": true, "short": false},
		"Rafa": {"cargo": "Suporte", "shirt": Color("0ea5e9"), "skin": Color("c68a5e"), "hair": Color("222222"), "style": "bone", "pants": Color("4b5563"), "tall": 1.0, "girl": false, "short": true},
		"Marcos": {"cargo": "Jurídico", "shirt": Color("334155"), "skin": Color("d9a77f"), "hair": Color("6b6b6b"), "style": "social", "pants": Color("334155"), "tall": 1.01, "girl": false, "short": false},
	}

static func _b(lv: int, de: String, canal: String, fala: String, sql: String, mf: String = "", ms: String = "") -> Dictionary:
	var mud: Dictionary = {}
	if mf != "":
		mud = {"fala": mf, "sql": ms}
	return {"lv": lv, "de": de, "canal": canal, "fala": fala, "sql": sql, "mud": mud}

static func bank() -> Array:
	return [
		_b(1, "Bia", "celular", "Bom dia! Me passa a lista dos clientes de SP? Só nome e cidade.", "SELECT nome, cidade FROM clientes WHERE uf = 'SP'", "Ah, coloca em ordem alfabética pelo nome, por favor.", "SELECT nome, cidade FROM clientes WHERE uf = 'SP' ORDER BY nome"),
		_b(1, "Caio", "pessoa", "E aí! Quantos pedidos foram cancelados até agora? Só o número mesmo.", "SELECT COUNT(*) FROM pedidos WHERE status = 'cancelado'", "Opa, mudança: quero cancelados e pendentes juntos, num número só.", "SELECT COUNT(*) FROM pedidos WHERE status IN ('cancelado','pendente')"),
		_b(1, "Duda", "pessoa", "Preciso dos produtos que custam mais de 100 reais, do mais caro pro mais barato. Nome e preço.", "SELECT nome, preco FROM produtos WHERE preco > 100 ORDER BY preco DESC"),
		_b(1, "Rafa", "celular", "Cliente ligou perguntando: quais produtos são da categoria Casa? Só o nome.", "SELECT nome FROM produtos WHERE categoria = 'Casa'", "Ela quer saber o preço também. Nome e preço.", "SELECT nome, preco FROM produtos WHERE categoria = 'Casa'"),
		_b(1, "Bia", "pessoa", "Qual é o produto mais barato da loja? Nome e preço, uma linha só.", "SELECT nome, preco FROM produtos ORDER BY preco LIMIT 1"),
		_b(1, "Caio", "celular", "Lista os pedidos de dezembro que ainda estão pendentes? Id e data.", "SELECT id, data FROM pedidos WHERE data >= '2026-12-01' AND status = 'pendente'"),
		_b(1, "Duda", "celular", "Quantos clientes a gente tem em Minas (MG)?", "SELECT COUNT(*) FROM clientes WHERE uf = 'MG'"),
		_b(1, "Rafa", "pessoa", "Me passa nome e cidade dos clientes do Rio (RJ)?", "SELECT nome, cidade FROM clientes WHERE uf = 'RJ'"),
		_b(2, "Duda", "pessoa", "Quantos produtos tem em cada categoria? Categoria e quantidade.", "SELECT categoria, COUNT(*) FROM produtos GROUP BY categoria"),
		_b(2, "Bia", "celular", "Me manda o nome dos clientes que têm algum pedido cancelado, sem repetir nome.", "SELECT DISTINCT c.nome FROM clientes c JOIN pedidos p ON p.cliente_id = c.id WHERE p.status = 'cancelado'"),
		_b(2, "Caio", "pessoa", "Quanto cada produto vendeu em reais (qtd × preço), só pedidos entregues? Nome e total, do maior pro menor.", "SELECT pr.nome, ROUND(SUM(i.qtd * pr.preco), 2) AS total FROM itens i JOIN produtos pr ON pr.id = i.produto_id JOIN pedidos p ON p.id = i.pedido_id WHERE p.status = 'entregue' GROUP BY pr.nome ORDER BY total DESC", "Mudou: só os 3 primeiros dessa lista.", "SELECT pr.nome, ROUND(SUM(i.qtd * pr.preco), 2) AS total FROM itens i JOIN produtos pr ON pr.id = i.produto_id JOIN pedidos p ON p.id = i.pedido_id WHERE p.status = 'entregue' GROUP BY pr.nome ORDER BY total DESC LIMIT 3"),
		_b(2, "Rafa", "celular", "Quantos pedidos cada cidade fez? Cidade e quantidade, do maior pro menor.", "SELECT c.cidade, COUNT(*) AS n FROM pedidos p JOIN clientes c ON c.id = p.cliente_id GROUP BY c.cidade ORDER BY n DESC", "Na real só preciso das cidades com 3 pedidos ou mais.", "SELECT c.cidade, COUNT(*) AS n FROM pedidos p JOIN clientes c ON c.id = p.cliente_id GROUP BY c.cidade HAVING COUNT(*) >= 3 ORDER BY n DESC"),
		_b(2, "Bia", "pessoa", "Quero ver cada pedido com o nome do cliente: id do pedido, nome e status. Só os de novembro.", "SELECT p.id, c.nome, p.status FROM pedidos p JOIN clientes c ON c.id = p.cliente_id WHERE p.data < '2026-12-01'"),
	]
