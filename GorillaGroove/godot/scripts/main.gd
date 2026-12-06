extends Control
## Main (Menu principal) — Gorilla Groove
## Menu bonito com: sistema de ID, nome, personalização (nome + cor),
## salas online (10 jogadores), seleção de mapa e créditos.
## Desenvolvedor: FillDrez

const MAPS: Array = ["cidade", "canion", "praia"]
const MAP_LABELS: Array = ["🏙️ Cidade", "🏜️ Cânion", "🏖️ Praia"]

var _name_edit: LineEdit
var _id_label: Label
var _preview: Panel
var _preview_name: Label
var _color_buttons: Array[Button] = []
var _map_option: OptionButton
var _online_panel: PanelContainer
var _room_edit: LineEdit
var _ip_edit: LineEdit
var _status_label: Label
var _net: NetworkManager

func _ready() -> void:
	set_anchors_preset(Control.PRESET_FULL_RECT)
	_net = NetworkManager.new()
	add_child(_net)
	_build_ui()
	_refresh_profile_ui()

# ---------- UI ----------

func _panel_style(bg: Color, radius: int = 18) -> StyleBoxFlat:
	var s := StyleBoxFlat.new()
	s.bg_color = bg
	s.corner_radius_top_left = radius
	s.corner_radius_top_right = radius
	s.corner_radius_bottom_left = radius
	s.corner_radius_bottom_right = radius
	s.content_margin_left = 20
	s.content_margin_right = 20
	s.content_margin_top = 16
	s.content_margin_bottom = 16
	return s

func _big_button(text: String, color: Color) -> Button:
	var b := Button.new()
	b.text = text
	b.custom_minimum_size = Vector2(280, 56)
	b.add_theme_font_size_override("font_size", 22)
	b.add_theme_stylebox_override("normal", _panel_style(color, 14))
	b.add_theme_stylebox_override("hover", _panel_style(color.lightened(0.15), 14))
	b.add_theme_stylebox_override("pressed", _panel_style(color.darkened(0.1), 14))
	b.add_theme_color_override("font_color", Color.WHITE)
	return b

func _build_ui() -> void:
	# Fundo gradiente (2 painéis sobrepostos com transparência)
	var bg := ColorRect.new()
	bg.color = Color(0.04, 0.10, 0.18)
	bg.set_anchors_preset(Control.PRESET_FULL_RECT)
	add_child(bg)
	var bg2 := ColorRect.new()
	bg2.color = Color(0.05, 0.25, 0.14, 0.55)
	bg2.set_anchors_preset(Control.PRESET_FULL_RECT)
	bg2.offset_top = 260
	add_child(bg2)

	var center := CenterContainer.new()
	center.set_anchors_preset(Control.PRESET_FULL_RECT)
	add_child(center)

	var vbox := VBoxContainer.new()
	vbox.add_theme_constant_override("separation", 14)
	center.add_child(vbox)

	# Título
	var title := Label.new()
	title.text = "🦍 GORILLA GROOVE"
	title.add_theme_font_size_override("font_size", 64)
	title.add_theme_color_override("font_color", Color(1, 1, 1))
	title.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	vbox.add_child(title)
	var sub := Label.new()
	sub.text = "Empurre o chão com as mãos e voe pela selva!"
	sub.add_theme_font_size_override("font_size", 18)
	sub.add_theme_color_override("font_color", Color(0.75, 0.9, 0.8))
	sub.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	vbox.add_child(sub)

	# Cartão do perfil (ID + nome + cor)
	var card := PanelContainer.new()
	card.add_theme_stylebox_override("panel", _panel_style(Color(0, 0, 0, 0.45), 20))
	vbox.add_child(card)
	var card_box := VBoxContainer.new()
	card_box.add_theme_constant_override("separation", 10)
	card.add_child(card_box)

	# Preview do gorila
	var preview_row := HBoxContainer.new()
	preview_row.alignment = BoxContainer.ALIGNMENT_CENTER
	preview_row.add_theme_constant_override("separation", 16)
	card_box.add_child(preview_row)
	_preview = Panel.new()
	_preview.custom_minimum_size = Vector2(84, 84)
	_preview.add_theme_stylebox_override("panel", _panel_style(SaveManager.gorilla_color, 42))
	preview_row.add_child(_preview)
	var name_box := VBoxContainer.new()
	preview_row.add_child(name_box)
	_preview_name = Label.new()
	_preview_name.text = SaveManager.player_name
	_preview_name.add_theme_font_size_override("font_size", 26)
	name_box.add_child(_preview_name)
	_id_label = Label.new()
	_id_label.text = "ID: " + SaveManager.player_id
	_id_label.add_theme_font_size_override("font_size", 15)
	_id_label.add_theme_color_override("font_color", Color(0.7, 0.85, 0.9))
	name_box.add_child(_id_label)

	# Nome
	var name_row := HBoxContainer.new()
	name_row.add_theme_constant_override("separation", 8)
	card_box.add_child(name_row)
	var name_title := Label.new()
	name_title.text = "Nome:"
	name_title.custom_minimum_size = Vector2(70, 0)
	name_row.add_child(name_title)
	_name_edit = LineEdit.new()
	_name_edit.text = SaveManager.player_name
	_name_edit.max_length = 12
	_name_edit.placeholder_text = "Seu nome de gorila"
	_name_edit.custom_minimum_size = Vector2(220, 0)
	_name_edit.text_submitted.connect(_on_name_submitted)
	name_row.add_child(_name_edit)
	var save_name_btn := Button.new()
	save_name_btn.text = "Salvar"
	save_name_btn.pressed.connect(_on_name_submitted.bind(_name_edit.text))
	name_row.add_child(save_name_btn)

	# Cores
	var colors_title := Label.new()
	colors_title.text = "Cor do gorila:"
	card_box.add_child(colors_title)
	var colors_row := HBoxContainer.new()
	colors_row.add_theme_constant_override("separation", 8)
	card_box.add_child(colors_row)
	for preset in SaveManager.COLOR_PRESETS:
		var c: Color = preset["color"]
		var b := Button.new()
		b.text = ""
		b.custom_minimum_size = Vector2(44, 44)
		b.tooltip_text = str(preset["name"])
		b.add_theme_stylebox_override("normal", _panel_style(c, 22))
		b.add_theme_stylebox_override("hover", _panel_style(c.lightened(0.2), 22))
		b.pressed.connect(_on_color_chosen.bind(c))
		colors_row.add_child(b)
		_color_buttons.append(b)
	# Chapéus ORIGINAIS do Gorilla Tag (extraídos dos .hat via GitHub)
	var hat_title := Label.new()
	hat_title.text = "🎩 Chapéu (originais do Gorilla Tag):"
	card_box.add_child(hat_title)
	var hat_option := OptionButton.new()
	hat_option.add_item("🚫 Sem chapéu", -1)
	for i in Accessories.ORIGINAL_HATS.size():
		hat_option.add_item("🎩 " + str(Accessories.ORIGINAL_HATS[i]).replace("_", " "), i)
	# Seleciona o chapéu salvo
	var saved_idx := Accessories.ORIGINAL_HATS.find(SaveManager.selected_hat)
	hat_option.select(saved_idx if saved_idx >= 0 else -1)
	hat_option.item_selected.connect(_on_hat_selected)
	card_box.add_child(hat_option)

	# Mapa
	var map_row := HBoxContainer.new()
	map_row.add_theme_constant_override("separation", 8)
	card_box.add_child(map_row)
	var map_title := Label.new()
	map_title.text = "Mapa:"
	map_title.custom_minimum_size = Vector2(70, 0)
	map_row.add_child(map_title)
	_map_option = OptionButton.new()
	for i in MAPS.size():
		_map_option.add_item(str(MAP_LABELS[i]), i)
	map_row.add_child(_map_option)

	# Botões principais
	var btn_online := _big_button("🌐 Jogar Online (10 jogadores)", Color(0.55, 0.20, 0.75))
	btn_online.pressed.connect(_toggle_online_panel)
	vbox.add_child(btn_online)
	var btn_offline := _big_button("🎮 Treino Offline", Color(0.15, 0.55, 0.30))
	btn_offline.pressed.connect(_on_offline_pressed)
	vbox.add_child(btn_offline)
	var btn_help := _big_button("❓ Como Jogar", Color(0.20, 0.35, 0.65))
	btn_help.pressed.connect(_show_help)
	vbox.add_child(btn_help)

	# Painel online (criar / entrar em sala)
	_online_panel = PanelContainer.new()
	_online_panel.add_theme_stylebox_override("panel", _panel_style(Color(0, 0, 0, 0.55), 16))
	_online_panel.visible = false
	vbox.add_child(_online_panel)
	var ob := VBoxContainer.new()
	ob.add_theme_constant_override("separation", 8)
	_online_panel.add_child(ob)
	_room_edit = LineEdit.new()
	_room_edit.text = "Sala do Gorila"
	_room_edit.placeholder_text = "Nome da sala"
	ob.add_child(_room_edit)
	var create_btn := _big_button("➕ Criar sala (host)", Color(0.55, 0.20, 0.75))
	create_btn.pressed.connect(_on_create_room)
	ob.add_child(create_btn)
	_ip_edit = LineEdit.new()
	_ip_edit.text = "127.0.0.1"
	_ip_edit.placeholder_text = "IP do host (ex.: 192.168.1.10)"
	ob.add_child(_ip_edit)
	var join_btn := _big_button("🚪 Entrar na sala", Color(0.20, 0.35, 0.65))
	join_btn.pressed.connect(_on_join_room)
	ob.add_child(join_btn)
	_status_label = Label.new()
	_status_label.text = "Máximo: 10 jogadores por sala."
	_status_label.add_theme_color_override("font_color", Color(0.8, 0.85, 0.9))
	ob.add_child(_status_label)

	# Créditos
	var credits := Label.new()
	credits.text = "Desenvolvedor: FillDrez  •  Gorilla Groove v1.0"
	credits.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	credits.add_theme_color_override("font_color", Color(0.65, 0.7, 0.75))
	vbox.add_child(credits)

# ---------- Lógica ----------

func _refresh_profile_ui() -> void:
	_id_label.text = "ID: " + SaveManager.player_id + "   🍌 " + str(SaveManager.bananas)
	_preview_name.text = SaveManager.player_name
	_preview.add_theme_stylebox_override("panel", _panel_style(SaveManager.gorilla_color, 42))

func _on_name_submitted(text: String) -> void:
	SaveManager.set_name(text)
	_name_edit.text = SaveManager.player_name
	_refresh_profile_ui()

func _on_color_chosen(c: Color) -> void:
	SaveManager.set_color(c)
	_refresh_profile_ui()

func _on_offline_pressed() -> void:
	_start_game(false)

func _toggle_online_panel() -> void:
	_online_panel.visible = not _online_panel.visible

func _on_create_room() -> void:
	_net.create_room(_room_edit.text)
	_status_label.text = "Sala criada! Aguardando jogadores... (porta 7777)"
	_start_game(true)

func _on_join_room() -> void:
	_net.join_room(_ip_edit.text.strip_edges(), _room_edit.text)
	_status_label.text = "Conectando em " + _ip_edit.text + "..."
	_start_game(true)

func _start_game(online: bool) -> void:
	var game_scene := load("res://scenes/Game.tscn") as PackedScene
	var game := game_scene.instantiate()
	game.set_meta("online", online)
	game.set_meta("map", MAPS[_map_option.selected])
	game.set_meta("network", _net)
	get_tree().root.add_child.call_deferred(game)
	get_tree().current_scene.queue_free()

func _show_help() -> void:
	var dialog := AcceptDialog.new()
	dialog.title = "Como Jogar — Gorilla Groove"
	dialog.dialog_text = "🕹️ Use os 2 ANALÓGICOS na tela:\n• Analógico ESQUERDO = mão esquerda\n• Analógico DIREITO = mão direita\n\n👊 Empurre a mão contra o chão para baixo: o gorila é lançado para frente!\n\n⌨️ No PC: WASD move a mão esquerda, SETAS movem a mão direita.\n\n🍌 Colete bananas, explore os 3 mapas e jogue online com até 10 gorilas por sala.\n\nDesenvolvedor: FillDrez"
	dialog.custom_minimum_size = Vector2(520, 320)
	add_child(dialog)
	dialog.popup_centered()
