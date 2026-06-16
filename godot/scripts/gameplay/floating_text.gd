extends Label
## Floating damage/heal text that rises and fades.

var _life: int = 40
var _speed: float = -0.5

func _ready() -> void:
	# Larger font for visibility
	add_theme_font_size_override("font_size", 13)
	horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER


func _process(_delta: float) -> void:
	_life -= 1
	position.y += _speed
	if _life <= 0:
		queue_free()
	modulate.a = clampf(float(_life) / 20.0, 0.0, 1.0)


static func create(parent: Node, pos: Vector2, text: String, color: Color, speed: float = -0.5) -> void:
	var ft: Node = load("res://scenes/floating_text.tscn").instantiate()
	ft.position = pos
	ft.text = text
	ft.add_theme_color_override("font_color", color)
	ft._speed = speed
	parent.add_child(ft)
