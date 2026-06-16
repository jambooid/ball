extends RefCounted
## Synergy system — race and class combo bonuses.
## Counts units on board by race/class and determines which synergies are active.

# ── Synergy Data ─────────────────────────────────────

const RACE_SYNERGIES: Array = [
	{
		type = "race",
		name = "Human",
		thresholds = [
			{ count = 2, desc = "+15% attack", eff = { atk = 15 } },
			{ count = 4, desc = "+35% attack", eff = { atk = 35 } },
			{ count = 6, desc = "+65% attack", eff = { atk = 65 } },
		],
	},
	{
		type = "race",
		name = "Elf",
		thresholds = [
			{ count = 2, desc = "+15% dodge", eff = { dodge = 15 } },
			{ count = 4, desc = "+30% dodge", eff = { dodge = 30 } },
		],
	},
	{
		type = "race",
		name = "Undead",
		thresholds = [
			{ count = 2, desc = "+10 attack", eff = { atk = 10 } },
			{ count = 4, desc = "+25 attack", eff = { atk = 25 } },
		],
	},
	{
		type = "race",
		name = "Orc",
		thresholds = [
			{ count = 2, desc = "+250 HP", eff = { hp = 250 } },
			{ count = 4, desc = "+600 HP", eff = { hp = 600 } },
		],
	},
	{
		type = "race",
		name = "Beast",
		thresholds = [
			{ count = 2, desc = "+15% attack speed", eff = { aspd = 15 } },
			{ count = 4, desc = "+30% attack speed", eff = { aspd = 30 } },
			{ count = 6, desc = "+55% attack speed", eff = { aspd = 55 } },
		],
	},
]

const CLASS_SYNERGIES: Array = [
	{
		type = "class",
		name = "Warrior",
		thresholds = [
			{ count = 2, desc = "+15 armor", eff = { arm = 15 } },
			{ count = 4, desc = "+35 armor", eff = { arm = 35 } },
		],
	},
	{
		type = "class",
		name = "Archer",
		thresholds = [
			{ count = 2, desc = "+15% crit chance", eff = { crit = 15 } },
			{ count = 4, desc = "+35% crit chance", eff = { crit = 35 } },
		],
	},
	{
		type = "class",
		name = "Healer",
		thresholds = [
			{ count = 2, desc = "+10% max HP", eff = { maxhp = 10 } },
			{ count = 4, desc = "+25% max HP", eff = { maxhp = 25 } },
		],
	},
	{
		type = "class",
		name = "Mage",
		thresholds = [
			{ count = 2, desc = "+25% spell power", eff = { sp = 25 } },
			{ count = 4, desc = "+60% spell power", eff = { sp = 60 } },
		],
	},
	{
		type = "class",
		name = "Assassin",
		thresholds = [
			{ count = 2, desc = "+15% crit damage", eff = { cdmg = 15 } },
			{ count = 4, desc = "+40% crit damage", eff = { cdmg = 40 } },
		],
	},
	{
		type = "class",
		name = "Tank",
		thresholds = [
			{ count = 2, desc = "+15% max HP", eff = { maxhp = 15 } },
			{ count = 4, desc = "+35% max HP", eff = { maxhp = 35 } },
		],
	},
]

# ── Public API ───────────────────────────────────────

## Finds a synergy definition by type and name.
## Returns the synergy Dictionary or an empty Dictionary if not found.
static func get_synergy(synergy_type: String, name: String) -> Dictionary:
	var list: Array = RACE_SYNERGIES if synergy_type == "race" else CLASS_SYNERGIES
	for s in list:
		if s.name == name:
			return s
	return {}


## Checks whether a given count of units meets a synergy threshold.
## Returns an ActiveSynergy Dictionary {type, name, active_level, threshold}
## or an empty Dictionary if no threshold is met.
static func match_synergy(synergy_type: String, name: String, count: int) -> Dictionary:
	var synergy: Dictionary = get_synergy(synergy_type, name)
	if synergy.is_empty():
		return {}

	var best_threshold: Dictionary = {}
	var best_level: int = 0

	var thresholds: Array = synergy.thresholds
	for i in range(thresholds.size()):
		var threshold: Dictionary = thresholds[i]
		if count >= threshold.count:
			best_threshold = threshold
			best_level = i + 1

	if best_threshold.is_empty():
		return {}

	return {
		type = synergy_type,
		name = name,
		active_level = best_level,
		threshold = best_threshold,
	}


## Takes an array of board unit Dictionaries (each with a definition_id key),
## counts races and classes from UnitDefs, and returns an array of active
## ActiveSynergy Dictionaries.
static func calculate_synergies(board_units: Array) -> Array:
	var race_counts: Dictionary = {}
	var class_counts: Dictionary = {}

	for unit in board_units:
		var def: Dictionary = Units.get_def(unit.definition_id)
		if def.is_empty():
			continue

		var race_name: String = def.race
		race_counts[race_name] = race_counts.get(race_name, 0) + 1

		var cls_name: String = def.cls
		class_counts[cls_name] = class_counts.get(cls_name, 0) + 1

	var result: Array = []

	for race_name in race_counts:
		var active: Dictionary = match_synergy("race", race_name, race_counts[race_name])
		if not active.is_empty():
			result.append(active)

	for cls_name in class_counts:
		var active: Dictionary = match_synergy("class", cls_name, class_counts[cls_name])
		if not active.is_empty():
			result.append(active)

	return result
