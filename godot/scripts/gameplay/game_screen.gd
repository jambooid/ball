extends Node2D
## Main gameplay screen — connects engine loop to board + UI.

var _delta_accum: float = 0.0
var _last_battle_tick: int = -1
var _last_event_count: int = 0

@onready var board: Node2D = $Board
@onready var floating_container: Node2D = $FloatingTexts


func _ready() -> void:
	Engine.connect("phase_changed", _on_phase_changed)
	Engine.connect("unit_damaged", _on_unit_damaged)
	Engine.connect("unit_died", _on_unit_died)


func _process(delta: float) -> void:
	var state: Dictionary = Engine.get_state()
	if state.is_empty() or not Engine.is_running:
		return

	# Tick the engine (delta in milliseconds)
	Engine.game_state = StateMachine.tick(state, delta * 1000.0)
	state = Engine.get_state()

	# Update board display
	board._refresh_units()

	# Process battle events for floating texts
	if state.phase == "BATTLE":
		_process_battle_events(state)

	# Refresh UI
	_refresh_ui(state)


func _process_battle_events(state: Dictionary) -> void:
	var events: Array = state.battle_events
	var new_count: int = events.size()
	if new_count == _last_event_count:
		return

	# Process only new events
	for i in range(_last_event_count, new_count):
		var ev: Dictionary = events[i]
		var target_id: String = ev.get("target_id", "")
		if target_id.is_empty():
			continue

		# Find target unit position
		var target_pos: Vector2 = _find_unit_position(target_id)
		if target_pos == Vector2.ZERO:
			continue

		match ev.type:
			"damage_dealt":
				_create_floating_text(target_pos, "-%d" % ev.value, Color(0.906, 0.298, 0.235))
			"crit_damage":
				_create_floating_text(target_pos, "-%d CRIT" % ev.value, Color(1, 0.843, 0))
			"dodge":
				_create_floating_text(target_pos, "MISS", Color(0.667, 0.667, 0.667))
			"death":
				_create_floating_text(target_pos, "X", Color(1, 0.267, 0.267))

	_last_event_count = new_count


func _find_unit_position(unit_id: String) -> Vector2:
	var state: Dictionary = Engine.get_state()
	for p in state.players:
		for u in p.board:
			if u.id == unit_id and u.position != null:
				return HexUtils.hex_to_board_pixel(u.position.q, u.position.r)
	return Vector2.ZERO


func _create_floating_text(pos: Vector2, text: String, color: Color) -> void:
	var label: Label = Label.new()
	label.text = text
	label.add_theme_font_size_override("font_size", 14)
	label.add_theme_color_override("font_color", color)
	label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	label.position = pos - Vector2(20, 10)
	label.size = Vector2(40, 16)
	floating_container.add_child(label)

	# Animate — rise and fade
	var tween: Tween = create_tween()
	tween.tween_property(label, "position:y", pos.y - 40, 1.5)
	tween.parallel().tween_property(label, "modulate:a", 0.0, 1.5)
	tween.tween_callback(label.queue_free)


func _refresh_ui(_state: Dictionary) -> void:
	# UI panels update themselves via Engine signals
	pass


func _on_phase_changed(new_phase: String) -> void:
	print("[GameScreen] Phase: ", new_phase)


func _on_unit_damaged(_source: String, _target: String, _dmg: int, _crit: bool, _dodge: bool) -> void:
	pass  # Handled via battle_events processing


func _on_unit_died(_unit_id: String) -> void:
	pass


# Called from Board when user clicks a hex
func _on_board_clicked(hex: Dictionary) -> void:
	var state: Dictionary = Engine.get_state()
	if state.is_empty() or state.phase != "PREPARATION":
		return

	var human: Dictionary = Engine.get_human_player()
	if human.is_empty():
		return

	# Check for selected unit to place
	var sel_id: String = Engine.selected_unit_id
	if not sel_id.is_empty():
		_place_unit(sel_id, hex.q, hex.r)
		Engine.selected_unit_id = ""
		return

	# Check for clicking on own unit to select
	for u in human.board:
		if u.position != null and u.position.q == hex.q and u.position.r == hex.r:
			Engine.selected_unit_id = u.id
			return


func _place_unit(unit_id: String, q: int, r: int) -> void:
	var state: Dictionary = Engine.get_state()
	var human: Dictionary = Engine.get_human_player()
	if human.is_empty():
		return

	var unit: Dictionary = {}
	for u in human.bench + human.board:
		if u.id == unit_id:
			unit = u
			break
	if unit.is_empty():
		return

	# Move unit to board at target position
	unit.position = { q = q, r = r }

	# Remove from bench if on bench, add to board
	var new_bench: Array = []
	for u in human.bench:
		if u.id != unit_id:
			new_bench.append(u)
	human.bench = new_bench

	# If not already on board, add it
	var on_board: bool = false
	for i in range(human.board.size()):
		if human.board[i].id == unit_id:
			human.board[i] = unit
			on_board = true
			break
	if not on_board:
		human.board.append(unit)

	# Update engine state
	Engine.game_state = state
