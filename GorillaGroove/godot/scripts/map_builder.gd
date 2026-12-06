class_name MapBuilder
extends Node3D
## MapBuilder — constrói os mapas do jogo 100% em código.
## Recria os mapas dos zips (cidade / cânion / praia) sem arquivos externos.
## Cada mapa: chão com colisão, cenário decorativo e pontos de banana.
## Desenvolvedor: FillDrez

signal banana_collected

var bananas: Array[Node3D] = []
var _rng := RandomNumberGenerator.new()

func _ready() -> void:
	_rng.seed = 12345

func _mat(c: Color, rough: float = 0.95) -> StandardMaterial3D:
	var m := StandardMaterial3D.new()
	m.albedo_color = c
	m.roughness = rough
	return m

func _box(size: Vector3, pos: Vector3, mat: Material, parent: Node3D, collide: bool = true) -> MeshInstance3D:
	var mi := MeshInstance3D.new()
	var bm := BoxMesh.new()
	bm.size = size
	mi.mesh = bm
	mi.material_override = mat
	mi.position = pos
	parent.add_child(mi)
	if collide:
		var body := StaticBody3D.new()
		body.position = pos
		var shape := CollisionShape3D.new()
		var bs := BoxShape3D.new()
		bs.size = size
		shape.shape = bs
		body.add_child(shape)
		parent.add_child(body)
	return mi

func _tree(pos: Vector3, parent: Node3D) -> void:
	var trunk := MeshInstance3D.new()
	var tm := CylinderMesh.new()
	tm.top_radius = 0.12
	tm.bottom_radius = 0.18
	tm.height = 1.6
	trunk.mesh = tm
	trunk.material_override = _mat(Color(0.35, 0.22, 0.12))
	trunk.position = pos + Vector3(0, 0.8, 0)
	parent.add_child(trunk)
	var leaves := MeshInstance3D.new()
	var sm := SphereMesh.new()
	sm.radius = 0.9
	sm.height = 1.8
	leaves.mesh = sm
	leaves.material_override = _mat(Color(0.13, 0.45, 0.20))
	leaves.position = pos + Vector3(0, 2.1, 0)
	parent.add_child(leaves)

func _ground(size: float, color: Color) -> void:
	var mi := MeshInstance3D.new()
	var pm := PlaneMesh.new()
	pm.size = Vector2(size, size)
	mi.mesh = pm
	mi.material_override = _mat(color)
	add_child(mi)
	var body := StaticBody3D.new()
	var shape := CollisionShape3D.new()
	var ws := WorldBoundaryShape3D.new()
	shape.shape = ws
	body.add_child(shape)
	add_child(body)

func _spawn_bananas(count: int, area: float) -> void:
	for i in count:
		var b := Accessories.make_banana()
		b.position = Vector3(_rng.randf_range(-area, area), 0.5, _rng.randf_range(-area, area))
		b.set_meta("spin", true)
		add_child(b)
		bananas.append(b)

## Nomes das cenas originais (dos zips) que, se existirem em
## res://assets/maps/, substituem o mapa procedural.
const IMPORTED_MAPS := {
	"cidade": "res://assets/maps/mapa_cidade.tscn",
	"canion": "res://assets/maps/mapa_canion.tscn",
	"praia": "res://assets/maps/mapa_praia.tscn",
}

func build(map_name: String) -> void:
	for c in get_children():
		c.queue_free()
	bananas.clear()
	# 1) Tenta o mapa ORIGINAL importado dos zips (assets/maps/)
	if IMPORTED_MAPS.has(map_name):
		var path: String = IMPORTED_MAPS[map_name]
		if ResourceLoader.exists(path):
			var packed := load(path) as PackedScene
			if packed:
				var instance := packed.instantiate()
				add_child(instance)
				_spawn_bananas(8, 30.0)
				return
	# 2) Fallback: mapa procedural (sempre funciona, sem arquivos externos)
	match map_name:
		"cidade":
			_build_city()
		"canion":
			_build_canyon()
		"praia":
			_build_beach()
		_:
			_build_city()

func _build_city() -> void:
	_ground(80.0, Color(0.32, 0.33, 0.36))
	var palette := [Color(0.55, 0.55, 0.60), Color(0.60, 0.50, 0.42), Color(0.45, 0.52, 0.62), Color(0.58, 0.44, 0.40)]
	for i in 14:
		var x := _rng.randf_range(-34, 34)
		var z := _rng.randf_range(-34, 34)
		if Vector2(x, z).length() < 10.0:
			continue
		var h := _rng.randf_range(4.0, 12.0)
		_box(Vector3(5, h, 5), Vector3(x, h * 0.5, z), _mat(palette[i % palette.size()]), self)
	for i in 10:
		_tree(Vector3(_rng.randf_range(-36, 36), 0, _rng.randf_range(-36, 36)), self)
	_spawn_bananas(8, 30.0)

func _build_canyon() -> void:
	_ground(80.0, Color(0.72, 0.52, 0.32))
	# Paredes do cânion nas bordas
	for i in 16:
		var a := TAU * float(i) / 16.0
		var pos := Vector3(cos(a) * 38.0, 4.0, sin(a) * 38.0)
		_box(Vector3(10, 9, 6), pos, _mat(Color(0.65, 0.42, 0.26)), self)
	for i in 8:
		var rock := MeshInstance3D.new()
		var sm := SphereMesh.new()
		sm.radius = _rng.randf_range(0.8, 1.8)
		sm.height = sm.radius * 1.4
		rock.mesh = sm
		rock.material_override = _mat(Color(0.58, 0.38, 0.24))
		rock.position = Vector3(_rng.randf_range(-30, 30), 0.4, _rng.randf_range(-30, 30))
		add_child(rock)
	_spawn_bananas(8, 28.0)

func _build_beach() -> void:
	_ground(80.0, Color(0.90, 0.82, 0.58))
	# Mar (plano azul sem colisão, decorativo)
	var sea := MeshInstance3D.new()
	var pm := PlaneMesh.new()
	pm.size = Vector2(80, 26)
	sea.mesh = pm
	sea.material_override = _mat(Color(0.15, 0.45, 0.75), 0.3)
	sea.position = Vector3(0, 0.05, -52)
	add_child(sea)
	for i in 8:
		_tree(Vector3(_rng.randf_range(-34, 34), 0, _rng.randf_range(8, 34)), self)
	# Guarda-sol
	var pole := MeshInstance3D.new()
	var tm := CylinderMesh.new()
	tm.top_radius = 0.05
	tm.bottom_radius = 0.05
	tm.height = 2.4
	pole.mesh = tm
	pole.material_override = _mat(Color(0.85, 0.85, 0.85))
	pole.position = Vector3(6, 1.2, 14)
	add_child(pole)
	var top := MeshInstance3D.new()
	var cm := CylinderMesh.new()
	cm.top_radius = 0.05
	cm.bottom_radius = 1.6
	cm.height = 0.5
	top.mesh = cm
	top.material_override = _mat(Color(0.90, 0.30, 0.30))
	top.position = Vector3(6, 2.5, 14)
	add_child(top)
	_spawn_bananas(8, 30.0)

func _process(delta: float) -> void:
	for b in bananas:
		if is_instance_valid(b):
			b.rotate_y(delta * 2.0)

## Chamado pelo Player quando encosta numa banana.
func try_collect(pos: Vector3) -> bool:
	for b in bananas:
		if is_instance_valid(b) and b.global_position.distance_to(pos) < 1.2:
			b.queue_free()
			bananas.erase(b)
			banana_collected.emit()
			return true
	return false
