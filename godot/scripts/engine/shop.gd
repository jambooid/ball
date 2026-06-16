extends RefCounted
class_name ShopSystem
## Shop system — generation, buying, selling, rerolling, and unit combining.

# ─── Constants ───────────────────────────────────────────

const MAX_BENCH_SIZE: int = 8
const REROLL_COST: int = 2

const LEVEL_COST_DISTRIBUTION: Dictionary = {
	1: [1, 1, 1, 2],
	2: [1, 1, 2, 2],
	3: [1, 1, 2, 2, 3],
	4: [1, 2, 2, 3, 3],
	5: [2, 2, 3, 3, 4],
	6: [2, 2, 3, 3, 4],
	7: [2, 3, 3, 4, 4, 5],
	8: [2, 3, 3, 4, 4, 5],
	9: [3, 3, 4, 4, 5],
}

# ─── Helpers ─────────────────────────────────────────────

static func pick_random(arr: Array) -> Variant:
	return arr[randi() % arr.size()]

# ─── Shop Generation ─────────────────────────────────────

## Generate 5 shop slots for a player. Each slot picks a random cost
## from the level distribution, then a random unit of that cost.
## Returns Array of {unit, cost, locked=false}.
static func generate_shop(player: Dictionary) -> Array:
	var level: int = player.get("level", 1)
	var dist: Array = LEVEL_COST_DISTRIBUTION.get(level, LEVEL_COST_DISTRIBUTION[1])
	var shop: Array = []

	for i in range(5):
		var cost: int = pick_random(dist)
		var pool: Array = Units.get_units_by_cost(cost)
		if pool.is_empty():
			continue
		var def: Dictionary = pick_random(pool)
		var unit: Dictionary = GameState.create_unit(def, player.get("id", ""))
		shop.append({
			"unit": unit,
			"cost": cost,
			"locked": false,
		})

	return shop

# ─── Buying ──────────────────────────────────────────────

## Purchase a unit from a shop slot. Returns {player, shop} on success,
## or null if the purchase is invalid.
static func buy_unit(player: Dictionary, shop: Array, slot_index: int) -> Variant:
	# Validate slot index
	if slot_index < 0 or slot_index >= shop.size():
		return null

	var slot: Dictionary = shop[slot_index]
	if slot == null or slot.is_empty():
		return null

	# Slot must not be locked and must have a unit
	if slot.get("locked", false) or slot.get("unit", null) == null:
		return null

	var cost: int = slot.get("cost", 0)
	if player.get("gold", 0) < cost:
		return null

	# Add unit to bench and try to combine
	var new_bench: Array = player.get("bench", []).duplicate(true)
	new_bench.append(slot.get("unit"))

	var combine_result: Dictionary = combine_units(new_bench)
	var combined: Array = combine_result.get("units", new_bench)
	var upgraded: bool = combine_result.get("upgraded", false)

	# Reject if bench was already full and no upgrade happened
	if player.get("bench", []).size() >= MAX_BENCH_SIZE and not upgraded:
		return null

	# Success: deduct gold, update bench, clear slot
	var updated_player: Dictionary = GameState.spend_gold(player, cost)
	updated_player["bench"] = combined

	var new_shop: Array = shop.duplicate(true)
	new_shop[slot_index] = null

	return {
		"player": updated_player,
		"shop": new_shop,
	}

# ─── Rerolling ───────────────────────────────────────────

## Spend 2 gold to generate a fresh shop. Returns {player, shop}
## or null if the player cannot afford it.
static func reroll_shop(player: Dictionary) -> Variant:
	if player.get("gold", 0) < REROLL_COST:
		return null

	var updated_player: Dictionary = GameState.spend_gold(player, REROLL_COST)
	var new_shop: Array = generate_shop(updated_player)

	return {
		"player": updated_player,
		"shop": new_shop,
	}

# ─── Selling ─────────────────────────────────────────────

## Calculate the refund price for selling a unit.
static func get_sell_price(unit: Dictionary) -> int:
	var def: Dictionary = Units.get_def(unit.get("definition_id", ""))
	if def.is_empty():
		return 1
	return def.get("cost", 1) * unit.get("star_level", 1)

## Sell a unit from bench or board and refund its price.
## Returns the updated player Dictionary.
static func sell_unit(player: Dictionary, unit_id: String) -> Dictionary:
	var bench: Array = player.get("bench", [])
	for i in range(bench.size()):
		if bench[i].get("id", "") == unit_id:
			var unit: Dictionary = bench[i]
			var price: int = get_sell_price(unit)
			var result: Dictionary = GameState.add_gold(player, price)
			var new_bench: Array = bench.duplicate(true)
			new_bench.remove_at(i)
			result["bench"] = new_bench
			return result

	var board: Array = player.get("board", [])
	for i in range(board.size()):
		if board[i].get("id", "") == unit_id:
			var unit: Dictionary = board[i]
			var price: int = get_sell_price(unit)
			var result: Dictionary = GameState.add_gold(player, price)
			var new_board: Array = board.duplicate(true)
			new_board.remove_at(i)
			result["board"] = new_board
			return result

	# Unit not found — return player unchanged
	return player

# ─── Combining ───────────────────────────────────────────

## Check for 3+ copies of the same unit at the same star level.
## If found, combine them into one higher-star unit (star < 3 only).
## Returns {units=Array, upgraded=bool}.
static func combine_units(units: Array) -> Dictionary:
	# Group by definition_id + star_level
	var groups: Dictionary = {}
	for u in units:
		var key: String = str(u.get("definition_id", "")) + "_" + str(u.get("star_level", 1))
		if not groups.has(key):
			groups[key] = []
		groups[key].append(u)

	var result_units: Array = []
	var upgraded: bool = false

	for key in groups:
		var group: Array = groups[key]
		if group.size() >= 3 and group[0].get("star_level", 1) < 3:
			upgraded = true
			var first: Dictionary = group[0]
			var new_star: int = mini(first.get("star_level", 1) + 1, 3)
			var multiplier: int = int(pow(2, new_star - 1))

			var def: Dictionary = Units.get_def(first.get("definition_id", ""))
			var ability_copy = null
			if first.has("ability") and first.get("ability") != null:
				ability_copy = first.get("ability").duplicate(true)

			var combined: Dictionary = {
				"id": first.get("id", ""),
				"definition_id": first.get("definition_id", ""),
				"owner_id": first.get("owner_id", ""),
				"position": null,
				"current_hp": def.get("hp", 0) * multiplier,
				"max_hp": def.get("hp", 0) * multiplier,
				"attack_damage": def.get("atk", 0) * multiplier,
				"armor": def.get("arm", 0),
				"attack_speed": def.get("spd", 1.0),
				"attack_range": def.get("rng", 1),
				"mana": 0,
				"max_mana": 100,
				"star_level": new_star,
				"ability": ability_copy,
				"jump_to_backline": def.get("jump", false),
				"asset_path": def.get("asset_path", ""),
				"dodge_chance": 0,
				"crit_chance": 0,
				"crit_damage_bonus": 0,
				"spell_power_bonus": 0,
				"attack_speed_bonus": 0,
			}
			result_units.append(combined)
		else:
			result_units.append_array(group)

	return {
		"units": result_units,
		"upgraded": upgraded,
	}
