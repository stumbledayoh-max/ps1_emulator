class_name Accessories
extends RefCounted
## Accessories — catálogo de acessórios (chapéus) montados em código.
## Recria o conteúdo dos zips "Acessórios.zip" / "itens edo gorila.zip"
## sem depender de arquivos externos. Na v1 a personalização é só nome+cor
## (acessórios bloqueados no menu); os chapéus já funcionam no mundo do jogo.
## Desenvolvedor: FillDrez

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
