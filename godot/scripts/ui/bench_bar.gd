extends Control
## Bench bar — shows units in reserve with click-to-select.

const MAX_SLOTS: int = 8


func _ready() -> void:
	Engine.connect("phase_changed", _on_refresh)
	Engine.connect("game_started", _on_refresh)
	_on_refresh.call_deferred("")


func _on_refresh(_param: String = "") -> void:
	for child in get_children():
		child.queue_free()

	var state: Dictionary = Engine.get_state()
	if state.is_empty():
		return

	var human: Dictionary = Engine.get_human_player()
	if human.is_empty():
		return

	var bench: Array = human.bench

	# Show bench units + empty slots
	for i in range(MAX_SLOTS):
		var slot: Control
		if i < bench.size():
			slot = _create_unit_slot(bench[i])
		else:
			slot = _create_empty_slot()
		add_child(slot)


func _create_unit_slot(unit: Dictionary) -> Control:
	var panel: Panel = Panel.new()
	panel.custom_minimum_size = Vector2(64, 72)

	var vbox: VBoxContainer = VBoxContainer.new()
	vbox.add_theme_constant_override("separation", 0)

	# Try to show sprite
	var def: Dictionary = Units.get_def(unit.definition_id)
	var tex_path: String = "res://assets/sprites/units/%s.png" % unit.definition_id
	if ResourceLoader.exists(tex_path):
		var tex: Texture2D = load(tex_path)
		var sprite: TextureRect = TextureRect.new()
		sprite.texture = tex
		sprite.custom_minimum_size = Vector2(48, 48)
		sprite.expand_mode = TextureRect.EXPAND_FIT_WIDTH_PROPORTIONAL
		vbox.add_child(sprite)
	else:
		var label: Label = Label.new()
		label.text = def.get("name", "???")
		label.add_theme_font_size_override("font_size", 9)
		vbox.add_child(label)

	# HP display
	var hp_label: Label = Label.new()
	hp_label.text = "%d/%d" % [unit.current_hp, unit.max_hp]
	hp_label.add_theme_font_size_override("font_size", 8)
	vbox.add_child(hp_label)

	panel.add_child(vbox)

	# Click to select
	panel.gui_input.connect(_on_unit_clicked.bind(unit.id))
	panel.mouse_default_cursor_shape = Control.CURSOR_POINTING_HAND

	return panel


func _create_empty_slot() -> Control:
	var panel: Panel = Panel.new()
	panel.custom_minimum_size = Vector2(64, 72)

	var style: StyleBoxFlat = StyleBoxFlat.new()
	style.bg_color = Color(0.15, 0.15, 0.2, 0.5)
	style.border_width_left = 1
	style.border_width_right = 1
	style.border_width_top = 1
	style.border_width_bottom = 1
	style.border_color = Color(0.3, 0.3, 0.4, 0.5)
	style.set_corner_radius_all(4)
	panel.add_theme_stylebox_override("panel", style)

	return panel


func _on_unit_clicked(event: InputEvent, unit_id: String) -> void:
	if event is InputEventMouseButton and event.pressed and event.button_index == MOUSE_BUTTON_LEFT:
		Engine.selected_unit_id = unit_id
