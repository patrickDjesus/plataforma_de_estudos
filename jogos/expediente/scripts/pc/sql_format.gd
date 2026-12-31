class_name SqlFormat
extends RefCounted
## Botão "Arrumar" do editor: palavras-chave em maiúscula e uma cláusula por linha. [leva B]

const CLAUSES: Array = ["SELECT", "FROM", "WHERE", "GROUP", "HAVING", "ORDER", "LIMIT", "UNION", "WINDOW", "EXCEPT", "INTERSECT", "VALUES"]
const JOINERS: Array = ["JOIN", "LEFT", "INNER", "CROSS", "RIGHT", "FULL", "NATURAL"]
const FUNCS: Array = ["COUNT", "SUM", "AVG", "MIN", "MAX", "ROUND", "COALESCE", "UPPER", "LOWER", "LENGTH", "SUBSTR", "CAST",
	"STRFTIME", "DATE", "DATETIME", "TIME", "JULIANDAY", "ROW_NUMBER", "RANK", "DENSE_RANK", "LAG", "LEAD", "NTILE", "IFNULL",
	"ABS", "REPLACE", "TRIM", "INSTR", "TOTAL", "GROUP_CONCAT", "PRINTF", "NULLIF", "FIRST_VALUE", "LAST_VALUE", "SUBSTRING", "IIF"]
const EXTRA_KW: Array = ["NOT", "ON", "AS", "CROSS", "RIGHT", "FULL", "NATURAL", "USING", "EXCEPT", "INTERSECT", "VALUES", "FILTER",
	"FOLLOWING", "UNBOUNDED", "RANGE", "IFNULL", "NULLIF", "TRIM", "REPLACE", "ABS", "SUBSTRING", "INSTR", "TOTAL", "GROUP_CONCAT", "IIF"]


static func _is_kw(w: String) -> bool:
	var u: String = w.to_upper()
	return Concepts.KEYWORDS.has(u) or EXTRA_KW.has(u) or FUNCS.has(u)


## Quebra o SQL em pedaços: [tipo, texto]; tipo = s (texto), c (comentário), w (palavra), n (número), p (símbolo)
static func tokens(sql: String) -> Array:
	var out: Array = []
	var i: int = 0
	var n: int = sql.length()
	while i < n:
		var ch: String = sql[i]
		var nx: String = sql[i + 1] if i + 1 < n else ""
		if ch in [" ", "\t", "\n", "\r"]:
			i += 1
			continue
		if ch == "-" and nx == "-":
			var j: int = sql.find("\n", i)
			if j < 0:
				j = n
			out.append(["c", sql.substr(i, j - i).strip_edges()])
			i = j
			continue
		if ch == "/" and nx == "*":
			var j2: int = sql.find("*/", i + 2)
			j2 = n if j2 < 0 else j2 + 2
			out.append(["c", sql.substr(i, j2 - i)])
			i = j2
			continue
		if ch in ["'", "\"", "`", "["]:
			var close: String = "]" if ch == "[" else ch
			var j3: int = i + 1
			while j3 < n:
				if sql[j3] == close:
					if close != "]" and j3 + 1 < n and sql[j3 + 1] == close:
						j3 += 2
						continue
					break
				j3 += 1
			out.append(["s", sql.substr(i, min(j3 + 1, n) - i)])
			i = j3 + 1
			continue
		if _word_char(ch):
			var j4: int = i
			while j4 < n and (_word_char(sql[j4]) or sql[j4].is_valid_int()):
				j4 += 1
			out.append(["w", sql.substr(i, j4 - i)])
			i = j4
			continue
		if ch.is_valid_int() or (ch == "." and nx.is_valid_int()):
			var j5: int = i
			while j5 < n and (sql[j5].is_valid_int() or sql[j5] == "."):
				j5 += 1
			out.append(["n", sql.substr(i, j5 - i)])
			i = j5
			continue
		var two: String = sql.substr(i, 2)
		if two in ["<=", ">=", "<>", "!=", "||", "=="]:
			out.append(["p", two])
			i += 2
			continue
		out.append(["p", ch])
		i += 1
	return out


static func _word_char(ch: String) -> bool:
	if ch == "_":
		return true
	var c: int = ch.unicode_at(0)
	return (c >= 65 and c <= 90) or (c >= 97 and c <= 122) or c > 127


static func format(sql: String) -> String:
	var tk: Array = tokens(sql)
	if tk.is_empty():
		return sql
	var out: String = ""
	var depth: int = 0
	var sub_stack: Array = []  # para cada "(" aberto: true se é subconsulta
	var indent: int = 0
	var line_start: bool = true
	var prev: Array = ["", ""]
	var in_where: bool = false
	var case_depth: int = 0
	for k in tk.size():
		var typ: String = tk[k][0]
		var txt: String = tk[k][1]
		var up: String = txt.to_upper()
		if typ == "w" and _is_kw(txt):
			txt = up
		var nl: bool = false
		var extra_indent: int = 0
		if typ == "w":
			var pu: String = str(prev[1]).to_upper()
			var top: bool = sub_stack.is_empty() or bool(sub_stack[sub_stack.size() - 1])
			if CLAUSES.has(up) and top and not (up == "SELECT" and prev[0] == "p" and prev[1] == "("):
				nl = out != ""
				in_where = up in ["WHERE", "HAVING"]
			if up == "BY" and pu in ["ORDER", "GROUP", "PARTITION"]:
				nl = false
			if JOINERS.has(up) and top and not JOINERS.has(pu) and pu != "OUTER":
				nl = true
				in_where = false
			if up == "OUTER":
				nl = false
			if up in ["AND", "OR"] and in_where and top and depth == sub_stack.count(true) and case_depth == 0 and pu != "BETWEEN" and not _between_open(tk, k):
				nl = true
				extra_indent = 1
			if up == "CASE":
				case_depth += 1
			elif up == "END" and case_depth > 0:
				case_depth -= 1
			if up == "WITH" and out == "":
				nl = false
		if typ == "c":
			nl = out != ""
		if typ == "p" and txt == "(":
			var is_sub: bool = k + 1 < tk.size() and str(tk[k + 1][1]).to_upper() in ["SELECT", "WITH"]
			sub_stack.append(is_sub)
			if is_sub:
				indent += 1
			depth += 1
		if typ == "p" and txt == ")":
			if not sub_stack.is_empty():
				var was_sub: bool = sub_stack.pop_back()
				if was_sub:
					indent -= 1
					out = out.rstrip(" ")
					out += "\n" + "  ".repeat(max(0, indent))
					line_start = true
			depth = max(0, depth - 1)
		# subconsulta: a cláusula de dentro quebra linha com recuo
		if nl:
			out = out.rstrip(" ")
			out += "\n" + "  ".repeat(max(0, indent) + extra_indent)
			line_start = true
		elif not line_start and _space_before(prev, [typ, txt]):
			out += " "
		out += txt
		line_start = false
		if typ == "c" and txt.begins_with("--"):
			out += "\n" + "  ".repeat(max(0, indent))
			line_start = true
		prev = [typ, txt]
	return out.strip_edges()


static func _between_open(tk: Array, k: int) -> bool:
	# AND logo depois de "x BETWEEN a" não quebra
	var j: int = k - 1
	var steps: int = 0
	while j >= 0 and steps < 6:
		var u: String = str(tk[j][1]).to_upper()
		if u == "BETWEEN":
			return true
		if u in ["AND", "OR", "WHERE", "HAVING"]:
			return false
		j -= 1
		steps += 1
	return false


static func _space_before(prev: Array, cur: Array) -> bool:
	var p: String = str(prev[1])
	var c: String = str(cur[1])
	if p == "":
		return false
	if c in [",", ")", ".", ";"]:
		return false
	if p in ["(", "."]:
		return false
	if c == "(":
		if prev[0] == "w":
			var pu: String = p.to_upper()
			if FUNCS.has(pu):
				return false
			if _is_kw(p):
				return true
			return false
		return true
	return true
