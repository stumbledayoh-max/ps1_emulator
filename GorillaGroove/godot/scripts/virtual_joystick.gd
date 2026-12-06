class_name VirtualJoystick
extends Control
## VirtualJoystick — analógico virtual (toque/mouse) para controlar um braço do gorila.
## Uso: coloque dois na tela (esquerda = braço esquerdo, direita = braço direito).
## Propriedade `value`: Vector2 de -1..1 (x = lado, y = cima/baixo).

signal changed(value: Vector2)

var value: Vector2 = Vector2.ZERO
var radius: float = 90.0:
	set(v):
		radius = v
		queue_redraw()

var _touch_index: int = -1
var _knob_offset: Vector2 = Vector2.ZERO

func _ready() -> void:
	custom_minimum_size = Vector2(radius * 2.0, radius * 2.0)
	mouse_filter = MOUSE_FILTER_STOP

func _gui_input(event: InputEvent) -> void:
	if event is InputEventScreenTouch:
		if event.pressed:
			_touch_index = event.index
			_update_knob(event.position)
		elif event.index == _touch_index:
			_touch_index = -1
			_knob_offset = Vector2.ZERO
			value = Vector2.ZERO
			changed.emit(value)
			queue_redraw()
		accept_event()
	elif event is InputEventScreenDrag:
		if event.index == _touch_index:
			_update_knob(event.position)
			accept_event()
	elif event is InputEventMouseButton:
		if event.button_index == MOUSE_BUTTON_LEFT:
			if event.pressed:
				_touch_index = -2  # mouse
				_update_knob(event.position)
			elif _touch_index == -2:
				_touch_index = -1
				_knob_offset = Vector2.ZERO
				value = Vector2.ZERO
				changed.emit(value)
				queue_redraw()
			accept_event()
	elif event is InputEventMouseMotion:
		if _touch_index == -2:
			_update_knob(event.position)
			accept_event()

func _update_knob(local_pos: Vector2) -> void:
	var center := size * 0.5
	var offset := local_pos - center
	if offset.length() > radius:
		offset = offset.normalized() * radius
	_knob_offset = offset
	value = offset / radius
	changed.emit(value)
	queue_redraw()

func _draw() -> void:
	var center := size * 0.5
	draw_circle(center, radius, Color(1, 1, 1, 0.10))
	draw_arc(center, radius, 0, TAU, 48, Color(1, 1, 1, 0.35), 3.0)
	draw_circle(center + _knob_offset, radius * 0.42, Color(1, 1, 1, 0.55))
	draw_arc(center + _knob_offset, radius * 0.42, 0, TAU, 32, Color(1, 1, 1, 0.8), 2.0)
