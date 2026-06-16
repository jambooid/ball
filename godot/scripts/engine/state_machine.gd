extends RefCounted
class_name StateMachine
## State machine — phase transitions, timers, and per-tick updates.

# ─── Constants ───────────────────────────────────────────

const TRANSITIONS: Dictionary = {
	"LOBBY": ["PREPARATION"],
	"PREPARATION": ["BATTLE"],
	"BATTLE": ["RESULT"],
	"RESULT": ["PREPARATION", "GAME_OVER"],
	"GAME_OVER": [],
}

const PHASE_TIMERS: Dictionary = {
	"PREPARATION": 30000,
	"RESULT": 3000,
}

const AUTO_TRANSITIONS: Dictionary = {
	"PREPARATION": "BATTLE",
	"RESULT": "PREPARATION",
}

# ─── Validation ──────────────────────────────────────────

## Check whether a phase transition is allowed by the TRANSITIONS table.
static func is_transition_valid(from_phase: String, to_phase: String) -> bool:
	var allowed: Array = TRANSITIONS.get(from_phase, [])
	return to_phase in allowed

# ─── Transition ──────────────────────────────────────────

## Change the game state to a new phase. Handles:
## - GAME_OVER guard when alive_players <= 1 on entering RESULT
## - Timer setup for timed phases
## - Round increment on PREPARATION
## - Battle state reset on BATTLE
## Returns a new state Dictionary (immutable style).
static func transition(state: Dictionary, to_phase: String) -> Dictionary:
	var from_phase: String = state.get("phase", "LOBBY")

	# GAME_OVER guard: if going to RESULT but only 1 player alive, end the game
	# Must return early (before validation) so we don't check BATTLE->GAME_OVER
	if to_phase == "RESULT":
		var alive_count: int = 0
		for p in state.get("players", []):
			if p.get("status", "eliminated") == "alive":
				alive_count += 1
		if alive_count <= 1:
			var result: Dictionary = state.duplicate(true)
			result["phase"] = "GAME_OVER"
			result["global_timer"] = 0
			return result

	# Validate the transition
	if not is_transition_valid(from_phase, to_phase):
		push_warning("StateMachine: invalid transition %s -> %s" % [from_phase, to_phase])
		return state

	var result: Dictionary = state.duplicate(true)
	result["phase"] = to_phase

	# Set phase timer (0 for untimed phases like BATTLE, LOBBY, GAME_OVER)
	result["global_timer"] = PHASE_TIMERS.get(to_phase, 0)

	# Increment round when entering PREPARATION
	if to_phase == "PREPARATION":
		result["round"] = state.get("round", 0) + 1

	# Reset battle state when entering BATTLE
	if to_phase == "BATTLE":
		result["battle_tick"] = 0
		result["battle_events"] = []

	return result

# ─── Tick ────────────────────────────────────────────────

## Advance the game by delta milliseconds. For BATTLE phase this
## increments battle_tick; for timed phases it decrements the timer
## and triggers auto-transitions when the timer reaches 0.
## Returns a new state Dictionary.
static func tick(state: Dictionary, delta: float) -> Dictionary:
	var phase: String = state.get("phase", "LOBBY")

	if phase == "BATTLE":
		# Battle uses tick-based resolution, not wall-clock timer
		var result: Dictionary = state.duplicate(true)
		result["battle_tick"] = state.get("battle_tick", 0) + 1
		return result

	# Timed phases: decrement global_timer by delta (ms), clamped at 0
	var current_timer: float = state.get("global_timer", 0)
	var new_timer: float = max(0.0, current_timer - delta)

	var result: Dictionary = state.duplicate(true)
	result["global_timer"] = new_timer

	# Check for auto-transition
	var auto_to: String = AUTO_TRANSITIONS.get(phase, "")
	if auto_to != "" and new_timer <= 0:
		result = transition(result, auto_to)

	return result
