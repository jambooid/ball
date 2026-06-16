extends RefCounted
class_name Units
## Unit definitions — static data for all 32 units.

const UNIT_DEFS: Array[Dictionary] = [
	# ── Human ────────────────────────────────
	{ id="human_warrior",  name="Knight",      race="Human", cls="Warrior",  cost=1, hp=120, atk=22, spd=0.9, rng=1, arm=8 },
	{ id="human_archer",   name="Ranger",      race="Human", cls="Archer",   cost=2, hp=80,  atk=30, spd=1.2, rng=4, arm=3 },
	{ id="human_mage",     name="Sorceress",   race="Human", cls="Mage",     cost=3, hp=70,  atk=25, spd=0.8, rng=3, arm=2,
	  ability={ name="Fireball", desc="Deals 150% damage", mana=100, type="targeted", eff={ dmg=1.5 } } },
	{ id="human_healer",   name="Cleric",      race="Human", cls="Healer",   cost=2, hp=90,  atk=15, spd=0.7, rng=3, arm=4,
	  ability={ name="Heal", desc="Heals ally 80 HP", mana=80, type="targeted", eff={ heal=80 } } },
	{ id="human_tank",     name="Paladin",     race="Human", cls="Tank",     cost=3, hp=200, atk=18, spd=0.6, rng=1, arm=12 },
	{ id="human_assassin", name="Spy",         race="Human", cls="Assassin", cost=2, hp=85,  atk=32, spd=1.1, rng=1, arm=3, jump=true },

	# ── Elf ──────────────────────────────────
	{ id="elf_warrior",    name="Blade",       race="Elf", cls="Warrior",   cost=2, hp=100, atk=26, spd=1.1, rng=1, arm=5 },
	{ id="elf_archer",     name="Sniper",      race="Elf", cls="Archer",    cost=3, hp=75,  atk=38, spd=1.4, rng=4, arm=2 },
	{ id="elf_mage",       name="Druid",       race="Elf", cls="Mage",      cost=2, hp=85,  atk=22, spd=0.9, rng=3, arm=3,
	  ability={ name="Entangle", desc="Stuns target 60 ticks", mana=100, type="targeted", eff={ stun=60 } } },
	{ id="elf_healer",     name="Priestess",   race="Elf", cls="Healer",    cost=1, hp=70,  atk=12, spd=0.8, rng=3, arm=2,
	  ability={ name="Regrowth", desc="Heals ally 60 HP", mana=70, type="targeted", eff={ heal=60 } } },
	{ id="elf_tank",       name="Warden",      race="Elf", cls="Tank",      cost=4, hp=250, atk=22, spd=0.7, rng=1, arm=10 },
	{ id="elf_assassin",   name="Shadow",      race="Elf", cls="Assassin",  cost=3, hp=90,  atk=40, spd=1.3, rng=1, arm=3, jump=true },

	# ── Undead ───────────────────────────────
	{ id="undead_warrior", name="Death Knight",race="Undead", cls="Warrior", cost=3, hp=140, atk=28, spd=0.9, rng=1, arm=7 },
	{ id="undead_archer",  name="Bone Archer", race="Undead", cls="Archer",  cost=1, hp=60,  atk=24, spd=1.1, rng=4, arm=2 },
	{ id="undead_mage",    name="Lich",        race="Undead", cls="Mage",    cost=4, hp=80,  atk=35, spd=0.7, rng=3, arm=3,
	  ability={ name="Frost Nova", desc="AOE 120% dmg radius 2", mana=100, type="aoe", eff={ dmg=1.2, aoe=2 } } },
	{ id="undead_healer",  name="Necromancer", race="Undead", cls="Healer",  cost=3, hp=75,  atk=18, spd=0.8, rng=3, arm=2,
	  ability={ name="Life Drain", desc="Heals self 100", mana=90, type="self", eff={ heal=100 } } },
	{ id="undead_tank",    name="Abomination", race="Undead", cls="Tank",    cost=2, hp=220, atk=16, spd=0.5, rng=1, arm=8 },
	{ id="undead_assassin",name="Wraith",      race="Undead", cls="Assassin",cost=4, hp=100, atk=45, spd=1.2, rng=1, arm=4, jump=true },

	# ── Orc ──────────────────────────────────
	{ id="orc_warrior",    name="Berserker",   race="Orc", cls="Warrior",   cost=3, hp=180, atk=35, spd=0.8, rng=1, arm=5 },
	{ id="orc_archer",     name="Spear Thrower",race="Orc", cls="Archer",   cost=2, hp=110, atk=28, spd=0.9, rng=4, arm=4 },
	{ id="orc_mage",       name="Shaman",      race="Orc", cls="Mage",      cost=1, hp=100, atk=18, spd=0.7, rng=3, arm=3,
	  ability={ name="Bloodlust", desc="Buffs ally +15 ATK 80 ticks", mana=80, type="targeted", eff={ batk=15, bdur=80 } } },
	{ id="orc_healer",     name="Witch Doctor",race="Orc", cls="Healer",    cost=2, hp=95,  atk=14, spd=0.7, rng=3, arm=3,
	  ability={ name="Healing Ward", desc="Heals ally 70 HP", mana=75, type="targeted", eff={ heal=70 } } },
	{ id="orc_tank",       name="Warlord",     race="Orc", cls="Tank",      cost=4, hp=300, atk=24, spd=0.6, rng=1, arm=10 },
	{ id="orc_assassin",   name="Stalker",     race="Orc", cls="Assassin",  cost=2, hp=120, atk=30, spd=1.0, rng=1, arm=4 },

	# ── Beast ────────────────────────────────
	{ id="beast_warrior",  name="Werewolf",    race="Beast", cls="Warrior",  cost=2, hp=130, atk=28, spd=1.0, rng=1, arm=4 },
	{ id="beast_archer",   name="HawkEye",     race="Beast", cls="Archer",   cost=3, hp=85,  atk=35, spd=1.3, rng=4, arm=2 },
	{ id="beast_mage",     name="Storm Caller",race="Beast", cls="Mage",     cost=3, hp=80,  atk=28, spd=0.8, rng=3, arm=2,
	  ability={ name="Lightning", desc="Deals 130% damage", mana=90, type="targeted", eff={ dmg=1.3 } } },
	{ id="beast_healer",   name="Nymph",       race="Beast", cls="Healer",   cost=1, hp=65,  atk=10, spd=0.9, rng=3, arm=1,
	  ability={ name="Mend", desc="Heals ally 50 HP", mana=60, type="targeted", eff={ heal=50 } } },
	{ id="beast_tank",     name="Bear",        race="Beast", cls="Tank",     cost=2, hp=240, atk=20, spd=0.5, rng=1, arm=7 },
	{ id="beast_assassin", name="Prowler",     race="Beast", cls="Assassin", cost=3, hp=95,  atk=38, spd=1.2, rng=1, arm=3, jump=true },

	# ── Specials ─────────────────────────────
	{ id="dragon_warrior", name="Dragon Knight",race="Human", cls="Warrior", cost=5, hp=250, atk=50, spd=0.8, rng=1, arm=12,
	  ability={ name="Dragon Breath", desc="AOE 200% dmg radius 2", mana=120, type="aoe", eff={ dmg=2.0, aoe=2 } } },
	{ id="phoenix_mage",   name="Phoenix",     race="Beast", cls="Mage",     cost=5, hp=150, atk=40, spd=0.7, rng=3, arm=5,
	  ability={ name="Rebirth", desc="Heals to full HP on death once", mana=999, type="passive", eff={ heal=999 } } },
]

static func get_def(definition_id: String) -> Dictionary:
	for d in UNIT_DEFS:
		if d.id == definition_id:
			return d
	return {}

static func get_units_by_cost(cost: int) -> Array:
	var result: Array = []
	for d in UNIT_DEFS:
		if d.cost == cost:
			result.append(d)
	return result

static func get_units_by_race(race: String) -> Array:
	var result: Array = []
	for d in UNIT_DEFS:
		if d.race == race:
			result.append(d)
	return result

static func get_units_by_class(cls: String) -> Array:
	var result: Array = []
	for d in UNIT_DEFS:
		if d.cls == cls:
			result.append(d)
	return result
