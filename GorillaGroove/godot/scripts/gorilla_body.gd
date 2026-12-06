class_name GorillaBody
extends Node3D
## GorillaBody — corpo do gorila montado 100% em código (sem arquivos externos).
## Substitui o rig "gorilla-tag-ik-rig.zip": os braços usam IK analítico de 2 ossos
## (ombro -> cotovelo -> mão), calculado a cada frame em solve_arm().
## Desenvolvedor: FillDrez

const FACE_COLOR := Color(0.80, 0.77, 0.74)
const UPPER_LEN := 0.55
const FORE_LEN := 0.55

var body_color: Color = Color(0.09, 0.09, 0.11):
	set(v):
		body_color = v
		_apply_colors()

var _mat_body: StandardMaterial3D
var _mat_face: StandardMaterial3D
var _torso: MeshInstance3D
var _head: MeshInstance3D
var _belly: MeshInstance3D
var _shoulder_l: Node3D
var _shoulder_r: Node3D
var _upper_l: MeshInstance3D
var _fore_l: MeshInstance3D
var _hand_l: MeshInstance3D
var _upper_r: MeshInstance3D
var _fore_r: MeshInstance3D
var _hand_r: MeshInstance3D
var _hat: Node3D

func _ready() -> void:
	_build()

func _mat(c: Color, rough: float = 0.9) -> StandardMaterial3D:
	var m := StandardMaterial3D.new()
	m.albedo_color = c
	m.roughness = rough
	return m

func _sphere(r: float, mat: Material) -> MeshInstance3D:
	var mi := MeshInstance3D.new()
	var sm := SphereMesh.new()
	sm.radius = r
	sm.height = r * 2.0
	sm.radial_segments = 24
	sm.rings = 16
	mi.mesh = sm
	mi.material_override = mat
	return mi

func _capsule(r: float, h: float, mat: Material) -> MeshInstance3D:
	var mi := MeshInstance3D.new()
	var cm := CapsuleMesh.new()
	cm.radius = r
	cm.height = h
	cm.radial_segments = 16
	mi.mesh = cm
	mi.material_override = mat
	return mi

func _build() -> void:
	_mat_body = _mat(body_color)
	_mat_face = _mat(FACE_COLOR)

	# Tronco
	_torso = _sphere(0.42, _mat_body)
	_torso.scale = Vector3(1.0, 1.15, 0.85)
	_torso.position = Vector3(0, 1.05, 0)
	add_child(_torso)

	# Barriga clara
	_belly = _sphere(0.30, _mat_face)
	_belly.scale = Vector3(0.9, 1.0, 0.55)
	_belly.position = Vector3(0, 0.98, 0.22)
	add_child(_belly)

	# Cabeça
	_head = _sphere(0.34, _mat_body)
	_head.position = Vector3(0, 1.72, 0)
	add_child(_head)

	# Máscara facial
	var face := _sphere(0.24, _mat_face)
	face.scale = Vector3(1.0, 1.15, 0.55)
	face.position = Vector3(0, 1.68, 0.20)
	add_child(face)

	# Olhos
	var mat_eye := _mat(Color.WHITE, 0.3)
	var mat_pupil := _mat(Color(0.03, 0.03, 0.04), 0.3)
	for sx in [-1.0, 1.0]:
		var eye := _sphere(0.075, mat_eye)
		eye.position = Vector3(sx * 0.11, 1.78, 0.36)
		add_child(eye)
		var pupil := _sphere(0.038, mat_pupil)
		pupil.position = Vector3(sx * 0.11, 1.78, 0.42)
		add_child(pupil)

	# Orelhas
	for sx in [-1.0, 1.0]:
		var ear := _sphere(0.10, _mat_body)
		ear.position = Vector3(sx * 0.34, 1.74, 0)
		add_child(ear)

	# Pernas curtas (gorila fica "sentado" em pé, estilo Gorilla Tag)
	for sx in [-1.0, 1.0]:
		var leg := _capsule(0.13, 0.55, _mat_body)
		leg.position = Vector3(sx * 0.20, 0.42, 0.05)
		leg.rotation_degrees = Vector3(18, 0, sx * 10)
		add_child(leg)
		var foot := _sphere(0.11, _mat_face)
		foot.scale = Vector3(1.0, 0.6, 1.4)
		foot.position = Vector3(sx * 0.22, 0.16, 0.16)
		add_child(foot)

	# Ombros (origem dos braços)
	_shoulder_l = Node3D.new()
	_shoulder_l.position = Vector3(-0.38, 1.38, 0)
	add_child(_shoulder_l)
	_shoulder_r = Node3D.new()
	_shoulder_r.position = Vector3(0.38, 1.38, 0)
	add_child(_shoulder_r)

	# Braço esquerdo: antebraço + mão (o "upper" é posicionado pelo IK)
	_upper_l = _capsule(0.11, UPPER_LEN, _mat_body)
	add_child(_upper_l)
	_fore_l = _capsule(0.09, FORE_LEN, _mat_body)
	add_child(_fore_l)
	_hand_l = _sphere(0.13, _mat_body)
	add_child(_hand_l)
	# Braço direito
	_upper_r = _capsule(0.11, UPPER_LEN, _mat_body)
	add_child(_upper_r)
	_fore_r = _capsule(0.09, FORE_LEN, _mat_body)
	add_child(_fore_r)
	_hand_r = _sphere(0.13, _mat_body)
	add_child(_hand_r)

	# Chapéu (acessório — ver accessories.gd; escondido por padrão na v1)
	_hat = Node3D.new()
	_hat.position = Vector3(0, 2.02, 0)
	_hat.visible = false
	add_child(_hat)

	_apply_colors()

func _apply_colors() -> void:
	if _mat_body:
		_mat_body.albedo_color = body_color

func set_hat(hat_node: Node3D) -> void:
	for c in _hat.get_children():
		c.queue_free()
	if hat_node:
		_hat.add_child(hat_node)
		_hat.visible = true
	else:
		_hat.visible = false

func shoulder_world_pos(side: int) -> Vector3:
	return (_shoulder_l if side == 0 else _shoulder_r).global_position

## IK analítico de 2 ossos: dado o alvo da mão (mundo), posiciona ombro->cotovelo->mão.
func solve_arm(side: int, hand_target: Vector3) -> void:
	var shoulder := shoulder_world_pos(side)
	var upper := _upper_l if side == 0 else _upper_r
	var fore := _fore_l if side == 0 else _fore_r
	var hand := _hand_l if side == 0 else _hand_r

	var to_target: Vector3 = hand_target - shoulder
	var dist: float = clampf(to_target.length(), 0.2, UPPER_LEN + FORE_LEN - 0.02)
	var dir: Vector3 = to_target.normalized() if to_target.length() > 0.001 else Vector3.DOWN

	# Lei dos cossenos: ângulo no ombro entre o osso superior e a direção do alvo
	var cos_a: float = clampf((UPPER_LEN * UPPER_LEN + dist * dist - FORE_LEN * FORE_LEN) / (2.0 * UPPER_LEN * dist), -1.0, 1.0)
	var ang := acos(cos_a)
	# "Polo" do cotovelo: para baixo e para trás (postura de gorila)
	var pole := Vector3(0, -1, -0.35).normalized()
	var axis := dir.cross(pole)
	if axis.length() < 0.01:
		axis = Vector3.RIGHT
	axis = axis.normalized()
	var upper_dir := dir.rotated(axis, ang)
	var elbow := shoulder + upper_dir * UPPER_LEN

	_place_segment(upper, shoulder, elbow, UPPER_LEN)
	_place_segment(fore, elbow, hand_target, FORE_LEN)
	hand.global_position = hand_target

func _place_segment(mi: MeshInstance3D, from: Vector3, to: Vector3, length: float) -> void:
	var mid := (from + to) * 0.5
	var dir := (to - from).normalized()
	# CapsuleMesh alinha no eixo Y: usa o arco de quatérnio Y -> direção
	var q := Quaternion(Vector3.UP, dir)
	mi.global_transform = Transform3D(Basis(q), mid)
