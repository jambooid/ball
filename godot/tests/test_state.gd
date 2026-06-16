extends GutTest

# ═══════════════════════════════════════════════════════════════
# ── create_unit ───────────────────────────────────────────────
# ═══════════════════════════════════════════════════════════════

func test_creates_from_definition() -> void:
	var def: Dictionary = Units.get_def("human_warrior")
	var unit: Dictionary = GameState.create_unit(def, "player_1", 1)

	assert_eq(unit["definition_id"], "human_warrior", "definition_id should match")
	assert_eq(unit["owner_id"], "player_1", "owner_id should match")
	assert_eq(unit["star_level"], 1, "star_level should be 1")

func test_sets_base_stats() -> void:
	var def: Dictionary = Units.get_def("human_warrior")
	var unit: Dictionary = GameState.create_unit(def, "p1", 1)

	assert_eq(unit["max_hp"], def["hp"], "max_hp should match definition base_hp")
	assert_eq(unit["attack_damage"], def["atk"], "attack_damage should match definition base_attack")
	assert_eq(unit["armor"], def["arm"], "armor should match definition base_armor")

func test_starts_with_0_mana() -> void:
	var def: Dictionary = Units.get_def("human_warrior")
	var unit: Dictionary = GameState.create_unit(def, "p1", 1)

	assert_eq(unit["mana"], 0, "Unit should start with 0 mana")
	assert_eq(unit["max_mana"], 100, "max_mana should be 100")

func test_generates_unique_ids() -> void:
	var def: Dictionary = Units.get_def("human_warrior")
	var u1: Dictionary = GameState.create_unit(def, "p1", 1)
	var u2: Dictionary = GameState.create_unit(def, "p1", 1)

	assert_ne(u1["id"], u2["id"], "Two units should have different IDs")

func test_starts_bench_position_null() -> void:
	var def: Dictionary = Units.get_def("human_warrior")
	var unit: Dictionary = GameState.create_unit(def, "p1", 1)

	assert_null(unit["position"], "Unit should start with null position (on bench)")

func test_1_star_multiplier_x1() -> void:
	var def: Dictionary = Units.get_def("human_warrior")
	var unit: Dictionary = GameState.create_unit(def, "p1", 1)

	assert_eq(unit["current_hp"], def["hp"], "1-star HP should equal base HP")
	assert_eq(unit["max_hp"], def["hp"], "1-star max_hp should equal base HP")
	assert_eq(unit["attack_damage"], def["atk"], "1-star attack should equal base attack")

func test_2_star_multiplier_x2() -> void:
	var def: Dictionary = Units.get_def("human_warrior")
	var unit: Dictionary = GameState.create_unit(def, "p1", 2)

	assert_eq(unit["current_hp"], def["hp"] * 2, "2-star HP should be base HP * 2")
	assert_eq(unit["max_hp"], def["hp"] * 2, "2-star max_hp should be base HP * 2")
	assert_eq(unit["attack_damage"], def["atk"] * 2, "2-star attack should be base attack * 2")

func test_3_star_multiplier_x4() -> void:
	var def: Dictionary = Units.get_def("human_warrior")
	var unit: Dictionary = GameState.create_unit(def, "p1", 3)

	assert_eq(unit["current_hp"], def["hp"] * 4, "3-star HP should be base HP * 4")
	assert_eq(unit["max_hp"], def["hp"] * 4, "3-star max_hp should be base HP * 4")
	assert_eq(unit["attack_damage"], def["atk"] * 4, "3-star attack should be base attack * 4")

# ═══════════════════════════════════════════════════════════════
# ── apply_synergy_bonuses ─────────────────────────────────────
# ═══════════════════════════════════════════════════════════════

func test_applies_hp_attack_armor_cumulatively() -> void:
	var def: Dictionary = Units.get_def("human_warrior")
	var unit: Dictionary = GameState.create_unit(def, "p1", 1)

	var bonuses: Array = [
		{"attack_bonus": 5, "armor_bonus": 2, "hp_bonus": 100},
		{"attack_bonus": 5, "armor_bonus": 3, "hp_bonus": 100},
	]

	var result: Dictionary = GameState.apply_synergy_bonuses(unit, bonuses)

	assert_eq(result["attack_damage"], unit["attack_damage"] + 10, "Attack should increase by total (5+5)=10")
	assert_eq(result["armor"], unit["armor"] + 5, "Armor should increase by total (2+3)=5")
	assert_eq(result["max_hp"], unit["max_hp"] + 200, "max_hp should increase by total (100+100)=200")

func test_handles_damaged_unit_hp_correctly() -> void:
	var def: Dictionary = Units.get_def("human_warrior")
	var unit: Dictionary = GameState.create_unit(def, "p1", 1)
	# Damage the unit to half HP
	unit["current_hp"] = unit["max_hp"] / 2
	var half_hp: int = unit["current_hp"]

	var bonuses: Array = [
		{"hp_bonus": 100}  # +100 max HP
	]

	var result: Dictionary = GameState.apply_synergy_bonuses(unit, bonuses)

	# max_hp increases by 100, current_hp should be proportionally scaled
	assert_eq(result["max_hp"], unit["max_hp"] + 100, "max_hp should increase by 100")
	# At half HP, after max_hp increases: new_current = ceil(new_max * 0.5)
	# Original max was 120, half = 60. New max = 220. 220 * 0.5 = 110.
	assert_eq(result["current_hp"], 110, "current_hp should scale proportionally with max_hp increase")

func test_handles_alternate_bonus_keys() -> void:
	var def: Dictionary = Units.get_def("human_warrior")
	var unit: Dictionary = GameState.create_unit(def, "p1", 1)

	# Use the alternate short keys (atk, arm, hp, dodge, crit, cdmg, sp, aspd)
	var bonuses: Array = [
		{"atk": 3, "arm": 2, "hp": 50, "dodge": 10, "crit": 5, "cdmg": 15, "sp": 8, "aspd": 12}
	]

	var result: Dictionary = GameState.apply_synergy_bonuses(unit, bonuses)

	assert_eq(result["attack_damage"], unit["attack_damage"] + 3, "Attack should increase by atk bonus")
	assert_eq(result["armor"], unit["armor"] + 2, "Armor should increase by arm bonus")
	assert_eq(result["max_hp"], unit["max_hp"] + 50, "max_hp should increase by hp bonus")
	assert_eq(result["dodge_chance"], unit["dodge_chance"] + 10, "Dodge chance should increase")
	assert_eq(result["crit_chance"], unit["crit_chance"] + 5, "Crit chance should increase")
	assert_eq(result["crit_damage_bonus"], unit["crit_damage_bonus"] + 15, "Crit damage bonus should increase")
	assert_eq(result["spell_power_bonus"], unit["spell_power_bonus"] + 8, "Spell power bonus should increase")
	assert_eq(result["attack_speed_bonus"], unit["attack_speed_bonus"] + 12, "Attack speed bonus should increase")

func test_returns_identity_when_no_bonuses() -> void:
	var def: Dictionary = Units.get_def("human_warrior")
	var unit: Dictionary = GameState.create_unit(def, "p1", 1)

	var result: Dictionary = GameState.apply_synergy_bonuses(unit, [])

	assert_eq(result["id"], unit["id"], "ID should be unchanged")
	assert_eq(result["definition_id"], unit["definition_id"], "definition_id should be unchanged")
	assert_eq(result["max_hp"], unit["max_hp"], "max_hp should be unchanged")
	assert_eq(result["attack_damage"], unit["attack_damage"], "attack_damage should be unchanged")
	assert_eq(result["armor"], unit["armor"], "armor should be unchanged")

# ═══════════════════════════════════════════════════════════════
# ── get_level_xp_requirement ──────────────────────────────────
# ═══════════════════════════════════════════════════════════════

func test_level_1_requires_4() -> void:
	assert_eq(GameState.get_level_xp_requirement(1), 4, "Level 1 should require 4 XP")

func test_level_6_requires_30() -> void:
	assert_eq(GameState.get_level_xp_requirement(6), 30, "Level 6 should require 30 XP")

func test_level_10_plus_returns_0() -> void:
	assert_eq(GameState.get_level_xp_requirement(10), 0, "Level 10 should return 0 (not in table)")
	assert_eq(GameState.get_level_xp_requirement(11), 0, "Level 11 should return 0 (not in table)")
	assert_eq(GameState.get_level_xp_requirement(99), 0, "Level 99 should return 0 (not in table)")

# ═══════════════════════════════════════════════════════════════
# ── create_initial_state ──────────────────────────────────────
# ═══════════════════════════════════════════════════════════════

func test_6_players() -> void:
	var state: Dictionary = GameState.create_initial_state()
	var players: Array = state["players"]

	assert_eq(players.size(), 6, "Should have 6 players (1 human + 5 AI)")

	var human_count: int = 0
	var ai_count: int = 0
	for p in players:
		if p["is_human"]:
			human_count += 1
		else:
			ai_count += 1

	assert_eq(human_count, 1, "Should have exactly 1 human player")
	assert_eq(ai_count, 5, "Should have exactly 5 AI players")

func test_starts_in_lobby() -> void:
	var state: Dictionary = GameState.create_initial_state()

	assert_eq(state["phase"], "LOBBY", "Initial phase should be LOBBY")
	assert_eq(state["round"], 0, "Initial round should be 0")

func test_human_starts_level_1() -> void:
	var state: Dictionary = GameState.create_initial_state()
	var players: Array = state["players"]

	var human: Dictionary = Dictionary()
	for p in players:
		if p["is_human"]:
			human = p
			break

	assert_not_null(human, "Human player should exist")
	assert_eq(human["level"], 1, "Human should start at level 1")
	assert_eq(human["xp"], 0, "Human should start with 0 XP")
	assert_eq(human["gold"], 3, "Human should start with 3 gold")
	assert_eq(human["hp"], 100, "Human should start with 100 HP")
