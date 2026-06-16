extends GutTest

# ── Helper ─────────────────────────────────────────────────────

func make_player(gold_val: int = 0, win_streak_val: int = 0, loss_streak_val: int = 0, level_val: int = 1, xp_val: int = 0) -> Dictionary:
	return {
		"gold": gold_val,
		"level": level_val,
		"xp": xp_val,
		"xp_to_level": GameState.get_level_xp_requirement(level_val),
		"win_streak": win_streak_val,
		"loss_streak": loss_streak_val,
	}

# ═══════════════════════════════════════════════════════════════
# ── calculate_interest ────────────────────────────────────────
# ═══════════════════════════════════════════════════════════════

func test_interest_0_when_under_10_gold() -> void:
	assert_eq(Economy.calculate_interest(9), 0, "Interest should be 0 when gold < 10")
	assert_eq(Economy.calculate_interest(0), 0, "Interest should be 0 with 0 gold")
	assert_eq(Economy.calculate_interest(5), 0, "Interest should be 0 with 5 gold")

func test_interest_10_percent_floored() -> void:
	assert_eq(Economy.calculate_interest(10), 1, "Interest should be floor(10/10) = 1")
	assert_eq(Economy.calculate_interest(19), 1, "Interest should be floor(19/10) = 1")
	assert_eq(Economy.calculate_interest(20), 2, "Interest should be floor(20/10) = 2")
	assert_eq(Economy.calculate_interest(45), 4, "Interest should be floor(45/10) = 4")

func test_interest_capped_at_5() -> void:
	assert_eq(Economy.calculate_interest(50), 5, "Interest should be capped at 5 for 50 gold")
	assert_eq(Economy.calculate_interest(60), 5, "Interest should be capped at 5 for 60 gold")
	assert_eq(Economy.calculate_interest(100), 5, "Interest should be capped at 5 for 100 gold")

# ═══════════════════════════════════════════════════════════════
# ── get_streak_bonus ──────────────────────────────────────────
# ═══════════════════════════════════════════════════════════════

func test_no_streak() -> void:
	assert_eq(Economy.get_streak_bonus(0), 0, "Streak 0 should give 0 bonus")
	assert_eq(Economy.get_streak_bonus(1), 0, "Streak 1 should give 0 bonus")

func test_streak_2_3() -> void:
	assert_eq(Economy.get_streak_bonus(2), 1, "Streak 2 should give 1 bonus")
	assert_eq(Economy.get_streak_bonus(3), 1, "Streak 3 should give 1 bonus")

func test_streak_4_to_6() -> void:
	assert_eq(Economy.get_streak_bonus(4), 2, "Streak 4 should give 2 bonus")
	assert_eq(Economy.get_streak_bonus(5), 2, "Streak 5 should give 2 bonus")
	assert_eq(Economy.get_streak_bonus(6), 2, "Streak 6 should give 2 bonus")

func test_streak_7_plus() -> void:
	assert_eq(Economy.get_streak_bonus(7), 3, "Streak 7 should give 3 bonus")
	assert_eq(Economy.get_streak_bonus(10), 3, "Streak 10 should give 3 bonus")
	assert_eq(Economy.get_streak_bonus(20), 3, "Streak 20 should give 3 bonus")

# ═══════════════════════════════════════════════════════════════
# ── calculate_income ──────────────────────────────────────────
# ═══════════════════════════════════════════════════════════════

func test_base_income() -> void:
	var player: Dictionary = make_player(0, 0, 0)  # 0 gold, no streak
	var income: int = Economy.calculate_income(player, false)
	assert_eq(income, 5, "Base income should be 5 with no gold/no streak/loss")

func test_income_with_interest() -> void:
	var player: Dictionary = make_player(30, 0, 0)  # 30 gold → interest 3
	var income: int = Economy.calculate_income(player, false)
	# base 5 + interest 3 + streak 0 + win 0 = 8
	assert_eq(income, 8, "Income should be 5 + 3 (interest) = 8")

func test_income_with_win_bonus() -> void:
	var player: Dictionary = make_player(0, 0, 0)
	var income_loss: int = Economy.calculate_income(player, false)
	var income_win: int = Economy.calculate_income(player, true)
	assert_eq(income_win, income_loss + 1, "Win bonus should add exactly 1 gold")

# ═══════════════════════════════════════════════════════════════
# ── apply_economy ─────────────────────────────────────────────
# ═══════════════════════════════════════════════════════════════

func test_adds_gold_and_xp() -> void:
	var player: Dictionary = make_player(20, 0, 0, 1, 0)  # 20 gold → interest 2, no streak
	var result: Dictionary = Economy.apply_economy(player, false, 0)
	# income: 5 base + 2 interest + 0 streak + 0 win = 7
	assert_eq(result["gold"], 27, "Gold should increase by income (5+2=7)")
	assert_eq(result["xp"], 1, "XP should increase by 1")
	assert_eq(result["level"], 1, "Level should stay at 1 (4 XP needed)")

func test_levels_up() -> void:
	# Level 1 requires 4 XP to level up. Start with 3 XP.
	var player: Dictionary = make_player(0, 0, 0, 1, 3)
	var result: Dictionary = Economy.apply_economy(player, false, 0)
	# XP goes 3 → 4 → triggers level up → level 2, XP → 0, new xp_to_level for level 2
	assert_eq(result["level"], 2, "Level should increase to 2")
	assert_eq(result["xp"], 0, "XP should carry over (or be 0 after exact threshold)")
	assert_eq(result["xp_to_level"], GameState.get_level_xp_requirement(2), "xp_to_level should update for new level")

func test_level_capped_at_10() -> void:
	# Start at level 10 with enough XP to level up
	var player: Dictionary = make_player(0, 0, 0, 10, 50)
	var result: Dictionary = Economy.apply_economy(player, false, 0)
	assert_eq(result["level"], 10, "Level should stay capped at 10")
	# XP can accumulate but level doesn't increase past 10
	assert_gt(result.get("xp", 0), 0, "XP should still increase")
