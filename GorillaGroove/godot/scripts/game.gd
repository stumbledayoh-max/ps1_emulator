extends Node3D
## Game — cena do jogo: mundo 3D, jogador, HUD com 2 analógicos e bots.
## Desenvolvedor: FillDrez

var _player: GorillaPlayer
var _map: MapBuilder
var _banana_label: Label
var _info_label: Label
var _bots: Array[Node3D] = []
var _rng := RandomNumberGenerator.new()

func _ready() -> void:
	_rng.randomize()
	var online: bool = bool(get_meta("online", false))
	var map_name: String = str(get_meta("map", "cidade"))
	SaveManager.register_match()

	# Luz e ambiente
	var sun := DirectionalLight3D.new()
	sun.rotation_degrees = Vector3(-50, -30, 0)
	sun.light_energy = 1.1
	add_child(sun)
	var env := WorldEnvironment.new()
	var e := Environment.new()
	e.background_mode = Environment.BG_COLOR
	e.background_color = Color(0.35, 0.55, 0.75)
	e.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	e.ambient_light_color = Color(0.6, 0.65, 0.7)
	e.ambient_light_energy = 0.6
	env.environment = e
	add_child(env)

	# Mapa
	_map = MapBuilder.new()
	add_child(_map)
	_map.build(map_name)
	_map.banana_collected.connect(_on_banana)

	# Jogador
	_player = GorillaPlayer.new()
	_player.position = Vector3(0, 0.5, 0)
	_player.map_builder = _map
	add_child(_player)

	# Bots (gorilas simulados — offline e para encher a sala online)
	var bot_count := 3 if not online else 5
	var bot_names := ["BananaKing", "Selva99", "GorilaPro", "MicoLouco", "ReiDaSelva", "PulaPula", "UgaUga", "MacacoMaluco", "ZéGorila"]
	var bot_colors := [Color(0.59, 0.12, 0.86), Color(0.13, 0.55, 0.25), Color(0.75, 0.15, 0.12), Color(0.10, 0.35, 0.80), Color(0.95, 0.45, 0.65)]
	for i in bot_count:
		var bot := GorillaBody.new()
		bot.body_color = bot_colors[i % bot_colors.size()]
		bot.position = Vector3(_rng.randf_range(-20, 20), 0, _rng.randf_range(-20, 20))
		bot.set_meta("name", bot_names[i % bot_names.size()])
		bot.set_meta("target", bot.position)
		add_child(bot)
		_bots.append(bot)

	_build_hud(map_name, online)

func _build_hud(map_name: String, online: bool) -> void:
	var hud := CanvasLayer.new()
	add_child(hud)

	# Topo: bananas + mapa + voltar
	var top := HBoxContainer.new()
	top.set_anchors_preset(Control.PRESET_TOP_WIDE)
	top.add_theme_constant_override("separation", 12)
	hud.add_child(top)
	_banana_label = Label.new()
	_banana_label.text = "🍌 " + str(SaveManager.bananas)
	_banana_label.add_theme_font_size_override("font_size", 24)
	top.add_child(_banana_label)
	_info_label = Label.new()
	_info_label.text = ("🌐 Online • " if online else "🎮 Treino • ") + map_name + " • " + SaveManager.player_name
	_info_label.add_theme_font_size_override("font_size", 18)
	top.add_child(_info_label)
	var spacer := Control.new()
	spacer.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	top.add_child(spacer)
	var back := Button.new()
	back.text = "⬅ Menu"
	back.pressed.connect(_back_to_menu)
	top.add_child(back)

	# Analógico esquerdo (mão esquerda)
	var joy_l := VirtualJoystick.new()
	joy_l.set_anchors_preset(Control.PRESET_BOTTOM_LEFT)
	joy_l.position = Vector2(30, -240)
	joy_l.size = Vector2(210, 210)
	joy_l.radius = 90.0
	joy_l.changed.connect(_on_stick_left)
	hud.add_child(joy_l)
	var label_l := Label.new()
	label_l.text = "MÃO ESQ."
	label_l.position = Vector2(55, -30)
	hud.add_child(label_l)

	# Analógico direito (mão direita)
	var joy_r := VirtualJoystick.new()
	joy_r.set_anchors_preset(Control.PRESET_BOTTOM_RIGHT)
	joy_r.position = Vector2(-240, -240)
	joy_r.size = Vector2(210, 210)
	joy_r.radius = 90.0
	joy_r.changed.connect(func(v: Vector2) -> void: _player.set_stick(1, v))
	hud.add_child(joy_r)
	var label_r := Label.new()
	label_r.text = "MÃO DIR."
	label_r.position = Vector2(-115, -30)
	hud.add_child(label_r)

func _on_stick_left(v: Vector2) -> void:
	_player.set_stick(0, v)

func _on_stick_right(v: Vector2) -> void:
	_player.set_stick(1, v)

func _process(delta: float) -> void:
	# Bots vagando pelo mapa (simulação de outros jogadores)
	for bot in _bots:
		if not is_instance_valid(bot):
			continue
		var target: Vector3 = bot.get_meta("target")
		var dir := target - bot.position
		dir.y = 0
		if dir.length() < 1.0:
			target = Vector3(_rng.randf_range(-25, 25), 0, _rng.randf_range(-25, 25))
			bot.set_meta("target", target)
		else:
			bot.position += dir.normalized() * 2.2 * delta
			bot.rotation.y = lerp_angle(bot.rotation.y, atan2(dir.x, dir.z), delta * 5.0)
		# Balanço dos braços dos bots
		var t := Time.get_ticks_msec() / 1000.0
		bot.solve_arm(0, bot.global_position + Vector3(-0.5, 0.4 + sin(t * 3.0) * 0.2, 0.4))
		bot.solve_arm(1, bot.global_position + Vector3(0.5, 0.4 + cos(t * 3.0) * 0.2, 0.4))

func _on_banana() -> void:
	_banana_label.text = "🍌 " + str(SaveManager.bananas)

func _back_to_menu() -> void:
	var main_scene := load("res://scenes/Main.tscn") as PackedScene
	var main := main_scene.instantiate()
	get_tree().root.add_child.call_deferred(main)
	get_tree().current_scene.queue_free()
