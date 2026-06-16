extends Node
## Engine Autoload — global game state + signal bus
## Replaces Zustand gameStore in the TS version.

# ── Signals ────────────────────────────────────────
signal phase_changed(new_phase: String)
signal round_changed(new_round: int)
signal gold_changed(new_gold: int)
signal hp_changed(new_hp: int, max_hp: int)
signal unit_damaged(source: String, target: String, damage: int, is_crit: bool, is_dodge: bool)
signal unit_died(unit_id: String)
signal unit_healed(unit_id: String, amount: int)
signal battle_event_created(event: Dictionary)
signal shop_refreshed(slots: Array)
signal game_started()
signal game_over(winner_name: String)

# ── Game State ─────────────────────────────────────
var game_state: Dictionary = {}
var is_running: bool = false
var selected_unit_id: String = ""

# ── Unit ID counter ────────────────────────────────
var _uid_counter: int = 0

func _ready() -> void:
	_uid_counter = randi() % 10000

func uid(prefix: String) -> String:
	_uid_counter += 1
	return "%s_%d_%d" % [prefix, _uid_counter, randi() % 10000]

# ── Public API ─────────────────────────────────────

func get_state() -> Dictionary:
	return game_state

func set_state(new_state: Dictionary) -> void:
	game_state = new_state

func get_human_player() -> Dictionary:
	for p in game_state.players:
		if p.is_human:
			return p
	return {}

func get_player_by_id(player_id: String) -> Dictionary:
	for p in game_state.players:
		if p.id == player_id:
			return p
	return {}

func get_unit_by_id(unit_id: String) -> Dictionary:
	for p in game_state.players:
		for u in p.board + p.bench:
			if u.id == unit_id:
				return u
	return {}

func update_player(player_id: String, changes: Dictionary) -> void:
	var players = game_state.players
	for i in range(players.size()):
		if players[i].id == player_id:
			for key in changes:
				players[i][key] = changes[key]
			break
	game_state.players = players  # trigger any watchers
	# Emit specific signals based on what changed
	if changes.has("gold"):
		gold_changed.emit(players[_find_player_index(player_id)].gold)
	if changes.has("hp"):
		var p = players[_find_player_index(player_id)]
		hp_changed.emit(p.hp, 100)

func update_unit(unit_id: String, changes: Dictionary) -> void:
	for p in game_state.players:
		for i in range(p.board.size()):
			if p.board[i].id == unit_id:
				for key in changes:
					p.board[i][key] = changes[key]
				return
		for i in range(p.bench.size()):
			if p.bench[i].id == unit_id:
				for key in changes:
					p.bench[i][key] = changes[key]
				return

func _find_player_index(player_id: String) -> int:
	for i in range(game_state.players.size()):
		if game_state.players[i].id == player_id:
			return i
	return -1
