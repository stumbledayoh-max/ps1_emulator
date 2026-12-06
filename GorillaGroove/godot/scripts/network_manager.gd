class_name NetworkManager
extends Node
## NetworkManager — partidas ONLINE com até 10 jogadores por sala (ENet).
##
## Como funciona:
##  - "Criar sala": este aparelho vira o SERVIDOR (host) na porta 7777.
##  - "Entrar": conecta no IP:porta do host.
##  - Cada jogador é um GorillaPlayer replicado via MultiplayerSynchronizer
##    (posição + mãos + nome + cor). O host aceita no máximo 10 peers.
##
## Para jogar com amigos na internet: use uma VPN (ex.: Radmin VPN / ZeroTier)
## ou publique um servidor dedicado. Sem servidor público, o modo offline
## (treino com bots) funciona sempre.
## Desenvolvedor: FillDrez

signal peer_joined(peer_id: int, player_name: String, color: Color)
signal peer_left(peer_id: int)
signal connected_to_host
signal connection_failed
signal server_started

const PORT := 7777
const MAX_PLAYERS := 10

var is_host: bool = false
var room_name: String = "Sala do Gorila"

func create_room(p_room_name: String) -> void:
	room_name = p_room_name
	var peer := ENetMultiplayerPeer.new()
	var err := peer.create_server(PORT, MAX_PLAYERS)
	if err != OK:
		connection_failed.emit()
		return
	multiplayer.multiplayer_peer = peer
	is_host = true
	server_started.emit()

func join_room(ip: String, p_room_name: String = "") -> void:
	room_name = p_room_name
	var peer := ENetMultiplayerPeer.new()
	var err := peer.create_client(ip, PORT)
	if err != OK:
		connection_failed.emit()
		return
	multiplayer.multiplayer_peer = peer
	is_host = false
	connected_to_host.emit()

func disconnect_room() -> void:
	if multiplayer.multiplayer_peer:
		multiplayer.multiplayer_peer.close()
		multiplayer.multiplayer_peer = null
	is_host = false

func player_count() -> int:
	if multiplayer.multiplayer_peer == null:
		return 1
	return multiplayer.get_peers().size() + 1

func _ready() -> void:
	multiplayer.peer_connected.connect(_on_peer_connected)
	multiplayer.peer_disconnected.connect(_on_peer_disconnected)
	multiplayer.connected_to_server.connect(_on_connected_to_server)
	multiplayer.connection_failed.connect(_on_connection_failed)

func _on_connected_to_server() -> void:
	connected_to_host.emit()

func _on_connection_failed() -> void:
	connection_failed.emit()

func _on_peer_connected(peer_id: int) -> void:
	peer_joined.emit(peer_id, "Gorila" + str(peer_id), Color(0.5, 0.5, 0.5))

func _on_peer_disconnected(peer_id: int) -> void:
	peer_left.emit(peer_id)
