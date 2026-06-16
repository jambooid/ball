extends Control
## Top bar — shows round, phase, timer, HP, gold.

@onready var round_label: Label = $RoundLabel
@onready var phase_label: Label = $PhaseLabel
@onready var hp_label: Label = $HPLabel
@onready var gold_label: Label = $GoldLabel


func _ready() -> void:
	Engine.connect("phase_changed", _on_phase_changed)
	Engine.connect("round_changed", _on_round_changed)
	Engine.connect("gold_changed", _on_gold_changed)
	Engine.connect("hp_changed", _on_hp_changed)


func _process(_delta: float) -> void:
	var state: Dictionary = Engine.get_state()
	if state.is_empty():
		return

	# Update timer display (in seconds)
	var timer_ms: float = float(state.get("global_timer", 0))
	var seconds: int = ceili(timer_ms / 1000.0)
	phase_label.text = "%s %ds" % [state.phase, seconds]


func _on_phase_changed(new_phase: String) -> void:
	phase_label.text = new_phase


func _on_round_changed(new_round: int) -> void:
	round_label.text = "Round %d" % new_round


func _on_gold_changed(new_gold: int) -> void:
	gold_label.text = "💰 %dg" % new_gold


func _on_hp_changed(hp: int, _max_hp: int) -> void:
	hp_label.text = "❤️ %d" % hp
