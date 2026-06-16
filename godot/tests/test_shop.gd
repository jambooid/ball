extends GutTest
## Tests for ShopSystem — shop generation, buying, selling, rerolling, and unit combining.
## Mirrors the Vitest shop tests in GDScript/GUT format.

# ═══════════════════════════════════════════════════════════════
# Helper
# ═══════════════════════════════════════════════════════════════

func make_player(overrides: Dictionary = {}) -> Dictionary:
	var player: Dictionary = {
		"id": "p1",
		"name": "Test",
		"is_human": true,
		"hp": 100,
		"gold": 10,
		"level": 5,
		"xp": 0,
		"xp_to_level": GameState.get_level_xp_requirement(5),
		"bench": [],
		"board": [],
		"synergies": [],
		"status": "alive",
		"win_streak": 0,
		"loss_streak": 0,
		"last_opponent_id": null,
	}
	for key in overrides:
		player[key] = overrides[key]
	return player


# ═══════════════════════════════════════════════════════════════
# generate_shop
# ═══════════════════════════════════════════════════════════════

func test_generates_5_slots():
	var player = make_player()
	var shop = ShopSystem.generate_shop(player)
	assert_eq(shop.size(), 5, "generate_shop should return 5 items")


func test_all_slots_have_unit_cost_1_to_5():
	var player = make_player()
	var shop = ShopSystem.generate_shop(player)
	for slot in shop:
		assert_not_null(slot.get("unit"), "Each slot should have a unit")
		var cost: int = slot.get("cost", 0)
		assert_gt(cost, 0, "Cost should be >= 1")
		assert_lt(cost, 6, "Cost should be <= 5")


func test_generates_different_shops():
	var player = make_player()
	var shop1 = ShopSystem.generate_shop(player)
	var shop2 = ShopSystem.generate_shop(player)

	var ids1: Array = []
	var ids2: Array = []
	for slot in shop1:
		if slot.get("unit") != null:
			ids1.append(slot["unit"].get("id", ""))
	for slot in shop2:
		if slot.get("unit") != null:
			ids2.append(slot["unit"].get("id", ""))
	assert_ne(str(ids1), str(ids2), "Two successive calls should produce different shops")


# ═══════════════════════════════════════════════════════════════
# buy_unit
# ═══════════════════════════════════════════════════════════════

func test_deducts_gold_and_adds_unit_to_bench():
	var player = make_player({"gold": 10})
	var shop = ShopSystem.generate_shop(player)
	var result = ShopSystem.buy_unit(player, shop, 0)

	assert_not_null(result, "Buy should succeed with enough gold")
	var updated_player: Dictionary = result.get("player", {})
	assert_lt(updated_player.get("gold", 10), 10, "Gold should decrease after purchase")
	assert_eq(updated_player.get("bench", []).size(), 1, "Bench should have 1 unit after buy")


func test_returns_null_when_insufficient_gold():
	var player = make_player({"gold": 0})
	var shop = ShopSystem.generate_shop(player)
	var result = ShopSystem.buy_unit(player, shop, 0)
	assert_null(result, "Should return null when gold is 0 — all units cost >= 1")


func test_returns_null_when_bench_full_and_no_combine():
	var player = make_player({"gold": 10})
	var owner_id = player.get("id", "p1")

	# Fill bench with 8 different units (no duplicates to prevent combining)
	var bench: Array = []
	var def_ids = [
		"human_warrior", "human_archer", "human_mage", "human_healer",
		"human_tank", "human_assassin", "elf_warrior", "elf_archer",
	]
	for def_id in def_ids:
		var def = Units.get_def(def_id)
		bench.append(GameState.create_unit(def, owner_id))
	player["bench"] = bench

	var shop = ShopSystem.generate_shop(player)
	var result = ShopSystem.buy_unit(player, shop, 0)
	assert_null(result, "Should return null when bench is full and no combine possible")


func test_succeeds_when_bench_full_but_3_copies_combine():
	var player = make_player({"gold": 10})
	var owner_id = player.get("id", "p1")
	var def_warrior = Units.get_def("human_warrior")

	# Create 2 copies of human_warrior + 6 other unique units = 8 on bench
	var bench: Array = []
	bench.append(GameState.create_unit(def_warrior, owner_id))
	bench.append(GameState.create_unit(def_warrior, owner_id))

	var other_ids = [
		"human_archer", "human_mage", "human_healer",
		"human_tank", "human_assassin", "elf_warrior",
	]
	for def_id in other_ids:
		var def = Units.get_def(def_id)
		bench.append(GameState.create_unit(def, owner_id))
	player["bench"] = bench

	# Manually build a shop with a 3rd human_warrior to trigger combine
	var third_warrior = GameState.create_unit(def_warrior, owner_id)
	var shop: Array = [{
		"unit": third_warrior,
		"cost": def_warrior.get("cost", 1),
		"locked": false,
	}]

	var result = ShopSystem.buy_unit(player, shop, 0)
	assert_not_null(result, "Buy should succeed when 3 copies combine and free a slot")
	var updated_player: Dictionary = result.get("player", {})
	# 6 others + 1 upgraded 2★ warrior = 7
	assert_eq(updated_player.get("bench", []).size(), 7, "Bench should shrink from 8 to 7 after 3→1 upgrade")


func test_clears_purchased_shop_slot():
	var player = make_player({"gold": 10})
	var shop = ShopSystem.generate_shop(player)
	var result = ShopSystem.buy_unit(player, shop, 0)

	assert_not_null(result, "Buy should succeed")
	var updated_shop: Array = result.get("shop", [])
	assert_null(updated_shop[0], "Purchased shop slot should be cleared to null")


# ═══════════════════════════════════════════════════════════════
# reroll_shop
# ═══════════════════════════════════════════════════════════════

func test_costs_2_gold_returns_new_shop():
	var player = make_player({"gold": 5})
	var result = ShopSystem.reroll_shop(player)

	assert_not_null(result, "Reroll should succeed with 5 gold")
	var updated_player: Dictionary = result.get("player", {})
	assert_eq(updated_player.get("gold", 0), 3, "Gold should decrease 5 → 3")
	var new_shop: Array = result.get("shop", [])
	assert_eq(new_shop.size(), 5, "Rerolled shop should have 5 slots")


func test_returns_null_insufficient_gold():
	var player = make_player({"gold": 1})
	var result = ShopSystem.reroll_shop(player)
	assert_null(result, "Should return null — reroll costs 2, only 1 gold available")


func test_returns_null_gold_exactly_1():
	var player = make_player({"gold": 1})
	var result = ShopSystem.reroll_shop(player)
	assert_null(result, "Should return null with exactly 1 gold")


func test_generates_fresh_shop():
	var player = make_player({"gold": 5})
	var old_shop = ShopSystem.generate_shop(player)
	var result = ShopSystem.reroll_shop(player)

	assert_not_null(result, "Reroll should succeed")
	var new_shop: Array = result.get("shop", [])

	var old_ids: Array = []
	var new_ids: Array = []
	for slot in old_shop:
		if slot.get("unit") != null:
			old_ids.append(slot["unit"].get("id", ""))
	for slot in new_shop:
		if slot.get("unit") != null:
			new_ids.append(slot["unit"].get("id", ""))
	assert_ne(str(old_ids), str(new_ids), "Rerolled shop should differ from original")


# ═══════════════════════════════════════════════════════════════
# sell_unit
# ═══════════════════════════════════════════════════════════════

func test_returns_gold_removes_unit_from_bench():
	var player = make_player({"gold": 5})
	var owner_id = player.get("id", "p1")
	var def = Units.get_def("human_warrior")  # cost 1
	var unit = GameState.create_unit(def, owner_id)
	player["bench"] = [unit]

	var result = ShopSystem.sell_unit(player, unit.get("id", ""))
	assert_eq(result.get("gold", 0), 6, "Gold should increase 5 → 6 (cost-1 unit at ★1)")
	assert_eq(result.get("bench", []).size(), 0, "Bench should be empty after selling only unit")


func test_removes_unit_from_board():
	var player = make_player({"gold": 5})
	var owner_id = player.get("id", "p1")
	var def = Units.get_def("human_warrior")  # cost 1
	var unit = GameState.create_unit(def, owner_id)
	player["board"] = [unit]

	var result = ShopSystem.sell_unit(player, unit.get("id", ""))
	assert_eq(result.get("board", []).size(), 0, "Board should be empty after selling unit")
	assert_gt(result.get("gold", 5), 5, "Gold should increase after selling unit from board")


func test_returns_player_unchanged_if_unit_not_found():
	var player = make_player({"gold": 5})
	var result = ShopSystem.sell_unit(player, "nonexistent_unit_id")
	assert_eq(result.get("gold", 0), 5, "Gold should be unchanged when unit not found")
	assert_eq(result.get("bench", []).size(), 0, "Bench should be unchanged")


# ═══════════════════════════════════════════════════════════════
# combine_units
# ═══════════════════════════════════════════════════════════════

func test_combines_3_copies_into_next_star():
	var def = Units.get_def("human_warrior")
	var owner_id = "p1"
	var unit1 = GameState.create_unit(def, owner_id, 1)
	var unit2 = GameState.create_unit(def, owner_id, 1)
	var unit3 = GameState.create_unit(def, owner_id, 1)

	var result = ShopSystem.combine_units([unit1, unit2, unit3])
	assert_true(result.get("upgraded", false), "Should trigger upgrade with 3 copies")
	var units: Array = result.get("units", [])
	assert_eq(units.size(), 1, "3 copies should combine into 1 upgraded unit")
	assert_eq(units[0].get("star_level", 1), 2, "Should upgrade ★1 → ★2")


func test_does_not_combine_less_than_3():
	var def = Units.get_def("human_warrior")
	var owner_id = "p1"
	var unit1 = GameState.create_unit(def, owner_id, 1)
	var unit2 = GameState.create_unit(def, owner_id, 1)

	var result = ShopSystem.combine_units([unit1, unit2])
	assert_false(result.get("upgraded", true), "Should not upgrade with only 2 copies")
	assert_eq(result.get("units", []).size(), 2, "2 copies should remain as 2 units")


func test_combines_3_at_star_2_into_star_3():
	var def = Units.get_def("human_warrior")
	var owner_id = "p1"
	var unit1 = GameState.create_unit(def, owner_id, 2)
	var unit2 = GameState.create_unit(def, owner_id, 2)
	var unit3 = GameState.create_unit(def, owner_id, 2)

	var result = ShopSystem.combine_units([unit1, unit2, unit3])
	assert_true(result.get("upgraded", false), "Should trigger upgrade with 3 ★2 copies")
	var units: Array = result.get("units", [])
	assert_eq(units.size(), 1, "3 ★2 copies should combine into 1 unit")
	assert_eq(units[0].get("star_level", 1), 3, "Should upgrade ★2 → ★3")


func test_does_not_combine_different_units():
	var owner_id = "p1"
	var def_warrior = Units.get_def("human_warrior")
	var def_archer = Units.get_def("human_archer")
	var unit1 = GameState.create_unit(def_warrior, owner_id, 1)
	var unit2 = GameState.create_unit(def_warrior, owner_id, 1)
	var unit3 = GameState.create_unit(def_archer, owner_id, 1)

	var result = ShopSystem.combine_units([unit1, unit2, unit3])
	assert_false(result.get("upgraded", true), "Should not combine units with different definition_ids")


func test_keeps_non_matching_units():
	var owner_id = "p1"
	var def_warrior = Units.get_def("human_warrior")
	var def_archer = Units.get_def("human_archer")
	var unit1 = GameState.create_unit(def_warrior, owner_id, 1)
	var unit2 = GameState.create_unit(def_warrior, owner_id, 1)
	var unit3 = GameState.create_unit(def_warrior, owner_id, 1)
	var unit4 = GameState.create_unit(def_archer, owner_id, 1)

	var result = ShopSystem.combine_units([unit1, unit2, unit3, unit4])
	assert_true(result.get("upgraded", false), "Should trigger upgrade for the 3 matching warriors")
	var units: Array = result.get("units", [])
	assert_eq(units.size(), 2, "Should have 2 units: 1 upgraded warrior + 1 archer")
