extends RefCounted
## Hex coordinate math and board pixel conversions for Godot 2D.

const HEX_SIZE: float = 40.0
const BOARD_OFFSET_X: float = 55.0
const BOARD_OFFSET_Y: float = 70.0
const BOARD_COLS: int = 7
const BOARD_ROWS: int = 8

# ── Hex Grid (odd-r offset, pointy-top) ─────────────

static func hex_to_pixel(q: int, r: int) -> Vector2:
	var parity: float = float(r & 1)
	var x: float = HEX_SIZE * sqrt(3.0) * (float(q) + 0.5 * parity)
	var y: float = HEX_SIZE * 1.5 * float(r)
	return Vector2(x, y)

static func hex_to_board_pixel(q: int, r: int) -> Vector2:
	var p: Vector2 = hex_to_pixel(q, r)
	return Vector2(p.x + BOARD_OFFSET_X, p.y + BOARD_OFFSET_Y)

static func pixel_to_hex(board_x: float, board_y: float) -> Dictionary:
	var x: float = board_x - BOARD_OFFSET_X
	var y: float = board_y - BOARD_OFFSET_Y
	var r_frac: float = (2.0 / 3.0) * y / HEX_SIZE
	var r: int = roundi(r_frac)
	var parity: int = r & 1
	var q_frac: float = x / (HEX_SIZE * sqrt(3.0)) - 0.5 * float(parity)
	var result: Dictionary = _hex_round(q_frac, r_frac)
	return {
		q = clamp(result.q, 0, BOARD_COLS - 1),
		r = clamp(result.r, 0, BOARD_ROWS - 1),
	}

static func _hex_round(q_frac: float, r_frac: float) -> Dictionary:
	var q: int = roundi(q_frac)
	var r: int = roundi(r_frac)
	var sq: float = q_frac - float(q)
	var sr: float = r_frac - float(r)
	if absf(sq) >= absf(sr):
		q = roundi(q_frac)
		r = roundi(r_frac + sq / 2.0)
	else:
		q = roundi(q_frac + sr / 2.0)
		r = roundi(r_frac)
	return { q = clamp(q, 0, BOARD_COLS - 1), r = clamp(r, 0, BOARD_ROWS - 1) }

# ── Hex Corners (pointy-top) ─────────────────────────

static func get_hex_corners(center: Vector2) -> PackedVector2Array:
	var corners: PackedVector2Array = PackedVector2Array()
	corners.resize(6)
	for i in range(6):
		var angle: float = deg_to_rad(60.0 * float(i) - 90.0)
		corners[i] = Vector2(
			center.x + HEX_SIZE * cos(angle),
			center.y + HEX_SIZE * sin(angle),
		)
	return corners

# ── Cube Coordinate Conversion ───────────────────────

static func _offset_to_cube(q: int, r: int) -> Dictionary:
	var x: int = q - (r - (r & 1)) / 2
	var z: int = r
	var y: int = -x - z
	return { x = x, y = y, z = z }

# ── Hex Math ─────────────────────────────────────────

static func hex_distance(a: Dictionary, b: Dictionary) -> int:
	var ac: Dictionary = _offset_to_cube(a.q, a.r)
	var bc: Dictionary = _offset_to_cube(b.q, b.r)
	return maxi(maxi(abs(ac.x - bc.x), abs(ac.y - bc.y)), abs(ac.z - bc.z))

static func hex_neighbors(q: int, r: int) -> Array:
	var is_even: bool = r % 2 == 0
	var offsets: Array
	if is_even:
		offsets = [[1, 0], [0, -1], [-1, -1], [-1, 0], [-1, 1], [0, 1]]
	else:
		offsets = [[1, 0], [1, -1], [0, -1], [-1, 0], [0, 1], [1, 1]]
	var result: Array = []
	for off in offsets:
		result.append({ q = q + off[0], r = r + off[1] })
	return result

static func is_hex_on_board(q: int, r: int) -> bool:
	return q >= 0 and q < BOARD_COLS and r >= 0 and r < BOARD_ROWS

static func create_board_tiles() -> Array:
	var tiles: Array = []
	for q in range(BOARD_COLS):
		for r in range(BOARD_ROWS):
			tiles.append({ q = q, r = r })
	return tiles

static func hex_key(q: int, r: int) -> String:
	return "%d,%d" % [q, r]

static func hexes_in_range(center_q: int, center_r: int, range_val: int) -> Array:
	var results: Array = []
	for dq in range(-range_val, range_val + 1):
		var dr_start: int = maxi(-range_val, -dq - range_val)
		var dr_end: int = mini(range_val, -dq + range_val)
		for dr in range(dr_start, dr_end + 1):
			var hq: int = center_q + dq
			var hr: int = center_r + dr
			if is_hex_on_board(hq, hr) and hex_distance(
				{ q = center_q, r = center_r }, { q = hq, r = hr }
			) <= range_val:
				results.append({ q = hq, r = hr })
	return results
