extends Node
## Root scene — manages lobby ↔ game switching.

@onready var lobby: Node = $Lobby
@onready var game: Node = $GameScreen


func _ready() -> void:
	# Start in lobby
	_show_lobby()
	Engine.connect("game_started", _on_game_started)
	Engine.connect("game_over", _on_game_over)


func _show_lobby() -> void:
	lobby.visible = true
	game.visible = false


func _show_game() -> void:
	lobby.visible = false
	game.visible = true


func _on_game_started() -> void:
	_show_game()


func _on_game_over(_winner_name: String) -> void:
	await get_tree().create_timer(3.0).timeout
	_show_lobby()
