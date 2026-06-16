extends Node2D
## Hex board controller — renders hex grid and units.

const HEX_SIZE: float = 40.0
const BOARD_OFFSET_X: float = 55.0
const BOARD_OFFSET_Y: float = 70.0

# Colors
const BOARD_HEX_COLOR: Color = Color(0.086, 0.125, 0.18, 0.8)   # #16213e
const BOARD_LINE_COLOR: Color = Color(0.059, 0.216, 0.376, 1)    # #0f3460
const HUMAN_TEAM_COLOR: Color = Color(0.204, 0.596, 0.859, 1)     # #3498db
const OPPONENT_TEAM_COLOR: Color = Color(0.906, 0.298, 0.235, 1)  # #e74c3c
const SELECTED_COLOR: Color = Color(1, 0.843, 0, 1)                # #ffd700

var _hex_lines: Array = []       # cached hex corner data for drawing
var _unit_nodes: Dictionary = {}  # unit_id -> Node2D

@onready var hex_layer: Node2D = $HexLayer
@onready var unit_layer: Node2D = $UnitLayer


func _ready() -> void:
	_create_hex_grid()
	Engine.connect("phase_changed", _on_phase_changed)
	Engine.connect("game_started", _on_game_started)


func _on_game_started() -> void:
	# Refresh display when game starts
	queue_redraw()


func _on_phase_changed(_new_phase: String) -> void:
	_refresh_units()


# ── Hex Grid Creation ───────────────────────────────

func _create_hex_grid() -> void:
	var tiles: Array = HexUtils.create_board_tiles()
	for tile in tiles:
		var q: int = tile.q
		var r: int = tile.r
		var center: Vector2 = HexUtils.hex_to_board_pixel(q, r)
		var corners: PackedVector2Array = HexUtils.get_hex_corners(center)

		# Draw hex fill
		var fill: Polygon2D = Polygon2D.new()
		fill.polygon = corners
		fill.color = BOARD_HEX_COLOR
		hex_layer.add_child(fill)

		# Draw hex outline
		var outline: Line2D = Line2D.new()
		outline.points = corners
		outline.closed = true
		outline.width = 1.0
		outline.default_color = BOARD_LINE_COLOR
		hex_layer.add_child(outline)

		_hex_lines.append({
			center = center,
			corners = corners,
			q = q, r = r,
		})


# ── Unit Rendering ──────────────────────────────────

func _refresh_units() -> void:
	# Clear existing unit display
	for child in unit_layer.get_children():
		child.queue_free()
	_unit_nodes.clear()

	var state: Dictionary = Engine.get_state()
	if state.is_empty():
		return

	var human: Dictionary = {}
	for p in state.players:
		if p.is_human:
			human = p
			break

	if human.is_empty():
		return

	# Render human board units
	_render_team_units(human.board, HUMAN_TEAM_COLOR)

	# Show opponent only during BATTLE/RESULT
	if state.phase == "BATTLE" or state.phase == "RESULT":
		for p in state.players:
			if not p.is_human and p.status == "alive":
				_render_team_units(p.board, OPPONENT_TEAM_COLOR)
				break


func _render_team_units(units: Array, team_color: Color) -> void:
	var sprite_size: float = HEX_SIZE * 1.1

	for unit in units:
		if not unit.has("position") or unit.position == null:
			continue
		if unit.current_hp <= 0:
			continue

		var pos: Vector2 = HexUtils.hex_to_board_pixel(unit.position.q, unit.position.r)

		# Team color frame
		var frame: ColorRect = ColorRect.new()
		frame.size = Vector2(sprite_size + 6, sprite_size + 6)
		frame.position = Vector2(pos.x - sprite_size / 2 - 3, pos.y - sprite_size / 2 - 3)
		frame.color = Color(team_color.r, team_color.g, team_color.b, 0.35)
		unit_layer.add_child(frame)

		# Unit sprite (from PNG)
		var sprite: Sprite2D = Sprite2D.new()
		var tex: Texture2D = _load_unit_texture(unit.definition_id)
		if tex:
			sprite.texture = tex
			sprite.scale = Vector2(sprite_size / 64.0, sprite_size / 64.0)
		sprite.position = pos
		unit_layer.add_child(sprite)

		# HP bar background
		var bar_w: float = sprite_size + 2
		var bar_y: float = pos.y + sprite_size / 2 + 3
		var hpbg: ColorRect = ColorRect.new()
		hpbg.size = Vector2(bar_w, 4)
		hpbg.position = Vector2(pos.x - bar_w / 2, bar_y)
		hpbg.color = Color(0.2, 0.2, 0.2, 0.8)
		unit_layer.add_child(hpbg)

		# HP bar fill
		var hp_pct: float = clampf(float(unit.current_hp) / float(unit.max_hp), 0.0, 1.0)
		var hp_color: Color
		if hp_pct > 0.5:
			hp_color = Color(0.18, 0.8, 0.44, 1)
		elif hp_pct > 0.25:
			hp_color = Color(0.953, 0.612, 0.071, 1)
		else:
			hp_color = Color(0.906, 0.298, 0.235, 1)
		var hpfill: ColorRect = ColorRect.new()
		hpfill.size = Vector2(bar_w * hp_pct, 4)
		hpfill.position = Vector2(pos.x - bar_w / 2, bar_y)
		hpfill.color = hp_color
		unit_layer.add_child(hpfill)

		# Star level
		var star_label: Label = Label.new()
		star_label.text = "★".repeat(unit.star_level)
		star_label.add_theme_font_size_override("font_size", 9)
		star_label.add_theme_color_override("font_color", Color(1, 0.843, 0, 1))
		star_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		star_label.position = Vector2(pos.x - 20, pos.y - sprite_size / 2 - 16)
		star_label.size = Vector2(40, 12)
		unit_layer.add_child(star_label)


static func _load_unit_texture(definition_id: String) -> Texture2D:
	var path: String = "res://assets/sprites/units/%s.png" % definition_id
	if ResourceLoader.exists(path):
		return load(path)
	return null


# ── Input Handling ──────────────────────────────────

func _input(event: InputEvent) -> void:
	if not event is InputEventMouseButton:
		return
	if not event.pressed or event.button_index != MOUSE_BUTTON_LEFT:
		return
	var state: Dictionary = Engine.get_state()
	if state.is_empty() or state.phase != "PREPARATION":
		return

	# Convert mouse position to hex coordinates
	var hex: Dictionary = HexUtils.pixel_to_hex(event.position.x, event.position.y)
	if hex.is_empty():
		return

	# Handle click — emit signal for the game screen to process
	get_parent()._on_board_clicked(hex)
