class_name GorillaPlayer
extends CharacterBody3D
## GorillaPlayer — LOCOMOÇÃO DE GORILA (estilo Gorilla Tag) para Godot 4.
##
## Como funciona:
##  - Os 2 analógicos (VirtualJoystick) controlam as MÃOS esquerda e direita.
##  - Cada mão tem um alvo no espaço em frente ao corpo (alcance do braço).
##  - Quando a mão toca o chão e o jogador empurra (analógico para baixo/trás),
##    o corpo recebe impulso na direção OPOSITÀ — igual ao Gorilla Tag.
##  - Sem mãos no chão, o gorila cai por gravidade e pode planar no ar.
##
## Teclado (fallback no PC): WASD/Setas movem as mãos quando não há toque.
## Desenvolvedor: FillDrez

const GRAVITY := 22.0
const PUSH_FORCE := 14.0
const HAND_REACH := 1.05
const HAND_HEIGHT := 0.9

var hand_targets: Array[Vector3] = [Vector3.ZERO, Vector3.ZERO]  # mundo
var hand_on_ground: Array[bool] = [false, false]
var body: GorillaBody
var map_builder: MapBuilder
var enabled_input: bool = true

var _stick_values: Array[Vector2] = [Vector2.ZERO, Vector2.ZERO]
var _hand_local: Array[Vector3] = [Vector3(-0.55, HAND_HEIGHT, 0.55), Vector3(0.55, HAND_HEIGHT, 0.55)]

func _ready() -> void:
	body = GorillaBody.new()
	add_child(body)
	body.body_color = SaveManager.gorilla_color
	# Chapéu original selecionado no menu (se houver)
	if SaveManager.selected_hat != "":
		var hat := Accessories.make_hat_original(SaveManager.selected_hat)
		if hat != null:
			body.set_hat(hat)
	# Colisão do corpo
	var shape := CollisionShape3D.new()
	var cap := CapsuleShape3D.new()
	cap.radius = 0.35
	cap.height = 1.4
	shape.shape = cap
	shape.position = Vector3(0, 1.0, 0)
	add_child(shape)
	# Câmera de terceira pessoa
	var cam := Camera3D.new()
	cam.position = Vector3(0, 2.6, 4.2)
	cam.rotation_degrees = Vector3(-18, 0, 0)
	cam.fov = 65.0
	add_child(cam)
	current_camera = cam

func set_stick(side: int, value: Vector2) -> void:
	_stick_values[side] = value

func _physics_process(delta: float) -> void:
	if not enabled_input:
		return

	# 1) Atualiza o alvo de cada mão a partir do analógico
	for side in 2:
		var stick := _stick_values[side]
		# Fallback de teclado: WASD move a mão esquerda, setas a direita
		if stick.length() < 0.05:
			stick = _keyboard_stick(side)
		var base_x := -0.55 if side == 0 else 0.55
		_hand_local[side] = Vector3(
			base_x + stick.x * 0.55,
			clampf(HAND_HEIGHT - stick.y * 0.85, 0.05, 1.9),
			0.55 + stick.y * 0.35
		)
		hand_targets[side] = global_transform * _hand_local[side]

	# 2) Resolve o IK dos braços
	body.solve_arm(0, hand_targets[0])
	body.solve_arm(1, hand_targets[1])

	# 3) Detecção de contato da mão com o chão + impulso (locomoção)
	for side in 2:
		var target := hand_targets[side]
		var was := hand_on_ground[side]
		hand_on_ground[side] = target.y <= 0.12
		if hand_on_ground[side] and not was:
			# Mão encostou: empurra o corpo para longe do ponto de contato
			var push_dir := (global_position - target)
			push_dir.y = 0.0
			if push_dir.length() < 0.05:
				push_dir = -global_transform.basis.z
			push_dir = push_dir.normalized()
			# Força proporcional ao quanto o analógico está "para baixo"
			var strength := clampf(-_stick_values[side].y + 0.4, 0.2, 1.2)
			velocity += push_dir * PUSH_FORCE * strength * delta * 8.0
			velocity.y += 3.5 * strength

	# 4) Gravidade + movimento
	if not is_on_floor():
		velocity.y -= GRAVITY * delta
	else:
		# Atrito no chão
		velocity.x = move_toward(velocity.x, 0.0, 20.0 * delta)
		velocity.z = move_toward(velocity.z, 0.0, 20.0 * delta)
		if velocity.y < 0.0:
			velocity.y = -1.0

	# 5) Coleta de bananas do mapa
	if map_builder:
		if map_builder.try_collect(global_position + Vector3(0, 1.0, 0)):
			SaveManager.add_bananas(1)

	move_and_slide()

	# 6) Trava dentro da arena
	global_position.x = clampf(global_position.x, -38.0, 38.0)
	global_position.z = clampf(global_position.z, -38.0, 38.0)
	if global_position.y < 0.0:
		global_position.y = 0.0

func _keyboard_stick(side: int) -> Vector2:
	var v := Vector2.ZERO
	if side == 0:
		if Input.is_key_pressed(KEY_A):
			v.x -= 1.0
		if Input.is_key_pressed(KEY_D):
			v.x += 1.0
		if Input.is_key_pressed(KEY_W):
			v.y -= 1.0
		if Input.is_key_pressed(KEY_S):
			v.y += 1.0
	else:
		if Input.is_key_pressed(KEY_LEFT):
			v.x -= 1.0
		if Input.is_key_pressed(KEY_RIGHT):
			v.x += 1.0
		if Input.is_key_pressed(KEY_UP):
			v.y -= 1.0
		if Input.is_key_pressed(KEY_DOWN):
			v.y += 1.0
	return v
