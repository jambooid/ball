extends RefCounted
class_name Economy
## Economy system — interest, streak bonuses, income calculation, and leveling.
## End-of-round economy: base 5 gold + interest + streak + win bonus, plus 1 XP.

# ── Interest ─────────────────────────────────────────

## 10% of current gold, floored, capped at 5.
## Gold below 10 earns no interest.
static func calculate_interest(gold: int) -> int:
	if gold < 10:
		return 0
	return mini(floori(gold / 10.0), 5)


# ── Streak Bonus ─────────────────────────────────────

## Bonus gold for consecutive wins or losses.
##   2–3 streak → 1g
##   4–6 streak → 2g
##   7+ streak → 3g
##   <2        → 0g
static func get_streak_bonus(streak: int) -> int:
	if streak >= 7:
		return 3
	if streak >= 4:
		return 2
	if streak >= 2:
		return 1
	return 0


# ── Income ───────────────────────────────────────────

## Calculate a player's total income for a single round.
## income = base 5 + interest + streak bonus + 1g win bonus (if battle won).
static func calculate_income(player: Dictionary, won_battle: bool) -> int:
	var base: int = 5
	var interest: int = calculate_interest(player.gold)
	var streak: int = maxi(player.get("win_streak", 0), player.get("loss_streak", 0))
	var streak_bonus: int = get_streak_bonus(streak)
	var win_bonus: int = 1 if won_battle else 0
	return base + interest + streak_bonus + win_bonus


# ── Apply Economy ────────────────────────────────────

## Apply end-of-round economy to a player Dictionary.
## Adds gold income (+ optional creep gold drops), grants 1 XP,
## and handles level-up loop with carry-over XP. Level max is 10.
## Returns a new player Dictionary (shallow copy).
static func apply_economy(player: Dictionary, won_battle: bool, creep_gold_drop: int = 0) -> Dictionary:
	var income: int = calculate_income(player, won_battle)
	var gold: int = player.gold + income + creep_gold_drop
	var xp: int = player.xp + 1
	var level: int = player.level
	var xp_to_level: int = player.xp_to_level

	# Level-up loop — carry over excess XP
	while xp >= xp_to_level and level < 10:
		xp -= xp_to_level
		level += 1
		xp_to_level = GameState.get_level_xp_requirement(level)

	var result: Dictionary = player.duplicate()
	result.gold = gold
	result.xp = xp
	result.level = level
	result.xp_to_level = xp_to_level
	return result
