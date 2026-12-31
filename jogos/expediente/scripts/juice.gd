extends Node
## Efeitos de sensação na tela (autoload "Juice"). ESBOÇO: a leva H preenche.
## Interface fixa: posições em coordenadas da tela (viewport principal).


func shake(_amount: float = 0.4) -> void:
	pass


func burst(_pos: Vector2, _color: Color = Color.WHITE, _n: int = 24) -> void:
	pass


func pop_text(_text: String, _pos: Vector2, _color: Color = Color.WHITE) -> void:
	pass


func flash(_color: Color = Color(1, 1, 1, 0.5), _secs: float = 0.15) -> void:
	pass


func stamp(_text: String, _color: Color) -> void:
	pass
