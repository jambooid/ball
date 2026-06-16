extends RefCounted
## AI vs AI battle resolution — pairing, power calculation, and combat outcome.
## Translates packages/engine/src/systems/aiBattle.ts to GDScript.

# ─── Player Pairing ─────────────────────────────────────

## Shuffle all alive players and pair them up for battle.
## Returns Array of [player_a, player_b] or [player_a, null] for a bye.
## Odd numbers of alive players result in one player getting a bye.
static func pair_players(players: Array) -> Array:
	var alive: Array = []
	for p in players:
		if p.get("status", "eliminated") == "alive":
			alive.append(p)

	alive.shuffle()

	var pairs: Array = []
	var i: int = 0
	while i < alive.size():
		var a: Dictionary = alive[i]
		var b = null
		if i + 1 < alive.size():
			b = alive[i + 1]
		pairs.append([a, b])
		i += 2

	return pairs


# ─── Human Opponent Selection ───────────────────────────

## Select the best AI opponent for the human player.
## Priority 1: an alive AI player who was NOT the last opponent.
## Priority 2: any alive AI player.
## Returns an empty Dictionary if no valid opponent exists.
static func select_human_opponent(human: Dictionary, all_players: Array) -> Dictionary:
	var last_id: String = human.get("last_opponent_id", "")

	# Priority 1: alive AI, not the last opponent
	for p in all_players:
		if p.get("is_human", false):
			continue
		if p.get("status", "eliminated") != "alive":
			continue
		if p.get("id", "") == last_id:
			continue
		return p

	# Priority 2: any alive AI
	for p in all_players:
		if p.get("is_human", false):
			continue
		if p.get("status", "eliminated") != "alive":
			continue
		return p

	# No valid opponent found
	return {}


# ─── Board Power Calculation ────────────────────────────

## Calculate the total combat power of an array of units.
## Power formula per unit:
##   (current_hp × 0.5 + attack_damage × 2 + armor × 1.5 + tier × 10) × star_level
## Dead units (current_hp <= 0) are skipped.
static func calculate_board_power(units: Array) -> float:
	var power: float = 0.0

	for unit in units:
		# Skip dead units
		if unit.get("current_hp", 0) <= 0:
			continue

		var hp: float = float(unit.get("current_hp", 0))
		var atk: float = float(unit.get("attack_damage", 0))
		var arm: float = float(unit.get("armor", 0))
		var star: float = float(unit.get("star_level", 1))

		# Tier = definition cost
		var unit_def: Dictionary = Units.get_def(unit.get("definition_id", ""))
		var tier: float = 1.0
		if not unit_def.is_empty():
			tier = float(unit_def.get("cost", 1))

		power += (hp * 0.5 + atk * 2.0 + arm * 1.5 + tier * 10.0) * star

	return power


# ─── AI vs AI Battle Resolution ─────────────────────────

## Resolve a battle between two AI players by comparing board power
## with ±20% randomness. The winner inflicts HP damage on the loser
## and takes a smaller amount of damage themselves (surviving units
## overkill). Applies economy (gold income, XP, level-ups), updates
## win/loss streaks, and sets last_opponent_id on the loser.
##
## Returns a Dictionary with keys:
##   winner_id, loser_id, winner_hp_loss, loser_hp_loss, winner, loser
## where winner/loser are the fully updated player Dictionaries.
static func resolve_ai_vs_ai_battle(player_a: Dictionary, player_b: Dictionary) -> Dictionary:
	# ── Calculate base power ──────────────────────────────
	var power_a: float = calculate_board_power(player_a.get("board", []))
	var power_b: float = calculate_board_power(player_b.get("board", []))

	# ── Apply ±20% randomness ─────────────────────────────
	var rng = RandomNumberGenerator.new()
	rng.randomize()
	power_a *= rng.randf_range(0.8, 1.2)
	power_b *= rng.randf_range(0.8, 1.2)

	# ── Determine winner and loser ────────────────────────
	var winner: Dictionary
	var loser: Dictionary
	if power_a >= power_b:
		winner = player_a
		loser = player_b
	else:
		winner = player_b
		loser = player_a

	# ── Calculate HP losses ───────────────────────────────
	# Winner's surviving units ≈ 70% of their board (minimum 1)
	var winner_board_size: int = winner.get("board", []).size()
	var surviving_units: int = max(1, floori(float(winner_board_size) * 0.7))

	# Loser takes damage equal to surviving units + 1
	var loser_hp_loss: int = surviving_units + 1

	# Winner takes damage from surviving unit overkill (40% of survivors)
	var winner_hp_loss: int = max(1, floori(float(surviving_units) * 0.4))

	# ── Apply HP changes ──────────────────────────────────
	var new_winner: Dictionary = winner.duplicate(true)
	var new_loser: Dictionary = loser.duplicate(true)

	new_winner["hp"] = max(0, winner.get("hp", 0) - winner_hp_loss)
	new_loser["hp"] = max(0, loser.get("hp", 0) - loser_hp_loss)

	# ── Apply economy (gold income + XP + level-ups) ─────
	new_winner = Economy.apply_economy(new_winner, true)
	new_loser = Economy.apply_economy(new_loser, false)

	# ── Update streaks ────────────────────────────────────
	new_winner["win_streak"] = new_winner.get("win_streak", 0) + 1
	new_winner["loss_streak"] = 0
	new_loser["loss_streak"] = new_loser.get("loss_streak", 0) + 1
	new_loser["win_streak"] = 0

	# ── Set last opponent for the loser ───────────────────
	new_loser["last_opponent_id"] = winner.get("id", "")

	# ── Check for elimination ─────────────────────────────
	if new_winner.get("hp", 0) <= 0:
		new_winner["status"] = "eliminated"
	if new_loser.get("hp", 0) <= 0:
		new_loser["status"] = "eliminated"

	# ── Return result ─────────────────────────────────────
	return {
		"winner_id": winner.get("id", ""),
		"loser_id": loser.get("id", ""),
		"winner_hp_loss": winner_hp_loss,
		"loser_hp_loss": loser_hp_loss,
		"winner": new_winner,
		"loser": new_loser,
	}
