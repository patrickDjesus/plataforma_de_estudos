class_name DaySystem
extends Node
## Base dos sistemas do expediente. Todo arquivo em res://scripts/sys/*.gd que estende DaySystem
## é criado sozinho no começo de cada dia (filho do Day) e recebe os ganchos abaixo.
## Sobrescreva só o que precisar. Ordem: menor `order` primeiro.

var day: Day
var order: int = 100


## Logo depois de montar os pedidos e a interface do dia.
func on_start() -> void:
	pass


## A cada minuto do relógio do jogo (540 = 09:00).
func on_minute(_m: int) -> void:
	pass


## Pedido chegou (pessoa ou chat).
func on_task_arrived(_t: Dictionary) -> void:
	pass


## Depois da conferência de uma entrega. `res` pode ser alterado (ex.: res["say"] += "...").
func on_deliver(_t: Dictionary, _res: Dictionary) -> void:
	pass


## No fim do dia, antes de gravar. Pode mexer em day.earned, day.add_rep(), e acrescentar
## seções ao relatório com day.report_extra.append({"title": "...", "lines": ["..."]}).
func on_end(_r: Dictionary) -> void:
	pass


## Tecla apertada no escritório (fora do PC e da conversa). true = consumiu.
func on_key(_k: InputEventKey) -> bool:
	return false


## Abas a mais no menu de pausa: [{"title": "Mapa", "build": Callable() -> Control}]
func pause_tabs() -> Array:
	return []


## Apps a mais no computador: [{"id": "email", "title": "E-mail", "build": Callable() -> Control}]
func pc_apps() -> Array:
	return []


## Opções a mais na conversa com um colega: [{"id": "x", "label": "...", "mins": 5}]
## O Day chama on_social_pick(pid, id) quando ele escolher.
func social_options(_pid: String) -> Array:
	return []


func on_social_pick(_pid: String, _id: String) -> void:
	pass
