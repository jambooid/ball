extends RefCounted
class_name GameState

# ─── Constants ───────────────────────────────────────────

const BOARD_COLS: int = 7
const BOARD_ROWS: int = 8

const XP_TABLE: Dictionary = {
	1: 4,
	2: 8,
	3: 12,
	4: 18,
	5: 24,
	6: 30,
	7: 36,
	8: 44,
	9: 52,
}

const AI_PERSONAS: Array[String] = [
	"aggressive",
	"economy",
	"balanced",
	"synergy_hunter",
	"flexible",
]

static var _id_counter: int = 0

# ─── ID Generation ───────────────────────────────────────

static func _generate_uid(prefix: String) -> String:
	_id_counter += 1
	var rng = RandomNumberGenerator.new()
	rng.randomize()
	var chars = "0123456789abcdef"
	var parts: Array[String] = []
	# 8-4-4-4-12 dashed token
	for i in range(36):
		if i == 8 or i == 13 or i == 18 or i == 23:
			parts.append("-")
			continue
		if i == 14:
			parts.append("4")
			continue
		if i == 19:
			var r = rng.randi() % 16
			parts.append(chars[(r & 0x3) | 0x8])
			continue
		var r = (_id_counter + rng.randi() % 16) % 16
		parts.append(chars[r])
	return prefix + "_" + "".join(parts)

# ─── XP ──────────────────────────────────────────────────

static func get_level_xp_requirement(level: int) -> int:
	return XP_TABLE.get(level, 0)

# ─── Unit Creation ───────────────────────────────────────

static func create_unit(def: Dictionary, owner_id: String, star_level: int = 1) -> Dictionary:
	var multiplier: int = int(pow(2, star_level - 1))
	var ability_copy = null
	if def.has("ability") and def.get("ability") != null:
		ability_copy = def.get("ability").duplicate(true)

	return {
		"id": _generate_uid(def.get("id", "unit")),
		"definition_id": def.get("id", ""),
		"owner_id": owner_id,
		"position": null,
		"current_hp": def.get("base_hp", 0) * multiplier,
		"max_hp": def.get("base_hp", 0) * multiplier,
		"attack_damage": def.get("base_attack", 0) * multiplier,
		"armor": def.get("base_armor", 0),
		"attack_speed": def.get("attack_speed", 1.0),
		"attack_range": def.get("attack_range", 1),
		"mana": 0,
		"max_mana": 100,
		"star_level": star_level,
		"ability": ability_copy,
		"jump_to_backline": def.get("jump_to_backline", false),
		"asset_path": def.get("asset_path", ""),
		"dodge_chance": 0,
		"crit_chance": 0,
		"crit_damage_bonus": 0,
		"spell_power_bonus": 0,
		"attack_speed_bonus": 0,
	}

# ─── Synergy Bonuses ─────────────────────────────────────

static func apply_synergy_bonuses(unit: Dictionary, bonuses: Array) -> Dictionary:
	if bonuses.is_empty():
		return unit

	var total_attack_bonus: int = 0
	var total_armor_bonus: int = 0
	var total_hp_bonus: int = 0
	var total_max_hp_percent: int = 0
	var total_dodge_chance: int = 0
	var total_crit_chance: int = 0
	var total_crit_damage_bonus: int = 0
	var total_spell_power_bonus: int = 0
	var total_attack_speed_bonus: int = 0

	for b in bonuses:
		total_attack_bonus += maxi(b.get("attack_bonus", 0), b.get("atk", 0))
		total_armor_bonus += maxi(b.get("armor_bonus", 0), b.get("arm", 0))
		total_hp_bonus += maxi(b.get("hp_bonus", 0), b.get("hp", 0))
		total_max_hp_percent += maxi(b.get("max_hp_bonus", 0), b.get("maxhp", 0))
		total_dodge_chance += maxi(b.get("dodge_chance", 0), b.get("dodge", 0))
		total_crit_chance += maxi(b.get("crit_chance", 0), b.get("crit", 0))
		total_crit_damage_bonus += maxi(b.get("crit_damage_bonus", 0), b.get("cdmg", 0))
		total_spell_power_bonus += maxi(b.get("spell_power_bonus", 0), b.get("sp", 0))
		total_attack_speed_bonus += maxi(b.get("attack_speed_bonus", 0), b.get("aspd", 0))

	var base_max_hp: int = unit.get("max_hp", 0)
	var hp_from_percent: int = roundi(float(base_max_hp) * total_max_hp_percent / 100.0)
	var new_max_hp: int = base_max_hp + total_hp_bonus + hp_from_percent
	var hp_ratio: float = float(unit.get("current_hp", 0)) / float(base_max_hp) if base_max_hp > 0 else 1.0
	var new_current_hp: int = mini(roundi(float(new_max_hp) * hp_ratio), new_max_hp)

	var result: Dictionary = unit.duplicate(true)
	result["attack_damage"] = unit.get("attack_damage", 0) + total_attack_bonus
	result["armor"] = unit.get("armor", 0) + total_armor_bonus
	result["max_hp"] = new_max_hp
	result["current_hp"] = new_current_hp
	result["dodge_chance"] = unit.get("dodge_chance", 0) + total_dodge_chance
	result["crit_chance"] = unit.get("crit_chance", 0) + total_crit_chance
	result["crit_damage_bonus"] = unit.get("crit_damage_bonus", 0) + total_crit_damage_bonus
	result["spell_power_bonus"] = unit.get("spell_power_bonus", 0) + total_spell_power_bonus
	result["attack_speed_bonus"] = unit.get("attack_speed_bonus", 0) + total_attack_speed_bonus

	return result

# ─── Initial State ───────────────────────────────────────

static func create_initial_state() -> Dictionary:
	var human: Dictionary = {
		"id": _generate_uid("player"),
		"name": "You",
		"is_human": true,
		"hp": 100,
		"gold": 3,
		"level": 1,
		"xp": 0,
		"xp_to_level": get_level_xp_requirement(1),
		"bench": [],
		"board": [],
		"synergies": [],
		"status": "alive",
		"win_streak": 0,
		"loss_streak": 0,
		"last_opponent_id": null,
	}

	var players: Array = [human]

	for i in range(AI_PERSONAS.size()):
		var persona: String = AI_PERSONAS[i]
		var ai_player: Dictionary = {
			"id": _generate_uid("player"),
			"name": "AI " + persona,
			"is_human": false,
			"hp": 100,
			"gold": 3,
			"level": 1,
			"xp": 0,
			"xp_to_level": get_level_xp_requirement(1),
			"bench": [],
			"board": [],
			"synergies": [],
			"status": "alive",
			"persona": persona,
			"win_streak": 0,
			"loss_streak": 0,
			"last_opponent_id": null,
		}
		players.append(ai_player)

	return {
		"phase": "LOBBY",
		"round": 0,
		"players": players,
		"human_player_id": human.get("id"),
		"shop": [],
		"global_timer": 0,
		"battle_events": [],
		"battle_tick": 0,
		"winner": null,
	}

# ─── Immutability Helpers ────────────────────────────────

static func update_player(player: Dictionary, changes: Dictionary) -> Dictionary:
	var result: Dictionary = player.duplicate(true)
	for key in changes:
		result[key] = changes[key]
	return result

static func update_unit(unit: Dictionary, changes: Dictionary) -> Dictionary:
	var result: Dictionary = unit.duplicate(true)
	for key in changes:
		result[key] = changes[key]
	return result

static func add_gold(player: Dictionary, amount: int) -> Dictionary:
	var result: Dictionary = player.duplicate(true)
	result["gold"] = player.get("gold", 0) + amount
	return result

static func spend_gold(player: Dictionary, amount: int) -> Dictionary:
	var result: Dictionary = player.duplicate(true)
	result["gold"] = player.get("gold", 0) - amount
	return result

static func update_players(state: Dictionary, player_id: String, changes: Dictionary) -> Dictionary:
	var result: Dictionary = state.duplicate(true)
	var new_players: Array = []
	for p in result["players"]:
		if p.get("id", "") == player_id:
			new_players.append(update_player(p, changes))
		else:
			new_players.append(p)
	result["players"] = new_players
	return result

# ─── Hex Functions ───────────────────────────────────────

static func hex_neighbors(hex: Dictionary) -> Array:
	var is_even_row: bool = (hex.get("r", 0) % 2) == 0
	var offsets: Array
	if is_even_row:
		offsets = [[1, 0], [0, -1], [-1, -1], [-1, 0], [-1, 1], [0, 1]]
	else:
		offsets = [[1, 0], [1, -1], [0, -1], [-1, 0], [0, 1], [1, 1]]

	var neighbors: Array = []
	for offset in offsets:
		neighbors.append({"q": hex.get("q") + offset[0], "r": hex.get("r") + offset[1]})
	return neighbors

## Convert offset (odd-r) to cube coordinates (x, y, z)
static func _offset_to_cube(hex: Dictionary) -> Array:
	var hq: int = hex.get("q", 0)
	var hr: int = hex.get("r", 0)
	var x: float = float(hq) - float(hr - (hr & 1)) / 2.0
	var z: float = float(hr)
	var y: float = -x - z
	return [x, y, z]

static func hex_distance(a: Dictionary, b: Dictionary) -> int:
	var ac: Array = _offset_to_cube(a)
	var bc: Array = _offset_to_cube(b)
	var dist: float = max(abs(ac[0] - bc[0]), max(abs(ac[1] - bc[1]), abs(ac[2] - bc[2])))
	return int(dist)

static func is_hex_on_board(hex: Dictionary) -> bool:
	var q: int = hex.get("q", -1)
	var r: int = hex.get("r", -1)
	return q >= 0 and q < BOARD_COLS and r >= 0 and r < BOARD_ROWS

static func create_board_tiles() -> Array:
	var tiles: Array = []
	for q in range(BOARD_COLS):
		for r in range(BOARD_ROWS):
			tiles.append({"q": q, "r": r})
	return tiles

static func hex_key(hex: Dictionary) -> String:
	return str(hex.get("q", 0)) + "," + str(hex.get("r", 0))

static func hex_equals(a: Dictionary, b: Dictionary) -> bool:
	var aq: int = a.get("q", -1)
	var ar: int = a.get("r", -1)
	var bq: int = b.get("q", -2)
	var br: int = b.get("r", -2)
	return aq == bq and ar == br

static func hexes_in_range(center: Dictionary, range_val: int) -> Array:
	var results: Array = []
	for dq in range(-range_val, range_val + 1):
		var dr_start: int = max(-range_val, -dq - range_val)
		var dr_end: int = min(range_val, -dq + range_val)
		for dr in range(dr_start, dr_end + 1):
			var h: Dictionary = {"q": center.get("q") + dq, "r": center.get("r") + dr}
			if is_hex_on_board(h) and hex_distance(center, h) <= range_val:
				results.append(h)
	return results

static func get_player_side_hexes(player_index: int) -> Array:
	var tiles: Array = []
	var row_start: int = 0
	var row_end: int = 3
	if player_index == 1:
		row_start = 4
		row_end = 7
	for q in range(BOARD_COLS):
		for r in range(row_start, row_end + 1):
			tiles.append({"q": q, "r": r})
	return tiles
