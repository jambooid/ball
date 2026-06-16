extends RefCounted
class_name Combat
## Combat system — damage calculation, assassin jumps, unit movement, and tick resolution.
## Translated from packages/engine/src/systems/combat.ts

# ── Constants ─────────────────────────────────────────────

const MOVE_COOLDOWN: int = 30
const BOARD_COLS: int = 7
const BOARD_ROWS: int = 8

# ═══════════════════════════════════════════════════════════
# ── Hex Utilities ─────────────────────────────────────────
# These mirror packages/engine/src/hex.ts.
# When state.gd with a dedicated HexUtils class is ready,
# these can be replaced with HexUtils.hex_distance(), etc.
# ═══════════════════════════════════════════════════════════

static func _offset_to_cube(hex: Dictionary) -> Array:
	var x: float = hex.q - (hex.r - (hex.r & 1)) / 2.0
	var z: float = hex.r
	var y: float = -x - z
	return [x, y, z]


## Distance between two hexes in offset coordinates (odd-r, pointy-top).
static func hex_distance(a: Dictionary, b: Dictionary) -> int:
	var ac: Array = _offset_to_cube(a)
	var bc: Array = _offset_to_cube(b)
	return maxi(maxi(abs(ac[0] - bc[0]), abs(ac[1] - bc[1])), abs(ac[2] - bc[2]))


## Returns the 6 neighboring hex coordinates for a given hex (odd-r offset, pointy-top).
static func hex_neighbors(hex: Dictionary) -> Array:
	var is_even: bool = hex.r % 2 == 0
	var offsets: Array
	if is_even:
		offsets = [[1, 0], [0, -1], [-1, -1], [-1, 0], [-1, 1], [0, 1]]
	else:
		offsets = [[1, 0], [1, -1], [0, -1], [-1, 0], [0, 1], [1, 1]]
	var result: Array = Array()
	for off in offsets:
		result.append({"q": hex.q + off[0], "r": hex.r + off[1]})
	return result


## Check if a hex coordinate is within the 7x8 board.
static func is_hex_on_board(hex: Dictionary) -> bool:
	return hex.q >= 0 and hex.q < BOARD_COLS and hex.r >= 0 and hex.r < BOARD_ROWS


## Stable string key for a hex (useful for Dictionary key lookups).
static func hex_key(hex: Dictionary) -> String:
	return "%d,%d" % [hex.q, hex.r]


## Check whether a unit has a valid board position.
static func _unit_has_position(unit: Dictionary) -> bool:
	var pos = unit.get("position", null)
	if pos == null:
		return false
	if typeof(pos) != TYPE_DICTIONARY:
		return false
	return pos.has("q") and pos.has("r")


# ═══════════════════════════════════════════════════════════
# ── Damage Calculation ────────────────────────────────────
# ═══════════════════════════════════════════════════════════

## Calculate final damage after armor reduction with +/-10% random variance.
## Minimum damage is always 1.
static func calculate_damage(raw_damage: int, armor: int) -> int:
	var after_armor: int = raw_damage - armor
	var base: int = maxi(after_armor, 1)
	var variance: float = randf_range(0.9, 1.1)
	return maxi(roundi(base * variance), 1)


# ═══════════════════════════════════════════════════════════
# ── Assassin Jump Resolution ──────────────────────────────
# ═══════════════════════════════════════════════════════════

## Units with jump_to_backline leap to an adjacent hex near the farthest
## enemy unit, before the first tick of combat.
## Returns a new array with updated positions for jumping units.
static func resolve_assassin_jumps(team_a: Array, team_b: Array) -> Array:
	if team_b.is_empty():
		return team_a

	var result: Array = Array()

	for unit in team_a:
		var should_jump: bool = unit.get("jump_to_backline", false)
		if not should_jump or not _unit_has_position(unit):
			result.append(unit)
			continue

		var pos: Dictionary = unit.position

		# Find the farthest enemy
		var farthest_enemy: Dictionary = Dictionary()
		var max_dist: int = -1

		for enemy in team_b:
			if not _unit_has_position(enemy):
				continue
			var dist: int = hex_distance(pos, enemy.position)
			if dist > max_dist:
				max_dist = dist
				farthest_enemy = enemy

		if farthest_enemy.is_empty() or not _unit_has_position(farthest_enemy):
			result.append(unit)
			continue

		# Find adjacent hexes to the farthest enemy that are on the board
		var neighbors: Array = hex_neighbors(farthest_enemy.position)
		var valid_neighbors: Array = Array()
		for n in neighbors:
			if is_hex_on_board(n):
				valid_neighbors.append(n)

		if valid_neighbors.is_empty():
			result.append(unit)
			continue

		# Pick the neighbor closest to our original position
		var best_neighbor: Dictionary = valid_neighbors[0]
		var best_dist: int = hex_distance(pos, best_neighbor)

		for n in valid_neighbors:
			var d: int = hex_distance(pos, n)
			if d < best_dist:
				best_dist = d
				best_neighbor = n

		# Return updated unit with new position
		var updated: Dictionary = unit.duplicate()
		updated["position"] = best_neighbor.duplicate()
		result.append(updated)

	return result


# ═══════════════════════════════════════════════════════════
# ── Movement ─────────────────────────────────────────────
# ═══════════════════════════════════════════════════════════

## Move each unit one step toward its nearest enemy, if:
## 1. The nearest enemy is farther than the unit's attack_range, AND
## 2. The unit's move cooldown has elapsed (MOVE_COOLDOWN ticks between moves).
##
## Units already in attack range stay put and continue attacking normally.
##
## Returns Dictionary {moved=Array, cooldowns=Dictionary}
static func move_units_toward_enemy(units: Array, enemies: Array, move_cooldowns: Dictionary, tick: int) -> Dictionary:
	var new_cd: Dictionary = move_cooldowns.duplicate()
	var moved: Array = Array()

	for unit in units:
		if not _unit_has_position(unit) or unit.current_hp <= 0:
			moved.append(unit)
			continue

		var pos: Dictionary = unit.position

		# Respect move cooldown
		var next_move_at: int = move_cooldowns.get(unit.id, 0)
		if tick < next_move_at:
			moved.append(unit)
			continue

		# Find nearest alive enemy
		var nearest: Dictionary = Dictionary()
		var nearest_dist: int = 1000000

		for enemy in enemies:
			if not _unit_has_position(enemy) or enemy.current_hp <= 0:
				continue
			var d: int = hex_distance(pos, enemy.position)
			if d < nearest_dist:
				nearest_dist = d
				nearest = enemy

		if nearest.is_empty():
			moved.append(unit)
			continue

		# Already in attack range? Stay put and attack
		var attack_range: int = unit.get("attack_range", 1)
		if nearest_dist <= attack_range:
			moved.append(unit)
			continue

		# Build occupied-hex set (alive allies)
		var occupied: Dictionary = Dictionary()
		for ally in units:
			if ally.id == unit.id:
				continue
			if _unit_has_position(ally) and ally.current_hp > 0:
				occupied[hex_key(ally.position)] = true

		# Pick the unoccupied neighbor closest to the target
		var best_hex: Dictionary = pos
		var best_dist: int = nearest_dist
		var nearest_pos: Dictionary = nearest.position

		for n in hex_neighbors(pos):
			if not is_hex_on_board(n):
				continue
			if occupied.has(hex_key(n)):
				continue
			# Avoid stepping onto an enemy position
			var blocked: bool = false
			for enemy in enemies:
				if _unit_has_position(enemy) and enemy.current_hp > 0:
					if enemy.position.q == n.q and enemy.position.r == n.r:
						blocked = true
						break
			if blocked:
				continue
			var d: int = hex_distance(n, nearest_pos)
			if d < best_dist:
				best_dist = d
				best_hex = n

		# Mark move cooldown (even if we didn't move — stuck = blocked by allies)
		new_cd[unit.id] = tick + MOVE_COOLDOWN

		# If we didn't actually move (stuck), return original unit
		if best_hex.q == pos.q and best_hex.r == pos.r:
			moved.append(unit)
			continue

		var updated: Dictionary = unit.duplicate()
		updated["position"] = best_hex.duplicate()
		moved.append(updated)

	return {"moved": moved, "cooldowns": new_cd}


# ═══════════════════════════════════════════════════════════
# ── Combat Tick Resolution ────────────────────────────────
# ═══════════════════════════════════════════════════════════

## The cooldown interval (in ticks) between attacks = 60 / effective_attack_speed.
## Effective attack speed includes Beast synergy bonus (percentage).
## tick 0 means the first tick — units start with cooldown 0 so they attack
## immediately.
static func _get_attack_cooldown(unit: Dictionary) -> int:
	var bonus: float = unit.get("attack_speed_bonus", 0) / 100.0
	var attack_speed: float = unit.get("attack_speed", 1.0)
	var effective_speed: float = attack_speed * (1.0 + bonus)
	return maxi(roundi(60.0 / effective_speed), 1)


## Single unit attempts to attack the nearest enemy in range.
## Modifies cooldowns and events in-place. Returns updated enemies array.
static func _attempt_attack(attacker: Dictionary, enemies: Array, cooldowns: Dictionary, tick: int, events: Array) -> Array:
	if not _unit_has_position(attacker):
		return enemies

	var current_cd: int = cooldowns.get(attacker.id, 0)
	if current_cd > tick:
		return enemies

	# Find the nearest enemy within attack range
	var nearest_enemy: Dictionary = Dictionary()
	var nearest_dist: int = 1000000
	var attack_range: int = attacker.get("attack_range", 1)
	var pos: Dictionary = attacker.position

	for enemy in enemies:
		if not _unit_has_position(enemy):
			continue
		var dist: int = hex_distance(pos, enemy.position)
		if dist <= attack_range and dist < nearest_dist:
			nearest_dist = dist
			nearest_enemy = enemy

	if nearest_enemy.is_empty():
		return enemies

	# Apply attack cooldown (including Beast synergy attack speed bonus)
	var next_cd: int = tick + _get_attack_cooldown(attacker)
	cooldowns[attacker.id] = next_cd

	# ── Dodge check (Elf synergy) ──
	var dodge_chance: float = nearest_enemy.get("dodge_chance", 0.0)
	if dodge_chance > 0.0:
		if randf() * 100.0 < dodge_chance:
			events.append({
				"type": "dodge",
				"source_id": attacker.id,
				"source_def_id": attacker.get("definition_id", ""),
				"target_id": nearest_enemy.id,
				"target_def_id": nearest_enemy.get("definition_id", ""),
				"value": 0,
				"tick": tick
			})
			return enemies  # Dodged — no damage dealt

	# ── Damage calculation ──
	var damage: int = calculate_damage(
		attacker.get("attack_damage", 0),
		nearest_enemy.get("armor", 0)
	)
	var is_crit: bool = false

	# ── Crit check (Archer synergy + Assassin synergy) ──
	var crit_chance: float = attacker.get("crit_chance", 0.0)
	if crit_chance > 0.0:
		if randf() * 100.0 < crit_chance:
			var crit_multiplier: float = 1.5 + attacker.get("crit_damage_bonus", 0.0) / 100.0
			damage = roundi(damage * crit_multiplier)
			is_crit = true

	# Update the enemy HP
	var new_hp: int = maxi(nearest_enemy.current_hp - damage, 0)

	var event_type: String = "crit_damage" if is_crit else "damage_dealt"
	events.append({
		"type": event_type,
		"source_id": attacker.id,
		"source_def_id": attacker.get("definition_id", ""),
		"target_id": nearest_enemy.id,
		"target_def_id": nearest_enemy.get("definition_id", ""),
		"value": damage,
		"tick": tick
	})

	if new_hp <= 0:
		events.append({
			"type": "death",
			"source_id": attacker.id,
			"source_def_id": attacker.get("definition_id", ""),
			"target_id": nearest_enemy.id,
			"target_def_id": nearest_enemy.get("definition_id", ""),
			"value": 0,
			"tick": tick
		})

	# Return updated enemies array with the damaged enemy HP reduced
	var new_enemies: Array = Array()
	for e in enemies:
		if e.id == nearest_enemy.id:
			var updated_enemy: Dictionary = e.duplicate()
			updated_enemy["current_hp"] = new_hp
			new_enemies.append(updated_enemy)
		else:
			new_enemies.append(e)

	return new_enemies


## Resolve a single combat tick.
## Each unit attacks the nearest enemy in range, if its cooldown has elapsed.
## Supports: dodge (Elf synergy), crit (Archer/Assassin synergies),
## attack speed bonus (Beast synergy).
##
## Returns Dictionary {team_a=Array, team_b=Array, events=Array, cooldowns_a=Dictionary, cooldowns_b=Dictionary}
static func resolve_combat_tick(team_a_units: Array, team_b_units: Array, tick: int, cooldowns_a = null, cooldowns_b = null) -> Dictionary:
	var events: Array = Array()

	# Use provided cooldown dictionaries or create fresh ones (backward compatible)
	var cd_a: Dictionary = Dictionary()
	if cooldowns_a != null:
		cd_a = cooldowns_a.duplicate()

	var cd_b: Dictionary = Dictionary()
	if cooldowns_b != null:
		cd_b = cooldowns_b.duplicate()

	# Process team A attacks first, then team B
	var result_b: Array = team_b_units
	for unit in team_a_units:
		result_b = _attempt_attack(unit, result_b, cd_a, tick, events)

	var result_a: Array = team_a_units
	for unit in team_b_units:
		result_a = _attempt_attack(unit, result_a, cd_b, tick, events)

	return {
		"team_a": result_a,
		"team_b": result_b,
		"events": events,
		"cooldowns_a": cd_a,
		"cooldowns_b": cd_b
	}
