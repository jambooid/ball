extends GutTest

# ── Helper ─────────────────────────────────────────────────────

func make_unit(def_id: String, owner_id: String, q: int, r: int) -> Dictionary:
	var unit: Dictionary = GameState.create_unit(Units.get_def(def_id), owner_id, 1)
	unit["position"] = {"q": q, "r": r}
	return unit

# ═══════════════════════════════════════════════════════════════
# ── calculate_damage ──────────────────────────────────────────
# ═══════════════════════════════════════════════════════════════

func test_reduces_damage_by_armor() -> void:
	var result: int = Combat.calculate_damage(50, 10)
	assert_lt(result, 50, "Damage with 10 armor should be less than raw 50")
	assert_gt(result, 0, "Damage should be positive")

func test_minimum_damage_is_1() -> void:
	var result: int = Combat.calculate_damage(1, 100)
	assert_gt(result, 0, "Damage should be at least 1 even with high armor")

func test_has_variance() -> void:
	var results: Array = []
	for i in range(50):
		results.append(Combat.calculate_damage(50, 10))
	# Check that not all results are identical (variance should produce variation)
	var first: int = results[0]
	var all_same: bool = true
	for r in results:
		if r != first:
			all_same = false
			break
	assert_true(not all_same, "Damage results should have variation over 50 calls")

# ═══════════════════════════════════════════════════════════════
# ── resolve_assassin_jumps ────────────────────────────────────
# ═══════════════════════════════════════════════════════════════

func test_jumps_assassin_to_enemy_backline() -> void:
	var assassin: Dictionary = make_unit("human_assassin", "p1", 3, 4)
	var enemy: Dictionary = make_unit("human_warrior", "p2", 3, 0)

	var result: Array = Combat.resolve_assassin_jumps([assassin], [enemy])

	assert_eq(result.size(), 1, "Should return 1 unit")
	var jumped: Dictionary = result[0]
	var pos: Dictionary = jumped["position"]
	assert_not_null(pos, "Unit should still have a position")
	# After jumping toward backline (row 0), the row should decrease
	assert_lt(pos["r"], 4, "Assassin should move toward enemy backline (row 3 or lower)")

func test_does_not_move_non_assassins() -> void:
	var warrior: Dictionary = make_unit("human_warrior", "p1", 3, 4)
	var enemy: Dictionary = make_unit("elf_archer", "p2", 3, 0)

	var result: Array = Combat.resolve_assassin_jumps([warrior], [enemy])

	assert_eq(result.size(), 1, "Should return 1 unit")
	var unit: Dictionary = result[0]
	assert_eq(unit["position"]["q"], 3, "Warrior should keep original q")
	assert_eq(unit["position"]["r"], 4, "Warrior should keep original r")

# ═══════════════════════════════════════════════════════════════
# ── resolve_combat_tick ───────────────────────────────────────
# ═══════════════════════════════════════════════════════════════

func test_returns_events() -> void:
	var unit_a: Dictionary = make_unit("human_warrior", "p1", 2, 1)
	var unit_b: Dictionary = make_unit("elf_tank", "p2", 2, 6)

	var result: Dictionary = Combat.resolve_combat_tick([unit_a], [unit_b], 0)

	assert_true(result.has("team_a"), "Result should have team_a")
	assert_true(result.has("team_b"), "Result should have team_b")
	assert_true(result.has("events"), "Result should have events")
	assert_true(result.has("cooldowns_a"), "Result should have cooldowns_a")
	assert_true(result.has("cooldowns_b"), "Result should have cooldowns_b")

	# team_a and team_b should be arrays
	assert_true(typeof(result["team_a"]) == TYPE_ARRAY, "team_a should be an array")
	assert_true(typeof(result["team_b"]) == TYPE_ARRAY, "team_b should be an array")
	assert_true(typeof(result["events"]) == TYPE_ARRAY, "events should be an array")

func test_units_in_range_can_deal_damage() -> void:
	var warrior: Dictionary = make_unit("human_warrior", "p1", 3, 1)
	var tank: Dictionary = make_unit("human_tank", "p2", 3, 0)

	# They are distance 1 apart, both attack_range 1, so they should fight
	var result: Dictionary = Combat.resolve_combat_tick([warrior], [tank], 0)

	# The tank should be on team_b
	var team_b: Array = result["team_b"]
	assert_eq(team_b.size(), 1, "team_b should still have 1 unit")
	var damaged_tank: Dictionary = team_b[0]
	# Tank hp should decrease from warrior attack
	var original_tank: Dictionary = make_unit("human_tank", "p2", 3, 0)
	assert_lt(damaged_tank["current_hp"], original_tank["max_hp"], "Tank HP should decrease from taking damage")
