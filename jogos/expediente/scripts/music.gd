extends Node
## Música do jogo (autoload "Music"). ESBOÇO: o sistema de som (leva H) preenche.
## Interface fixa que os outros usam:

var tension: float = 0.0  # 0..1 (prazo apertado, crise)
var mood: String = "calmo"  # calmo, foco, tenso, festa, noite, casa, rua


func set_tension(v: float) -> void:
	tension = clampf(v, 0.0, 1.0)


func set_mood(m: String) -> void:
	mood = m


## Toca um tema curto (vitória, promoção, mistério...).
func sting(_name: String) -> void:
	pass


func stop() -> void:
	pass
