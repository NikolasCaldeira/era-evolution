extends Node2D
## Prova de conceito, não conversão de ERA: Evolution.
## Renderização isométrica e combate mínimos sem assets externos.
## WASD/setas mover, Espaço esquiva, F disparo especial, R reiniciar.

const COLUMNS: int = 24
const ROWS: int = 18
const TILE_WIDTH: float = 80.0
const TILE_HEIGHT: float = 40.0
const PLAYER_SPEED: float = 3.8

var player: Vector2 = Vector2(12.0, 9.0)
var creatures: Array[Vector2] = []
var shots: Array[Dictionary] = []
var obstacles: Array[Vector2i] = []
var kills: int = 0
var hit_points: int = 5
var fire_elapsed: float = 0.0
var skill_elapsed: float = 0.0
var dash_elapsed: float = 0.0
var invulnerable_time: float = 0.0
var seconds: float = 0.0
var game_over: bool = false
var camera: Camera2D

func _ready() -> void:
    camera = Camera2D.new()
    camera.zoom = Vector2(1.04, 1.04)
    add_child(camera)
    camera.make_current()
    camera.position = to_screen(player)
    for spot in [Vector2i(5, 5), Vector2i(16, 5), Vector2i(7, 12), Vector2i(19, 13), Vector2i(12, 4), Vector2i(14, 14)]:
        obstacles.append(spot)
    restart()

func restart() -> void:
    player = Vector2(12.0, 9.0)
    creatures = [Vector2(4, 4), Vector2(20, 7), Vector2(6, 14), Vector2(19, 15)]
    shots.clear()
    kills = 0
    hit_points = 5
    fire_elapsed = 0.0
    skill_elapsed = 0.0
    dash_elapsed = 0.0
    invulnerable_time = 0.0
    seconds = 0.0
    game_over = false
    queue_redraw()

func to_screen(tile: Vector2) -> Vector2:
    return Vector2((tile.x - tile.y) * TILE_WIDTH * 0.5,
        (tile.x + tile.y) * TILE_HEIGHT * 0.5)

func free_tile(tile: Vector2) -> bool:
    if tile.x < 1.4 or tile.x > float(COLUMNS) - 2.4:
        return false
    if tile.y < 1.4 or tile.y > float(ROWS) - 2.4:
        return false
    for rock in obstacles:
        if abs(tile.x - float(rock.x)) < 0.7 and abs(tile.y - float(rock.y)) < 0.7:
            return false
    return true

func _physics_process(delta: float) -> void:
    if Input.is_key_pressed(KEY_R) and game_over:
        restart()
    if game_over:
        return
    seconds += delta
    fire_elapsed += delta
    skill_elapsed += delta
    dash_elapsed += delta
    invulnerable_time = maxf(0.0, invulnerable_time - delta)
    var move_dir := Vector2(
        float(Input.is_key_pressed(KEY_D) or Input.is_key_pressed(KEY_RIGHT)) - float(Input.is_key_pressed(KEY_A) or Input.is_key_pressed(KEY_LEFT)),
        float(Input.is_key_pressed(KEY_S) or Input.is_key_pressed(KEY_DOWN)) - float(Input.is_key_pressed(KEY_W) or Input.is_key_pressed(KEY_UP))
    ).normalized()
    var steps := PLAYER_SPEED * delta
    if Input.is_key_pressed(KEY_SPACE) and dash_elapsed > 4.9:
        dash_elapsed = 0.0
        steps *= 3.8
        invulnerable_time = 0.32
    var next := player + move_dir * steps
    if free_tile(Vector2(next.x, player.y)):
        player.x = next.x
    if free_tile(Vector2(player.x, next.y)):
        player.y = next.y
    camera.position = camera.position.lerp(to_screen(player), minf(1.0, 7.0 * delta))

    for i in range(creatures.size()):
        var c := creatures[i]
        var toward := (player - c).normalized()
        var speed := 1.25 * delta
        var candidate := c + toward * speed
        if free_tile(candidate):
            c = candidate
        elif free_tile(Vector2(candidate.x, c.y)):
            c.x = candidate.x
        elif free_tile(Vector2(c.x, candidate.y)):
            c.y = candidate.y
        creatures[i] = c
        if c.distance_to(player) < 0.45 and invulnerable_time <= 0.0:
            hit_points -= 1
            invulnerable_time = 1.2
            if hit_points <= 0:
                game_over = true

    if fire_elapsed > 0.52 and creatures.size() > 0:
        fire_elapsed = 0.0
        shoot_at_closest()
    if Input.is_key_pressed(KEY_F) and skill_elapsed > 7.0:
        skill_elapsed = 0.0
        var origin := to_screen(player)
        for i in range(8):
            var direction := Vector2.RIGHT.rotated(float(i) * TAU / 8.0)
            shots.append({"position":origin, "velocity":direction * 370.0, "life":0.6})

    for index in range(shots.size() - 1, -1, -1):
        var shot := shots[index]
        var new_position: Vector2 = shot["position"] + shot["velocity"] * delta
        shot["position"] = new_position
        shot["life"] = float(shot["life"]) - delta
        var landed := false
        for i in range(creatures.size() - 1, -1, -1):
            if new_position.distance_to(to_screen(creatures[i])) < 20.0:
                creatures.remove_at(i)
                kills += 1
                landed = true
                break
        if landed or float(shot["life"]) <= 0.0:
            shots.remove_at(index)
        else:
            shots[index] = shot
    queue_redraw()

func shoot_at_closest() -> void:
    var target := creatures[0]
    var best := INF
    for c in creatures:
        var distance := to_screen(player).distance_to(to_screen(c))
        if distance < best:
            best = distance
            target = c
    var d := (to_screen(target) - to_screen(player)).normalized()
    shots.append({"position":to_screen(player), "velocity":d * 380.0, "life":0.7})

func _draw() -> void:
    # O losango é desenhado em coordenadas de mundo, com a mesma projeção do Phaser.
    for y in range(ROWS):
        for x in range(COLUMNS):
            var p := to_screen(Vector2(x,y))
            var corners := PackedVector2Array([
                p + Vector2(0,-TILE_HEIGHT*0.5),
                p + Vector2(TILE_WIDTH*0.5,0),
                p + Vector2(0,TILE_HEIGHT*0.5),
                p + Vector2(-TILE_WIDTH*0.5,0)
            ])
            draw_colored_polygon(corners,Color("426a4f") if (x+y)%2==0 else Color("55785a"))
    for rock in obstacles:
        var p := to_screen(Vector2(rock))
        draw_ellipse_shadow(p, Vector2(40,13))
        draw_colored_polygon(PackedVector2Array([
            p+Vector2(-24,0),p+Vector2(-18,-31),
            p+Vector2(8,-43),p+Vector2(24,0)
        ]),Color("a8b1a0"))
    for c in creatures:
        var p := to_screen(c)
        draw_ellipse_shadow(p+Vector2(0,8),Vector2(24,9))
        draw_circle(p-Vector2(0,13),16.0,Color("a2b46d"))
        draw_circle(p+Vector2(6,-16),2.6,Color("25362a"))
    for shot in shots:
        draw_circle(shot["position"]-Vector2(0,17),6.5,Color("f6d487"))
    var feet := to_screen(player)
    draw_ellipse_shadow(feet+Vector2(0,8),Vector2(27,10))
    draw_rect(Rect2(feet-Vector2(12,42),Vector2(24,41)),Color("317b6c"))
    draw_circle(feet-Vector2(0,51),13.0,Color("ebbf87"))
    var label := "ERA: EVOLUTION · GODOT POC | VIDA: %s | ABATES: %s | F: HAB. | ESPAÇO: ESQUIVA" % [hit_points,kills]
    draw_string(ThemeDB.fallback_font, camera.position+Vector2(-550,-310),label,HORIZONTAL_ALIGNMENT_LEFT,-1,17,Color("f5efc7"))
    if game_over:
        draw_string(ThemeDB.fallback_font,camera.position+Vector2(-130,0),"FIM DE PARTIDA · R: RECOMEÇAR",HORIZONTAL_ALIGNMENT_LEFT,-1,24,Color("ffd4a2"))

func draw_ellipse_shadow(center: Vector2, dimensions: Vector2) -> void:
    # Uma elipse aproximada com triângulos, sem shaders nem assets de terceiros.
    var outline := PackedVector2Array()
    for i in range(17):
        var angle := float(i) * TAU / 16.0
        outline.append(center + Vector2(cos(angle)*dimensions.x*0.5,sin(angle)*dimensions.y*0.5))
    draw_colored_polygon(outline,Color(0.05,0.12,0.08,0.35))
