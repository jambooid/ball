extends GutTest
## Tests for the StateMachine class — phase transitions, timers, and tick updates.

# ─── Helpers ────────────────────────────────────────────────────────────────

func make_state(overrides := {}) -> Dictionary:
	var p1 := {
		id = "p1",
		name = "Test Human",
		is_human = true,
		hp = 100,
		status = "alive",
		gold = 10,
		level = 1,
		xp = 0,
		xp_to_level = 4,
		bench = [],
		board = [],
		synergies = [],
		win_streak = 0,
		loss_streak = 0,
		last_opponent_id = null,
	}
	var p2 := {
		id = "p2",
		name = "AI Test",
		is_human = false,
		hp = 100,
		status = "alive",
		gold = 10,
		level = 1,
		xp = 0,
		xp_to_level = 4,
		bench = [],
		board = [],
		synergies = [],
		win_streak = 0,
		loss_streak = 0,
		last_opponent_id = null,
	}

	var state := {
		phase = "PREPARATION",
		round = 1,
		players = [p1, p2],
		human_player_id = "p1",
		shop = [],
		global_timer = 30000,
		battle_events = [],
		battle_tick = 0,
		winner = null,
	}

	if not overrides.is_empty():
		for key in overrides:
			state[key] = overrides[key]

	return state

# ─── is_transition_valid ────────────────────────────────────────────────────

func test_lobby_to_preparation_valid() -> void:
	assert_true(StateMachine.is_transition_valid("LOBBY", "PREPARATION"),
		"LOBBY -> PREPARATION should be valid")

func test_preparation_to_battle_valid() -> void:
	assert_true(StateMachine.is_transition_valid("PREPARATION", "BATTLE"),
		"PREPARATION -> BATTLE should be valid")

func test_battle_to_result_valid() -> void:
	assert_true(StateMachine.is_transition_valid("BATTLE", "RESULT"),
		"BATTLE -> RESULT should be valid")

func test_result_to_preparation_valid() -> void:
	assert_true(StateMachine.is_transition_valid("RESULT", "PREPARATION"),
		"RESULT -> PREPARATION should be valid")

func test_invalid_transition() -> void:
	assert_false(StateMachine.is_transition_valid("BATTLE", "LOBBY"),
		"BATTLE -> LOBBY should be invalid")

func test_game_over_no_transitions() -> void:
	assert_false(StateMachine.is_transition_valid("GAME_OVER", "LOBBY"),
		"GAME_OVER -> LOBBY should be invalid")
	assert_false(StateMachine.is_transition_valid("GAME_OVER", "PREPARATION"),
		"GAME_OVER -> PREPARATION should be invalid")
	assert_false(StateMachine.is_transition_valid("GAME_OVER", "BATTLE"),
		"GAME_OVER -> BATTLE should be invalid")
	assert_false(StateMachine.is_transition_valid("GAME_OVER", "RESULT"),
		"GAME_OVER -> RESULT should be invalid")

# ─── transition ─────────────────────────────────────────────────────────────

func test_transition_sets_timer() -> void:
	var state := make_state({ phase = "PREPARATION", global_timer = 30000 })
	var result := StateMachine.transition(state, "BATTLE")
	assert_eq(result.global_timer, 0, "BATTLE phase should have timer 0")

func test_transition_to_preparation_sets_30s() -> void:
	# From RESULT with 2 alive players, transitioning to PREPARATION sets 30s timer
	var state := make_state({ phase = "RESULT", global_timer = 3000 })
	var result := StateMachine.transition(state, "PREPARATION")
	assert_eq(result.global_timer, 30000, "PREPARATION phase should have 30s timer")

func test_transition_increments_round() -> void:
	var state := make_state({ phase = "RESULT", round = 2 })
	var result := StateMachine.transition(state, "PREPARATION")
	assert_eq(result.round, 3, "Round should increment by 1 when entering PREPARATION")

func test_transition_game_over_when_last_alive() -> void:
	# Only 1 alive player — transitioning to RESULT should force GAME_OVER
	var p1 := {
		id = "p1", name = "Last Alive", is_human = true, hp = 50, status = "alive",
		gold = 10, level = 1, xp = 0, xp_to_level = 4, bench = [], board = [],
		synergies = [], win_streak = 0, loss_streak = 0, last_opponent_id = null,
	}
	var p2 := {
		id = "p2", name = "Eliminated", is_human = false, hp = 0, status = "eliminated",
		gold = 10, level = 1, xp = 0, xp_to_level = 4, bench = [], board = [],
		synergies = [], win_streak = 0, loss_streak = 0, last_opponent_id = null,
	}
	var state := make_state({ phase = "BATTLE", players = [p1, p2] })
	var result := StateMachine.transition(state, "RESULT")
	assert_eq(result.phase, "GAME_OVER", "Only 1 alive player should force GAME_OVER")

func test_transition_resets_battle_tick() -> void:
	var state := make_state({
		phase = "PREPARATION",
		battle_tick = 99,
		battle_events = [{ type = "old_event" }],
	})
	var result := StateMachine.transition(state, "BATTLE")
	assert_eq(result.battle_tick, 0, "Battle tick should reset to 0")
	assert_eq(result.battle_events.size(), 0, "Battle events should be cleared")

# ─── tick ───────────────────────────────────────────────────────────────────

func test_tick_decrements_timer() -> void:
	var state := make_state({ phase = "PREPARATION", global_timer = 20000 })
	var result := StateMachine.tick(state, 5000.0)
	assert_eq(result.global_timer, 15000, "Timer should decrease by delta")

func test_tick_auto_transition_when_timer_zero() -> void:
	var state := make_state({ phase = "PREPARATION", global_timer = 1000 })
	var result := StateMachine.tick(state, 2000.0)
	# Timer goes to 0, auto-transition fires: PREPARATION -> BATTLE
	assert_eq(result.phase, "BATTLE", "Should auto-transition from PREPARATION to BATTLE when timer hits 0")

func test_battle_tick_increments() -> void:
	var state := make_state({ phase = "BATTLE", battle_tick = 5 })
	var result := StateMachine.tick(state, 100.0)
	assert_eq(result.battle_tick, 6, "Battle tick should increment by 1 each call")
