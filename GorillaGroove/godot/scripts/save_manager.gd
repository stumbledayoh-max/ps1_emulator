extends Node
## SaveManager (Autoload) — sistema de ID, nome e personalização do gorila.
## Salva em user://gorilla_groove_save.cfg (ConfigFile).
## Desenvolvedor: FillDrez

const SAVE_PATH := "user://gorilla_groove_save.cfg"
const SECTION := "perfil"

var player_id: String = ""
var player_name: String = "Gorila"
var gorilla_color: Color = Color(0.09, 0.09, 0.11)  # preto clássico
var bananas: int = 0
var matches_played: int = 0

const COLOR_PRESETS: Array = [
	{"name": "Preto Clássico", "color": Color(0.09, 0.09, 0.11)},
	{"name": "Roxo Neon", "color": Color(0.59, 0.12, 0.86)},
	{"name": "Verde Selva", "color": Color(0.13, 0.55, 0.25)},
	{"name": "Vermelho Lava", "color": Color(0.75, 0.15, 0.12)},
	{"name": "Azul Oceano", "color": Color(0.10, 0.35, 0.80)},
	{"name": "Rosa Chiclete", "color": Color(0.95, 0.45, 0.65)},
	{"name": "Dourado Rei", "color": Color(0.90, 0.70, 0.15)},
	{"name": "Branco Neve", "color": Color(0.92, 0.92, 0.94)},
]

func _ready() -> void:
	load_profile()

func generate_id() -> String:
	var chars := "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
	var rng := RandomNumberGenerator.new()
	rng.randomize()
	var code := ""
	for i in 6:
		code += chars[rng.randi_range(0, chars.length() - 1)]
	return "GG-" + code

func load_profile() -> void:
	var cfg := ConfigFile.new()
	var err := cfg.load(SAVE_PATH)
	if err != OK:
		player_id = generate_id()
		save_profile()
		return
	player_id = str(cfg.get_value(SECTION, "id", generate_id()))
	player_name = str(cfg.get_value(SECTION, "name", "Gorila"))
	var c: Color = cfg.get_value(SECTION, "color", gorilla_color)
	gorilla_color = c
	bananas = int(cfg.get_value(SECTION, "bananas", 0))
	matches_played = int(cfg.get_value(SECTION, "matches", 0))

func save_profile() -> void:
	var cfg := ConfigFile.new()
	cfg.set_value(SECTION, "id", player_id)
	cfg.set_value(SECTION, "name", player_name)
	cfg.set_value(SECTION, "color", gorilla_color)
	cfg.set_value(SECTION, "bananas", bananas)
	cfg.set_value(SECTION, "matches", matches_played)
	cfg.save(SAVE_PATH)

func set_name(new_name: String) -> void:
	var clean := new_name.strip_edges()
	if clean.length() == 0:
		clean = "Gorila"
	if clean.length() > 12:
		clean = clean.substr(0, 12)
	player_name = clean
	save_profile()

func set_color(c: Color) -> void:
	gorilla_color = c
	save_profile()

func set_hat(hat_name: String) -> void:
	selected_hat = hat_name
	save_profile()

func add_bananas(amount: int) -> void:
	bananas += amount
	save_profile()

func register_match() -> void:
	matches_played += 1
	save_profile()
