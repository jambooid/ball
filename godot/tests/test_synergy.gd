extends GutTest
## Tests for the Synergy system — race and class combo bonuses.
## The synergy.gd file uses `extends RefCounted` without class_name,
## so we preload the script to access its static methods.

const Synergy = preload("res://scripts/engine/synergy.gd")

# ─── get_synergy ────────────────────────────────────────────────────────────

func test_finds_race_synergy() -> void:
	var result := Synergy.get_synergy("race", "Human")
	assert_false(result.is_empty(), "Should find Human race synergy")
	assert_eq(result.name, "Human")
	assert_eq(result.type, "race")
	assert_true(result.has("thresholds"), "Synergy should have thresholds")
	assert_gt(result.thresholds.size(), 0, "Human should have at least 1 threshold")

func test_finds_class_synergy() -> void:
	var result := Synergy.get_synergy("class", "Warrior")
	assert_false(result.is_empty(), "Should find Warrior class synergy")
	assert_eq(result.name, "Warrior")
	assert_eq(result.type, "class")
	assert_true(result.has("thresholds"), "Synergy should have thresholds")

func test_returns_empty_for_unknown() -> void:
	var result := Synergy.get_synergy("race", "Unknown")
	assert_true(result.is_empty(), "Unknown race should return empty Dictionary")

# ─── match_synergy ──────────────────────────────────────────────────────────

func test_no_match_below_threshold() -> void:
	# Human threshold starts at count=2, so count=1 should return empty
	var result := Synergy.match_synergy("race", "Human", 1)
	assert_true(result.is_empty(), "Count 1 below Human threshold of 2 should return empty")

func test_matches_at_threshold() -> void:
	var result := Synergy.match_synergy("race", "Human", 2)
	assert_false(result.is_empty(), "Count 2 should match Human threshold")
	assert_eq(result.type, "race")
	assert_eq(result.name, "Human")
	assert_eq(result.active_level, 1, "First threshold should be level 1")
	assert_true(result.has("threshold"), "Should include threshold details")

func test_higher_count_matches_higher_threshold() -> void:
	# Human thresholds: count=2 (level 1), count=4 (level 2), count=6 (level 3)
	var result := Synergy.match_synergy("race", "Human", 4)
	assert_false(result.is_empty(), "Count 4 should match Human level 2")
	assert_eq(result.active_level, 2, "4 Humans should activate level 2 synergy")

# ─── calculate_synergies ────────────────────────────────────────────────────

func test_empty_board_returns_empty() -> void:
	var results := Synergy.calculate_synergies([])
	assert_eq(results.size(), 0, "Empty board should return no synergies")

func test_2_humans_returns_human_synergy() -> void:
	# Two Human units meet the Human threshold of count=2
	var units: Array = [
		{ definition_id = "human_warrior" },
		{ definition_id = "human_tank" },
	]
	var results := Synergy.calculate_synergies(units)
	assert_gt(results.size(), 0, "2 Humans should activate Human synergy")

	var found_human := false
	for r in results:
		if r.name == "Human" and r.type == "race":
			found_human = true
			assert_eq(r.active_level, 1, "2 Humans should be level 1")
			break
	assert_true(found_human, "Should find Human race synergy in results")

func test_mixed_races_and_classes() -> void:
	# human_warrior (Human, Warrior) + human_tank (Human, Tank) + orc_warrior (Orc, Warrior)
	# = 2 Humans + 2 Warriors → both synergies should be active
	var units: Array = [
		{ definition_id = "human_warrior" },
		{ definition_id = "human_tank" },
		{ definition_id = "orc_warrior" },
	]
	var results := Synergy.calculate_synergies(units)
	assert_eq(results.size(), 2, "Should have 2 active synergies (Human race + Warrior class)")

	var has_human := false
	var has_warrior := false
	for r in results:
		if r.name == "Human" and r.type == "race":
			has_human = true
		if r.name == "Warrior" and r.type == "class":
			has_warrior = true
		assert_gt(r.active_level, 0, "Active synergies should have level >= 1")

	assert_true(has_human, "2 Humans should trigger Human race synergy")
	assert_true(has_warrior, "2 Warriors should trigger Warrior class synergy")
