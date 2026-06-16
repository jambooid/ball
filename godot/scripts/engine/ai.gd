extends RefCounted
## AI decision-making system — shop evaluation, positioning, and turn execution.
## Translates packages/engine/src/systems/ai.ts to GDScript.

# ─── AI Persona Weights ──────────────────────────────────

## Returns a Dictionary of strategy weights for each AI persona.
## Keys: buy_threshold, level_weight, reroll_weight, economy_weight,
##       synergy_weight, positioning_aggression
static func get_ai_weights(persona: String) -> Dictionary:
	match persona:
		"aggressive":
			return {
				"buy_threshold": 3,
				"level_weight": 0.35,
				"reroll_weight": 0.25,
				"economy_weight": 0.15,
				"synergy_weight": 0.7,
				"positioning_aggression": 0.8,
			}
		"economy":
			return {
				"buy_threshold": 2,
				"level_weight": 0.15,
				"reroll_weight": 0.1,
				"economy_weight": 0.55,
				"synergy_weight": 0.4,
				"positioning_aggression": 0.3,
			}
		"balanced":
			return {
				"buy_threshold": 3,
				"level_weight": 0.25,
				"reroll_weight": 0.2,
				"economy_weight": 0.35,
				"synergy_weight": 0.6,
				"positioning_aggression": 0.5,
			}
		"synergy_hunter":
			return {
				"buy_threshold": 3,
				"level_weight": 0.2,
				"reroll_weight": 0.3,
				"economy_weight": 0.25,
				"synergy_weight": 0.95,
				"positioning_aggression": 0.5,
			}
		"flexible":
			return {
				"buy_threshold": 3,
				"level_weight": 0.3,
				"reroll_weight": 0.25,
				"economy_weight": 0.25,
				"synergy_weight": 0.55,
				"positioning_aggression": 0.6,
			}
		_:
			# Default fallback: balanced
			return {
				"buy_threshold": 3,
				"level_weight": 0.25,
				"reroll_weight": 0.2,
				"economy_weight": 0.35,
				"synergy_weight": 0.6,
				"positioning_aggression": 0.5,
			}


# ─── Synergy / Definition Matching ──────────────────────

## Count how many race and class matches exist between a candidate
## unit's definition and an array of existing units. For each existing
## unit, +1 if race matches, +1 if class matches.
static func count_synergy_matches(unit: Dictionary, existing_units: Array) -> int:
	var unit_def: Dictionary = Units.get_def(unit.get("definition_id", ""))
	if unit_def.is_empty():
		return 0

	var matches: int = 0
	for existing in existing_units:
		var exist_def: Dictionary = Units.get_def(existing.get("definition_id", ""))
		if exist_def.is_empty():
			continue
		if unit_def.get("race", "") == exist_def.get("race", ""):
			matches += 1
		if unit_def.get("cls", "") == exist_def.get("cls", ""):
			matches += 1
	return matches


## Count how many units in the array share the same definition_id
## as the candidate unit (used for combine-potential scoring).
static func count_definition_matches(unit: Dictionary, existing_units: Array) -> int:
	var target_id: String = unit.get("definition_id", "")
	if target_id == "":
		return 0

	var matches: int = 0
	for existing in existing_units:
		if existing.get("definition_id", "") == target_id:
			matches += 1
	return matches


# ─── Shop Scoring ───────────────────────────────────────

## Score a shop unit for purchase. Formua:
##   synergy matches × 3
## + definition matches (in bench) × 4
## + unit cost × 2
static func score_shop_unit(unit: Dictionary, player: Dictionary) -> int:
	# Synergy check against all owned units (board + bench)
	var all_units: Array = []
	all_units.append_array(player.get("board", []))
	all_units.append_array(player.get("bench", []))
	var synergy_count: int = count_synergy_matches(unit, all_units)

	# Combine-potential check against bench only
	var bench_def_count: int = count_definition_matches(unit, player.get("bench", []))

	# Cost value from the unit's definition
	var unit_def: Dictionary = Units.get_def(unit.get("definition_id", ""))
	var cost: int = 1
	if not unit_def.is_empty():
		cost = unit_def.get("cost", 1)

	return synergy_count * 3 + bench_def_count * 4 + cost * 2


# ─── Auto Placement ─────────────────────────────────────

## Place units from bench onto the board up to the player's level
## capacity. Warriors and Tanks go to front-line positions (r=3),
## all other classes go to back-line positions (r=2). Columns use
## q values 1 through 5.
## Existing board units are preserved; only bench units are placed.
static func auto_place_units(player: Dictionary) -> Dictionary:
	var result: Dictionary = player.duplicate(true)
	var bench: Array = result.get("bench", [])
	var board: Array = result.get("board", [])
	var capacity: int = result.get("level", 1)
	var existing_board_count: int = board.size()

	# Separate bench units by frontline vs backline role
	var front_units: Array = []
	var back_units: Array = []

	for unit in bench:
		var unit_def: Dictionary = Units.get_def(unit.get("definition_id", ""))
		var cls: String = unit_def.get("cls", "")
		if cls == "Warrior" or cls == "Tank":
			front_units.append(unit)
		else:
			back_units.append(unit)

	var new_board: Array = board.duplicate(true)
	var new_bench: Array = []
	var placed_count: int = 0

	var front_q_start: int = 1
	var back_q_start: int = 1
	var front_r: int = 3
	var back_r: int = 2
	var max_q: int = 5

	var front_idx: int = 0
	var back_idx: int = 0

	# Place front-line units first (Warrior, Tank) at r=3
	for unit in front_units:
		if existing_board_count + placed_count >= capacity:
			new_bench.append(unit)
			continue
		var q: int = front_q_start + front_idx
		if q > max_q:
			new_bench.append(unit)
			continue
		var placed_unit: Dictionary = unit.duplicate(true)
		placed_unit["position"] = {"q": q, "r": front_r}
		new_board.append(placed_unit)
		placed_count += 1
		front_idx += 1

	# Place back-line units at r=2
	for unit in back_units:
		if existing_board_count + placed_count >= capacity:
			new_bench.append(unit)
			continue
		var q: int = back_q_start + back_idx
		if q > max_q:
			new_bench.append(unit)
			continue
		var placed_unit: Dictionary = unit.duplicate(true)
		placed_unit["position"] = {"q": q, "r": back_r}
		new_board.append(placed_unit)
		placed_count += 1
		back_idx += 1

	result["board"] = new_board
	result["bench"] = new_bench
	return result


# ─── Full AI Turn ───────────────────────────────────────

## Execute one full AI turn during PREPARATION phase:
## 1. Generate fresh shop
## 2. Score and buy best units (respect gold, bench size, economy_weight)
## 3. Buy XP (30% base chance × level_weight, costs 4 gold for 4 XP)
## 4. Reroll shop (20% base chance × reroll_weight, costs 2 gold)
## 5. Auto-place bench units onto the board
## 6. Sell weakest bench unit if bench exceeds 8
static func ai_take_turn(player: Dictionary) -> Dictionary:
	var result: Dictionary = player.duplicate(true)
	var persona: String = result.get("persona", "balanced")
	var weights: Dictionary = get_ai_weights(persona)

	# ── 1. Generate shop ──────────────────────────────────
	var shop: Array = ShopSystem.generate_shop(result)

	# ── 2. Score and buy best units ───────────────────────
	var gold: int = result.get("gold", 0)
	var buy_threshold: int = weights.get("buy_threshold", 3)
	var economy_weight: float = weights.get("economy_weight", 0.35)
	var bench_size: int = result.get("bench", []).size()

	# Economy-focused AIs keep more gold in reserve
	var min_gold_after_buy: int = buy_threshold
	if economy_weight > 0.3:
		min_gold_after_buy += 10

	# Score each non-locked shop slot
	var scored_slots: Array = []
	for i in range(shop.size()):
		var slot: Dictionary = shop[i]
		if slot == null or slot.is_empty():
			continue
		if slot.get("locked", false):
			continue
		var slot_unit: Dictionary = slot.get("unit", {})
		if slot_unit.is_empty():
			continue
		var score: int = score_shop_unit(slot_unit, result)
		scored_slots.append({
			"index": i,
			"score": score,
			"cost": slot.get("cost", 0),
		})

	# Sort by score descending (best first)
	scored_slots.sort_custom(func(a, b): return a.get("score", 0) > b.get("score", 0))

	# Attempt to buy units from best to worst
	for entry in scored_slots:
		var slot_index: int = entry.get("index", 0)
		var slot_cost: int = entry.get("cost", 0)

		if gold < slot_cost:
			continue

		var gold_after: int = gold - slot_cost
		bench_size = result.get("bench", []).size()

		# Buy if we keep enough gold, or if bench is already full (combine opportunity)
		if gold_after >= min_gold_after_buy or bench_size >= ShopSystem.MAX_BENCH_SIZE:
			var buy_result = ShopSystem.buy_unit(result, shop, slot_index)
			if buy_result != null:
				result = buy_result.get("player", result)
				shop = buy_result.get("shop", shop)
				gold = result.get("gold", 0)

	# ── 3. Buy XP ─────────────────────────────────────────
	var xp_chance: float = 0.3 * (1.0 + weights.get("level_weight", 0.25))
	if randf() < xp_chance and result.get("gold", 0) >= 4:
		result["gold"] = result.get("gold", 0) - 4
		result["xp"] = result.get("xp", 0) + 4

		# Level-up loop — carry over excess XP
		while result.get("xp", 0) >= result.get("xp_to_level", 999) and result.get("level", 1) < 10:
			result["xp"] = result.get("xp", 0) - result.get("xp_to_level", 999)
			result["level"] = result.get("level", 1) + 1
			result["xp_to_level"] = GameState.get_level_xp_requirement(result.get("level", 1))

	# ── 4. Reroll shop ────────────────────────────────────
	var reroll_chance: float = 0.2 * (1.0 + weights.get("reroll_weight", 0.2))
	if randf() < reroll_chance and result.get("gold", 0) >= ShopSystem.REROLL_COST:
		var reroll_result = ShopSystem.reroll_shop(result)
		if reroll_result != null:
			result = reroll_result.get("player", result)
			shop = reroll_result.get("shop", shop)

	# ── 5. Auto-place bench units onto board ──────────────
	result = auto_place_units(result)

	# ── 6. Sell weakest bench unit if over capacity ───────
	var bench: Array = result.get("bench", [])
	if bench.size() > ShopSystem.MAX_BENCH_SIZE:
		# Sort by star_level ascending, then by definition cost ascending
		# Weakest units come first (lowest star, cheapest cost)
		var sorted_bench: Array = bench.duplicate(true)
		sorted_bench.sort_custom(func(a, b):
			var a_star: int = a.get("star_level", 1)
			var b_star: int = b.get("star_level", 1)
			if a_star != b_star:
				return a_star < b_star
			var a_def: Dictionary = Units.get_def(a.get("definition_id", ""))
			var b_def: Dictionary = Units.get_def(b.get("definition_id", ""))
			var a_cost: int = a_def.get("cost", 1) if not a_def.is_empty() else 1
			var b_cost: int = b_def.get("cost", 1) if not b_def.is_empty() else 1
			return a_cost < b_cost
		)

		# Sell the weakest unit
		var to_sell: Dictionary = sorted_bench[0]
		result = ShopSystem.sell_unit(result, to_sell.get("id", ""))

	return result
