extends Control
## Shop panel — buy units, reroll, buy XP, end turn.

var _shop_slots: Array = []

@onready var slots_container: HBoxContainer = $SlotsContainer
@onready var reroll_btn: Button = $RerollBtn
@onready var buy_xp_btn: Button = $BuyXpBtn
@onready var end_turn_btn: Button = $EndTurnBtn
@onready var gold_label: Label = $GoldLabel


func _ready() -> void:
	reroll_btn.pressed.connect(_on_reroll)
	buy_xp_btn.pressed.connect(_on_buy_xp)
	end_turn_btn.pressed.connect(_on_end_turn)
	Engine.connect("phase_changed", _on_phase_changed)
	Engine.connect("game_started", _on_game_started)


func _on_game_started() -> void:
	_refresh_shop()


func _on_phase_changed(new_phase: String) -> void:
	if new_phase == "PREPARATION":
		_refresh_shop()
	visible = (new_phase == "PREPARATION")


func _refresh_shop() -> void:
	var state: Dictionary = Engine.get_state()
	if state.is_empty():
		return

	var human: Dictionary = Engine.get_human_player()
	if human.is_empty():
		return

	# Generate new shop
	_shop_slots = Shop.generate_shop(human)
	state.shop = _shop_slots
	Engine.game_state = state

	# Update gold display
	gold_label.text = "💰 %dg" % human.gold

	# Clear and rebuild slot display
	for child in slots_container.get_children():
		child.queue_free()

	for i in range(_shop_slots.size()):
		var slot: Dictionary = _shop_slots[i]
		if slot.is_empty():
			continue
		var unit: Dictionary = slot.unit
		var def: Dictionary = Units.get_def(unit.definition_id)

		var card: Panel = Panel.new()
		card.custom_minimum_size = Vector2(80, 110)

		var vbox: VBoxContainer = VBoxContainer.new()
		vbox.add_theme_constant_override("separation", 2)

		var name_lbl: Label = Label.new()
		name_lbl.text = def.get("name", "???")
		name_lbl.add_theme_font_size_override("font_size", 10)
		vbox.add_child(name_lbl)

		var cost_lbl: Label = Label.new()
		cost_lbl.text = "💰%d" % slot.cost
		cost_lbl.add_theme_font_size_override("font_size", 10)
		cost_lbl.add_theme_color_override("font_color", Color(1, 0.843, 0))
		vbox.add_child(cost_lbl)

		var buy_btn: Button = Button.new()
		buy_btn.text = "Buy"
		buy_btn.custom_minimum_size = Vector2(0, 24)
		buy_btn.pressed.connect(_on_buy_unit.bind(i))
		vbox.add_child(buy_btn)

		card.add_child(vbox)
		slots_container.add_child(card)


func _on_buy_unit(slot_index: int) -> void:
	var state: Dictionary = Engine.get_state()
	if state.is_empty():
		return

	var human: Dictionary = Engine.get_human_player()
	if human.is_empty():
		return

	var result: Dictionary = Shop.buy_unit(human, _shop_slots, slot_index)
	if result.is_empty():
		return  # purchase failed

	# Update player in game state
	var players: Array = state.players
	for i in range(players.size()):
		if players[i].is_human:
			players[i] = result.player
			break
	state.players = players
	_shop_slots = result.shop
	state.shop = _shop_slots
	Engine.game_state = state
	Engine.gold_changed.emit(result.player.gold)

	_refresh_shop.call_deferred()


func _on_reroll() -> void:
	var state: Dictionary = Engine.get_state()
	var human: Dictionary = Engine.get_human_player()
	var result: Dictionary = Shop.reroll_shop(human)
	if result.is_empty():
		return

	var players: Array = state.players
	for i in range(players.size()):
		if players[i].is_human:
			players[i] = result.player
			break
	state.players = players
	_shop_slots = result.shop
	state.shop = _shop_slots
	Engine.game_state = state
	Engine.gold_changed.emit(result.player.gold)

	for child in slots_container.get_children():
		child.queue_free()
	for i in range(_shop_slots.size()):
		# Rebuild cards
		pass
	_refresh_shop.call_deferred()


func _on_buy_xp() -> void:
	var state: Dictionary = Engine.get_state()
	var human: Dictionary = Engine.get_human_player()
	if human.gold < 4:
		return

	# Simple XP purchase — 4 gold for 4 XP
	human.gold -= 4
	human.xp += 4
	# Handle level-up
	while human.xp >= human.xp_to_level and human.level < 10:
		human.xp -= human.xp_to_level
		human.level += 1
		human.xp_to_level = GameState.get_level_xp_requirement(human.level)

	var players: Array = state.players
	for i in range(players.size()):
		if players[i].id == human.id:
			players[i] = human
			break
	state.players = players
	Engine.game_state = state
	Engine.gold_changed.emit(human.gold)


func _on_end_turn() -> void:
	Engine.game_state = StateMachine.transition(Engine.get_state(), "BATTLE")
	Engine.phase_changed.emit("BATTLE")
