"""LIFE STAGE ログイン演出 PoC（約2秒：Login押下→本が開く→光が広がる→本の中の世界へ）
blender -b -P book_poc.py -- <mode> <w> <h> <samples> <out_prefix> [frame_start frame_end]
mode: anim   = 3D完全レンダリング（背景込み）
      book   = 本だけを透明背景で（ハイブリッド用）
      plate  = 背景（空・床・遠景）だけの静止画（2.5D/ハイブリッド用）
      still  = 指定フレームの静止画（2.5D用）
外部素材は使わず、すべてプロシージャル（追加費用0円）。
"""
import bpy, sys, math, time
from mathutils import Vector

argv = sys.argv[sys.argv.index("--") + 1:]
MODE, W, H, SPP, OUT = argv[0], int(argv[1]), int(argv[2]), int(argv[3]), argv[4]
FS = int(argv[5]) if len(argv) > 5 else 1
FE = int(argv[6]) if len(argv) > 6 else 60
CAMF = int(argv[7]) if len(argv) > 7 else 0   # >0：カメラをこのフレームの位置で固定（2.5D素材用）

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.engine = "BLENDER_EEVEE"
sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = W, H, 100
sc.render.fps = 30
sc.frame_start, sc.frame_end = FS, FE
ee = sc.eevee
ee.taa_render_samples = SPP
ee.use_bloom = True; ee.bloom_threshold = 0.9; ee.bloom_intensity = 0.12; ee.bloom_radius = 6.5
ee.bloom_color = (1.0, 0.86, 0.6)
ee.use_gtao = True; ee.gtao_distance = 0.6
ee.use_ssr = True; ee.use_soft_shadows = True
ee.shadow_cube_size = "1024"; ee.shadow_cascade_size = "2048"
sc.view_settings.view_transform = "Filmic"; sc.view_settings.look = "Medium High Contrast"
sc.render.film_transparent = MODE == "book"


def ease(t):
    t = max(0.0, min(1.0, t)); return t * t * (3 - 2 * t)


def mat(name, color, rough=0.5, metal=0.0, emit=None, es=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Roughness"].default_value = rough; b.inputs["Metallic"].default_value = metal
    if emit:
        b.inputs["Emission Color"].default_value = (*emit, 1); b.inputs["Emission Strength"].default_value = es
    return m


def box(name, size, loc, m, parent=None, bevel=0.0):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
    o = bpy.context.object; o.name = name; o.scale = size
    bpy.ops.object.transform_apply(scale=True)
    if bevel:
        bv = o.modifiers.new("bv", "BEVEL"); bv.width = bevel; bv.segments = 3
    o.data.materials.append(m)
    if parent: o.parent = parent
    return o

# ---------- 素材（色はブランド：ネイビー #13294b、ゴールド #b8975a） ----------
navy = mat("cover", (0.018, 0.04, 0.10), rough=0.42)
# 革シボ：ノイズでラフネスとバンプ
nt = navy.node_tree; nz = nt.nodes.new("ShaderNodeTexNoise"); nz.inputs["Scale"].default_value = 420
bump = nt.nodes.new("ShaderNodeBump"); bump.inputs["Strength"].default_value = 0.08
nt.links.new(nz.outputs["Fac"], bump.inputs["Height"]); nt.links.new(bump.outputs["Normal"], nt.nodes["Principled BSDF"].inputs["Normal"])
gold = mat("gold", (0.83, 0.62, 0.30), rough=0.22, metal=1.0)
paper = mat("paper", (0.93, 0.88, 0.76), rough=0.75)
page_glow = mat("pageglow", (0.98, 0.93, 0.80), rough=0.7, emit=(1.0, 0.86, 0.55), es=0.0)

# ---------- 本 ----------
BW, BD, T = 1.5, 2.1, 0.06   # 片側の幅・奥行・表紙厚
PT = 0.16                      # 片側のページ束の厚み
Z0 = 0.75                      # 台座の上面
book_objs = []
back = box("back", (BW + 0.06, BD + 0.06, T), (BW / 2, 0, Z0 + T / 2), navy, bevel=0.012)
right_pages = box("pagesR", (BW - 0.04, BD - 0.06, PT), (BW / 2, 0, Z0 + T + PT / 2), page_glow, bevel=0.01)
spine = box("spine", (0.08, BD + 0.06, 2 * PT + 2 * T), (-0.02, 0, Z0 + PT + T), navy, bevel=0.03)
book_objs += [back, right_pages, spine]
# 表紙と左ページ束は綴じ目のピボットで回転
bpy.ops.object.empty_add(location=(0, 0, Z0 + T + PT)); piv = bpy.context.object; piv.name = "hinge"
left_pages = box("pagesL", (BW - 0.04, BD - 0.06, PT), (BW / 2, 0, PT / 2), page_glow, parent=piv, bevel=0.01)
front = box("front", (BW + 0.06, BD + 0.06, T), (BW / 2, 0, PT + T / 2), navy, parent=piv, bevel=0.012)
# 表紙の金縁（四辺）とメダリオン（方位磁針ではない輪＋光の線）
for i, (sx, sy, x, y) in enumerate([(BW - 0.1, 0.03, BW / 2, BD / 2 - 0.09), (BW - 0.1, 0.03, BW / 2, -BD / 2 + 0.09),
                                    (0.03, BD - 0.15, 0.1, 0), (0.03, BD - 0.15, BW - 0.04, 0)]):
    box(f"trim{i}", (sx, sy, 0.012), (x, y, PT + T + 0.006), gold, parent=piv)
bpy.ops.mesh.primitive_torus_add(major_radius=0.32, minor_radius=0.018, location=(BW / 2, 0, PT + T + 0.01))
ring = bpy.context.object; ring.scale.z = 0.4; ring.data.materials.append(gold); ring.parent = piv
bpy.ops.mesh.primitive_cylinder_add(radius=0.07, depth=0.02, location=(BW / 2, 0, PT + T + 0.01))
gem = bpy.context.object; gem.data.materials.append(gold); gem.parent = piv
# 角金具
for sx in (1,):
    for sy in (-1, 1):
        box("corner", (0.16, 0.16, 0.014), (BW - 0.05, sy * (BD / 2 - 0.05), PT + T + 0.004), gold, parent=piv)
        box("cornerB", (0.16, 0.16, 0.014), (BW - 0.05, sy * (BD / 2 - 0.05), Z0 - 0.004), gold)

# めくれるページ（薄い板＋曲げ）
flips = []
for i in range(5):
    bpy.ops.object.empty_add(location=(0, 0, Z0 + T + PT + 0.004 + i * 0.002)); fp = bpy.context.object
    bpy.ops.mesh.primitive_plane_add(size=1, location=(BW / 2 - 0.02, 0, 0))
    pg = bpy.context.object; pg.scale = (BW - 0.06, BD - 0.1, 1); bpy.ops.object.transform_apply(scale=True)
    bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.subdivide(number_cuts=16); bpy.ops.object.mode_set(mode="OBJECT")
    bd = pg.modifiers.new("bend", "SIMPLE_DEFORM"); bd.deform_method = "BEND"; bd.deform_axis = "Y"; bd.angle = 0
    pg.data.materials.append(page_glow); pg.parent = fp
    sol = pg.modifiers.new("sol", "SOLIDIFY"); sol.thickness = 0.003
    flips.append((fp, bd))
all_book = [o for o in bpy.data.objects if o.type in {"MESH", "EMPTY"}]

# 綴じ目の光（ページの間から立ち上がる）
bpy.ops.mesh.primitive_plane_add(size=1, location=(0, 0, Z0 + T + PT + 0.02))
gl = bpy.context.object; gl.scale = (0.10, BD - 0.2, 1)
glm = bpy.data.materials.new("gutterlight"); glm.use_nodes = True; glm.blend_method = "BLEND"
n = glm.node_tree.nodes; l = glm.node_tree.links; n.clear()
em = n.new("ShaderNodeEmission"); em.inputs["Color"].default_value = (1.0, 0.85, 0.55, 1)
out = n.new("ShaderNodeOutputMaterial"); l.new(em.outputs[0], out.inputs[0])
gl.data.materials.append(glm)
bpy.ops.object.light_add(type="POINT", location=(0, 0, Z0 + 0.9)); gpl = bpy.context.object
gpl.data.color = (1.0, 0.82, 0.55); gpl.data.shadow_soft_size = 0.4

# ---------- 舞台：台座・床・空 ----------
stage_objs = []
marble = mat("marble", (0.80, 0.80, 0.80), rough=0.12)
mn = marble.node_tree; w = mn.nodes.new("ShaderNodeTexWave"); w.inputs["Scale"].default_value = 1.2
w.inputs["Distortion"].default_value = 14; w.inputs["Detail"].default_value = 6
cr = mn.nodes.new("ShaderNodeValToRGB"); cr.color_ramp.elements[0].position = 0.75
cr.color_ramp.elements[0].color = (0.94, 0.93, 0.90, 1); cr.color_ramp.elements[1].color = (0.55, 0.56, 0.60, 1)
mn.links.new(w.outputs["Fac"], cr.inputs[0]); mn.links.new(cr.outputs[0], mn.nodes["Principled BSDF"].inputs["Base Color"])
bpy.ops.mesh.primitive_plane_add(size=400, location=(0, 0, 0)); fl = bpy.context.object; fl.data.materials.append(marble)
bpy.ops.mesh.primitive_cylinder_add(radius=1.9, depth=0.75, location=(0.0, 0, 0.375), vertices=96)
ped = bpy.context.object; ped.data.materials.append(marble)
bv = ped.modifiers.new("bv", "BEVEL"); bv.width = 0.03; bv.segments = 4
bpy.ops.mesh.primitive_torus_add(major_radius=1.9, minor_radius=0.025, location=(0, 0, 0.74), major_segments=128)
ped_trim = bpy.context.object; ped_trim.data.materials.append(gold)
# 遠景の塔（未来の街のシルエット。後で高精細画像に置き換える前提の仮置き）
import random
random.seed(7)
towermat = mat("tower", (0.55, 0.62, 0.78), rough=0.25, metal=0.4)
for i in range(26):
    a = random.uniform(-0.9, 0.9); r = random.uniform(380, 650)
    h = random.uniform(25, 90)
    box(f"tower{i}", (random.uniform(3, 6), random.uniform(3, 6), h), (math.sin(a) * r, math.cos(a) * r + 20, h / 2), towermat)
stage_objs = [o for o in bpy.data.objects if o not in all_book and o != gl and o != gpl]

world = bpy.data.worlds.new("w"); sc.world = world; world.use_nodes = True
wn = world.node_tree.nodes; sky = wn.new("ShaderNodeTexSky"); sky.sky_type = "NISHITA"
sky.sun_elevation = math.radians(3); sky.sun_rotation = math.radians(180); sky.altitude = 200; sky.air_density = 1.2; sky.dust_density = 2.5
sky.sun_intensity = 0.25
wn["Background"].inputs["Strength"].default_value = 0.16
world.node_tree.links.new(sky.outputs[0], wn["Background"].inputs[0])
bpy.ops.object.light_add(type="SUN", location=(0, 0, 10)); sun = bpy.context.object
sun.data.energy = 1.6; sun.data.color = (1.0, 0.85, 0.7); sun.rotation_euler = (math.radians(60), 0, math.radians(200))
sun.data.angle = math.radians(3)
bpy.ops.object.light_add(type="AREA", location=(-3, -4, 4)); fill = bpy.context.object
fill.data.energy = 120; fill.data.size = 5; fill.data.color = (0.75, 0.85, 1.0)
fill.rotation_euler = (math.radians(55), 0, math.radians(-35))

# ---------- カメラ（一人称で前へ進む） ----------
cam_d = bpy.data.cameras.new("cam"); cam_d.lens = 32; cam_d.dof.use_dof = True; cam_d.dof.aperture_fstop = 2.8
cam = bpy.data.objects.new("cam", cam_d); sc.collection.objects.link(cam); sc.camera = cam
bpy.ops.object.empty_add(location=(0.4, 0, Z0 + 0.2)); tgt = bpy.context.object
tc = cam.constraints.new("TRACK_TO"); tc.target = tgt; tc.track_axis = "TRACK_NEGATIVE_Z"; tc.up_axis = "UP_Y"
cam_d.dof.focus_object = tgt

# ---------- アニメーション（30fps、60フレーム＝2.0秒） ----------
def k(obj, path, f, v, idx=-1):
    if idx >= 0:
        getattr(obj, path)[idx] = v; obj.keyframe_insert(path, index=idx, frame=f)
    else:
        setattr(obj, path, v); obj.keyframe_insert(path, frame=f)

for f in range(1, 61):
    t = f / 30.0
    o = ease((t - 0.5) / 1.0)                      # 0.5〜1.5秒で開く
    k(piv, "rotation_euler", f, -math.pi * o * 0.985, 1)
    for i, (fp, bd) in enumerate(flips):          # ページが遅れて舞う
        u = ease((t - 0.85 - i * 0.12) / 0.55)
        fp.rotation_euler[1] = -math.pi * u * (0.92 - i * 0.07); fp.keyframe_insert("rotation_euler", index=1, frame=f)
        bd.angle = math.radians(38) * math.sin(math.pi * u); pg = fp.children[0]
        pg.modifiers["bend"].keyframe_insert("angle", frame=f)
    lit = ease((t - 0.9) / 0.8)                    # 光が広がる
    pulse = 0.6 + 0.4 * math.sin(t * 18) if t < 0.5 else 1.0   # Login押下の脈動
    em.inputs["Strength"].default_value = (3 * pulse if t < 0.5 else 0) + 40 * lit
    em.inputs["Strength"].keyframe_insert("default_value", frame=f)
    page_glow.node_tree.nodes["Principled BSDF"].inputs["Emission Strength"].default_value = 0.02 + 0.9 * lit
    page_glow.node_tree.nodes["Principled BSDF"].inputs["Emission Strength"].keyframe_insert("default_value", frame=f)
    gpl.data.energy = 10 + 600 * lit; gpl.data.keyframe_insert("energy", frame=f)
    gl.scale.x = 0.10 + 1.6 * lit; gl.keyframe_insert("scale", index=0, frame=f)
    # カメラ：正面やや上 → 綴じ目へ前進 → 光の中へ
    p = ease((t - 1.35) / 0.65)
    d = ease(t / 2.0) * 0.6
    cam.location = Vector((0.5, -4.4 + d * 1.2, 1.55 - d * 0.1)).lerp(Vector((0.0, -0.25, Z0 + 1.05)), p * 0.94)
    cam.keyframe_insert("location", frame=f)
    tgt.location = Vector((0.45, 0, Z0 + 0.25)).lerp(Vector((0.0, 0.5, Z0 + 0.2)), p); tgt.keyframe_insert("location", frame=f)
    # 最後の0.25秒：光で白く満ちる（本の中の世界への入口）
    wv = ease((t - 1.78) / 0.22)
    sc.view_settings.exposure = -0.7 + 3.0 * wv; sc.view_settings.keyframe_insert("exposure", frame=f)

if CAMF:
    sc.frame_set(CAMF); loc, tl = cam.location.copy(), tgt.location.copy()
    cam.animation_data_clear(); tgt.animation_data_clear(); cam.location, tgt.location = loc, tl
if MODE == "book":
    for o in stage_objs: o.hide_render = True
    world.node_tree.nodes["Background"].inputs["Strength"].default_value = 0.35
if MODE == "plate":
    for o in all_book + [gl]: o.hide_render = True
    gpl.hide_render = True

sc.render.image_settings.file_format = "PNG"
sc.render.image_settings.color_mode = "RGBA" if MODE == "book" else "RGB"
sc.render.filepath = OUT
t0 = time.time()
if MODE in ("anim", "book"):
    bpy.ops.render.render(animation=True)
else:
    sc.frame_set(FS); bpy.ops.render.render(write_still=True)
dt = time.time() - t0
n_frames = (FE - FS + 1) if MODE in ("anim", "book") else 1
print(f"RENDER_SECONDS {dt:.1f} frames={n_frames} per_frame={dt / n_frames:.2f} {W}x{H} spp={SPP} mode={MODE}")
