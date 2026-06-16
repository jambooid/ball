extends Control
## Lobby screen — start button and game description.


func _ready() -> void:
	%StartButton.pressed.connect(_on_start_pressed)


func _on_start_pressed() -> void:
	# Create initial state and start the game engine
	var state: Dictionary = GameState.create_initial_state()
	Engine.set_state(state)
	Engine.is_running = true
	Engine.game_started.emit()
