extends GutTest
## Tests for hex coordinate math and board pixel conversions.
## HexUtils is a RefCounted without class_name, so we preload the script.

const HexUtils = preload("res://scripts/gameplay/hex_utils.gd")

# ─── hex_to_pixel ───────────────────────────────────────────────────────────

func test_hex_to_pixel_basic() -> void:
	# (0, 0) should map to pixel origin
	var pixel := HexUtils.hex_to_pixel(0, 0)
	assert_almost_eq(pixel.x, 0.0, 0.01, "hex(0,0) x should be 0")
	assert_almost_eq(pixel.y, 0.0, 0.01, "hex(0,0) y should be 0")

# ─── hex_neighbors ──────────────────────────────────────────────────────────

func test_hex_neighbors_returns_6() -> void:
	var neighbors := HexUtils.hex_neighbors(3, 3)
	assert_eq(neighbors.size(), 6, "Center hex should have 6 neighbors")

func test_hex_neighbors_edge_fewer() -> void:
	# hex_neighbors returns all 6 regardless of board bounds,
	# but filtering by is_hex_on_board yields fewer for edge hexes
	var neighbors := HexUtils.hex_neighbors(0, 0)
	var on_board := 0
	for n in neighbors:
		if HexUtils.is_hex_on_board(n.q, n.r):
			on_board += 1
	assert_lt(on_board, 6, "Edge hex should have fewer than 6 on-board neighbors")

# ─── hex_distance ───────────────────────────────────────────────────────────

func test_hex_distance_same() -> void:
	var a := { q = 3, r = 3 }
	var b := { q = 3, r = 3 }
	var dist := HexUtils.hex_distance(a, b)
	assert_eq(dist, 0, "Distance from a hex to itself should be 0")

func test_hex_distance_distant() -> void:
	var a := { q = 0, r = 0 }
	var b := { q = 3, r = 3 }
	var dist := HexUtils.hex_distance(a, b)
	# cube(0,0)=(0,0,0), cube(3,3)=x=3-(3-1)/2=2, z=3, y=-5 → max(2,5,3)=5
	assert_eq(dist, 5, "Distance from (0,0) to (3,3) should be 5")

# ─── is_hex_on_board ────────────────────────────────────────────────────────

func test_is_hex_on_board_valid() -> void:
	assert_true(HexUtils.is_hex_on_board(0, 0), "(0,0) should be on board")

func test_is_hex_on_board_out_of_bounds() -> void:
	assert_false(HexUtils.is_hex_on_board(7, 7), "(7,7) should be off board (cols=7, rows=8)")
	assert_false(HexUtils.is_hex_on_board(-1, 0), "(-1,0) should be off board")

# ─── create_board_tiles ─────────────────────────────────────────────────────

func test_create_board_tiles() -> void:
	var tiles := HexUtils.create_board_tiles()
	assert_eq(tiles.size(), 56, "7x8 board should have 56 tiles")

# ─── hexes_in_range ─────────────────────────────────────────────────────────

func test_hexes_in_range_center_returns_7() -> void:
	# Range 1 from a center hex should include the center + all 6 neighbors = 7 hexes
	# Using (3,4) which is in the middle of the 7x8 board with all neighbors on board
	var results := HexUtils.hexes_in_range(3, 4, 1)
	assert_eq(results.size(), 7, "Range 1 from center should return 7 hexes (center + 6 neighbors)")

# ─── hex_key ────────────────────────────────────────────────────────────────

func test_hex_key() -> void:
	var key := HexUtils.hex_key(3, 4)
	assert_eq(key, "3,4", "hex_key should return 'q,r' format")

# ─── pixel_to_hex round-trip ────────────────────────────────────────────────

func test_pixel_to_hex_roundtrip() -> void:
	var q := 3
	var r := 2
	var pixel := HexUtils.hex_to_board_pixel(q, r)
	var hex := HexUtils.pixel_to_hex(pixel.x, pixel.y)
	# Round-trip back to the original hex
	assert_eq(hex.q, q, "Round-trip should preserve q coordinate")
	assert_eq(hex.r, r, "Round-trip should preserve r coordinate")
