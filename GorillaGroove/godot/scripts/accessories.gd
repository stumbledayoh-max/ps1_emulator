class_name Accessories
extends RefCounted
## Accessories — catálogo de acessórios (chapéus).
## Inclui os CHAPÉUS ORIGINAIS do Gorilla Tag, extraídos dos .hat
## (TechnicalDude/Modded-Gorilla-Tag-Files via GitHub) para
## assets/accessories/original/<nome>/ (malhas .obj + manifest.json),
## além dos chapéus procedurais de fallback (festa, boné, coroa).
## Desenvolvedor: FillDrez

## Chapéus originais disponíveis (pasta em assets/accessories/original/)
const ORIGINAL_HATS: Array = [
	"BB8", "Hard_Hat", "Crown", "Party_Hat", "Halo", "Leaf",
	"Devil_Horns", "Demon_Horns", "Toilet_Paper", "Boba_Fett_Helmet",
	"Crusader", "Master_Chief_Helmet", "Old_Diver", "Oni_Mask",
	"Plague_Doctor_Mask", "Thor_Helmet", "WW2_Helmet",
	"Alex", "Steve", "Herobrine", "AfterDark", "FilzSkin", "SquidosSkin",
]

## Carrega um chapéu ORIGINAL extraído (.obj + manifest.json).
## Retorna null se o chapéu não existir (use make_hat como fallback).
static func make_hat_original(hat_name: String) -> Node3D:
	var dir := "res://assets/accessories/original/" + hat_name
	var manifest_path := dir + "/manifest.json"
	if not FileAccess.file_exists(manifest_path):
		return null
	var f := FileAccess.open(manifest_path, FileAccess.READ)
	if f == null:
		return null
	var parsed: Variant = JSON.parse_string(f.get_as_text())
	if parsed == null or not (parsed is Dictionary):
		return null
	var root := Node3D.new()
	var objects: Array = parsed.get("objects", [])
	if objects.is_empty():
		return null
	# Normaliza: chapéus Unity podem estar longe da origem
	var min_y := INF
	for o in objects:
		var p: Array = o.get("position", [0, 0, 0])
		min_y = minf(min_y, float(p[1]))
	var base_y := min_y if min_y != INF else 0.0
	var mat := _mat(Color(0.85, 0.82, 0.78), 0.7)
	for o in objects:
		var mesh_file: String = str(o.get("mesh_file", ""))
		if mesh_file.is_empty():
			continue
		var res: Resource = load(dir + "/" + mesh_file)
		if res == null:
			continue
		var mi := MeshInstance3D.new()
		if res is Mesh:
			mi.mesh = res as Mesh
		elif res is PackedScene:
			var inst := (res as PackedScene).instantiate()
			if inst is MeshInstance3D:
				mi.mesh = (inst as MeshInstance3D).mesh
			inst.queue_free()
		else:
			continue
		mi.material_override = mat
		var p: Array = o.get("position", [0, 0, 0])
		var r: Array = o.get("rotation_deg", [0, 0, 0])
		var s: Array = o.get("scale", [1, 1, 1])
		mi.position = Vector3(float(p[0]), float(p[1]) - base_y, -float(p[2]))
		mi.rotation_degrees = Vector3(float(r[0]), -float(r[1]), float(r[2]))
		mi.scale = Vector3(float(s[0]), float(s[1]), float(s[2]))
		root.add_child(mi)
	# Chapéus originais costumam ser grandes: encolhe para caber na cabeça
	root.scale = Vector3.ONE * 0.35
	return root

static func make_hat(kind: String) -> Node3D:
	var root := Node3D.new()
	match kind:
		"party":
			# Chapéu de festa (cone colorido + pompom)
			var cone := MeshInstance3D.new()
			var cm := CylinderMesh.new()
			cm.top_radius = 0.02
			cm.bottom_radius = 0.16
			cm.height = 0.34
			cone.mesh = cm
			cone.material_override = _mat(Color(0.95, 0.30, 0.55))
			cone.position = Vector3(0, 0.17, 0)
			root.add_child(cone)
			var pom := MeshInstance3D.new()
			var sm := SphereMesh.new()
			sm.radius = 0.07
			sm.height = 0.14
			pom.mesh = sm
			pom.material_override = _mat(Color(1.0, 0.85, 0.20))
			pom.position = Vector3(0, 0.37, 0)
			root.add_child(pom)
		"cap":
			# Boné
			var dome := MeshInstance3D.new()
			var sm := SphereMesh.new()
			sm.radius = 0.20
			sm.height = 0.20
			dome.mesh = sm
			dome.material_override = _mat(Color(0.15, 0.35, 0.85))
			dome.position = Vector3(0, 0.02, 0)
			root.add_child(dome)
			var brim := MeshInstance3D.new()
			var bm := BoxMesh.new()
			bm.size = Vector3(0.26, 0.03, 0.20)
			brim.mesh = bm
			brim.material_override = _mat(Color(0.10, 0.25, 0.65))
			brim.position = Vector3(0, 0.0, 0.24)
			root.add_child(brim)
		"crown":
			# Coroa do Rei Gorila
			var band := MeshInstance3D.new()
			var bm := CylinderMesh.new()
			bm.top_radius = 0.20
			bm.bottom_radius = 0.22
			bm.height = 0.16
			band.mesh = bm
			band.material_override = _mat(Color(0.95, 0.75, 0.15), 0.35)
			band.position = Vector3(0, 0.08, 0)
			root.add_child(band)
			for i in 5:
				var spike := MeshInstance3D.new()
				var sm := CylinderMesh.new()
				sm.top_radius = 0.0
				sm.bottom_radius = 0.045
				sm.height = 0.14
				spike.mesh = sm
				spike.material_override = _mat(Color(0.95, 0.75, 0.15), 0.35)
				var a := TAU * float(i) / 5.0
				spike.position = Vector3(cos(a) * 0.19, 0.22, sin(a) * 0.19)
				root.add_child(spike)
	return root

static func _mat(c: Color, rough: float = 0.85) -> StandardMaterial3D:
	var m := StandardMaterial3D.new()
	m.albedo_color = c
	m.roughness = rough
	return m

## Props decorativos espalhados pelos mapas (barris, caixas, bananas).
static func make_banana() -> MeshInstance3D:
	var mi := MeshInstance3D.new()
	var tm := TorusMesh.new()
	tm.inner_radius = 0.10
	tm.outer_radius = 0.16
	mi.mesh = tm
	mi.material_override = _mat(Color(1.0, 0.85, 0.15), 0.5)
	mi.rotation_degrees = Vector3(70, 0, 20)
	return mi
