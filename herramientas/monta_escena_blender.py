# -*- coding: utf-8 -*-
"""
Monta la máquina Samplia Navidad en Blender a partir del FBX original:
  · deja solo la carcasa visible (el interior queda oculto y pesa ~1M de polígonos)
  · aplica el vinilo navideño (textura generada sobre la plantilla de texturas.psb)
  · modela el gorro de Papá Noel encima y los dos regalos (lazo blanco / lazo dorado)
  · guarda .blend y exporta GLB para la web
Uso: Blender -b -P monta_escena_blender.py -- <raiz_proyecto> <fbx>
"""
import bpy, bmesh, math, sys, os
from mathutils import Vector, Matrix
from mathutils.noise import noise

ROOT, FBX = sys.argv[-2], sys.argv[-1]
TEX = ROOT + "/textura/textura_maquina_navidad_4k.jpg"
FACE = ROOT + "/textura/cara_regalo.jpg"

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.fbx(filepath=FBX)

KEEP = {"Shape012": "Carcasa", "Shape015": "Remate_superior", "Plane011": "Salida_tunel", "Plane040": "Salida_tapa"}
for o in list(bpy.data.objects):
    if o.type == "MESH" and o.name in KEEP:
        mw = o.matrix_world.copy(); o.parent = None; o.matrix_world = mw
for o in list(bpy.data.objects):
    if o.name not in KEEP:
        bpy.data.objects.remove(o, do_unlink=True)
for o in list(bpy.data.objects):
    o.name = KEEP[o.name]; o.data.name = o.name
    bpy.context.view_layer.objects.active = o
    o.select_set(True)
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
for o in bpy.data.objects: o.select_set(False)
for b in (bpy.data.meshes, bpy.data.materials, bpy.data.images):
    for x in list(b):
        if x.users == 0: b.remove(x)

# ---------- materiales ----------
def mat(name, color, rough=0.5, metal=0.0, emit=None, emit_s=0.0, coat=0.0, tex=None):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    if coat: b.inputs["Coat Weight"].default_value = coat; b.inputs["Coat Roughness"].default_value = 0.15
    if emit:
        b.inputs["Emission Color"].default_value = (*emit, 1); b.inputs["Emission Strength"].default_value = emit_s
    if tex:
        t = m.node_tree.nodes.new("ShaderNodeTexImage"); t.image = bpy.data.images.load(tex)
        m.node_tree.links.new(t.outputs["Color"], b.inputs["Base Color"])
    return m
def srgb(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(((x + 0.055) / 1.055) ** 2.4 if x > 0.04045 else x / 12.92 for x in c)

M_VINILO = mat("Vinilo_Navidad_Samplia", (1, 1, 1), rough=0.38, coat=0.4, tex=TEX)
M_REMATE = mat("Remate_nieve", srgb("FFFFFF"), rough=0.5, emit=srgb("FFF4F6"), emit_s=0.6)
M_OSCURO = mat("Salida_oscura", srgb("222021"), rough=0.6)
M_GORRO = mat("Gorro_terciopelo", srgb("C73346"), rough=0.75)
M_PELO = mat("Gorro_pelo", srgb("FAF7F4"), rough=1.0)
M_CAJA = mat("Regalo_caja_logo", (1, 1, 1), rough=0.42, coat=0.3, tex=FACE)
M_TAPA = mat("Regalo_tapa", srgb("EF3B50"), rough=0.42, coat=0.3)
M_SATEN = mat("Lazo_saten_blanco", srgb("F4EEE6"), rough=0.28, coat=0.6)
M_ORO = mat("Lazo_dorado", srgb("D4AF6A"), rough=0.3, metal=0.75)

def assign(o, m):
    o.data.materials.clear(); o.data.materials.append(m)
assign(bpy.data.objects["Carcasa"], M_VINILO)

# La trasera original tiene una franja de 15 cm junto a la esquina (x 0.45..0.60) mapeada aparte,
# en el hueco de la plantilla entre el lateral derecho y la trasera: salía roja y sin gráfica.
# Se re-mapea toda la cara trasera en U de forma lineal sobre su ancho completo (U 4127..6297),
# así el diseño de la trasera la cubre de esquina a esquina. La V (altura) no se toca.
def remapea_trasera(o, u0=4127, u1=6297, W=8192):
    mw = o.matrix_world
    bm = bmesh.new(); bm.from_mesh(o.data); uv = bm.loops.layers.uv.active
    xs = [(mw @ v.co).x for v in bm.verts]; xmin, xmax = min(xs), max(xs)
    n = 0
    for f in bm.faces:
        nw = (mw.to_3x3() @ f.normal).normalized()
        if nw.y > 0.9 and min((mw @ v.co).y for v in f.verts) > 0.45:
            for l in f.loops:
                x = (mw @ l.vert.co).x
                l[uv].uv.x = (u0 + (xmax - x) / (xmax - xmin) * (u1 - u0)) / W
            n += 1
    bm.to_mesh(o.data); bm.free()
    print("trasera re-mapeada:", n, "caras")
remapea_trasera(bpy.data.objects["Carcasa"])
assign(bpy.data.objects["Remate_superior"], M_REMATE)
assign(bpy.data.objects["Salida_tunel"], M_OSCURO)
assign(bpy.data.objects["Salida_tapa"], M_OSCURO)
for o in bpy.data.objects:
    for p in o.data.polygons: p.use_smooth = False

def link(o, parent=None):
    bpy.context.scene.collection.objects.link(o)
    if parent: o.parent = parent
    return o
def empty(name, loc=(0, 0, 0)):
    e = bpy.data.objects.new(name, None); e.location = loc; return link(e)

maq = empty("Maquina_Samplia")
for n in KEEP.values(): bpy.data.objects[n].parent = maq
salida = empty("Salida_regalos", (-0.075, -0.56, 0.56)); salida.parent = maq

# ---------- altura del techo ondulado (raycast) ----------
carc = bpy.data.objects["Carcasa"]
dg = bpy.context.evaluated_depsgraph_get()
def top_z(x, y):
    x = max(-0.58, min(0.58, x)); y = max(-0.48, min(0.46, y))
    hit, loc, n, i, ob, m = bpy.context.scene.ray_cast(dg, Vector((x, y, 5)), Vector((0, 0, -1)))
    return loc.z if hit else None
prof = [(x / 10, top_z(x / 10, 0.0)) for x in range(-6, 7)]
print("PERFIL TECHO", [(round(a, 2), round(b, 3)) for a, b in prof])

# ---------- gorro de Papá Noel ----------
def tube_along(name, pts, radii, seg=40, jitter=0.0):
    bm = bmesh.new(); rings = []
    for i, (p, r) in enumerate(zip(pts, radii)):
        t = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
        a = Vector((0, 1, 0)) if abs(t.y) < 0.9 else Vector((1, 0, 0))
        u = t.cross(a).normalized(); v = t.cross(u).normalized()
        ring = []
        for k in range(seg):
            ang = 2 * math.pi * k / seg
            rr = r * (1 + jitter * noise(Vector((math.cos(ang) * 3, math.sin(ang) * 3, i * 0.3))))
            ring.append(bm.verts.new(p + (u * math.cos(ang) + v * math.sin(ang)) * rr))
        rings.append(ring)
    for a, b in zip(rings, rings[1:]):
        for k in range(seg):
            bm.faces.new((a[k], a[(k + 1) % seg], b[(k + 1) % seg], b[k]))
    bm.faces.new(list(reversed(rings[0])))
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me)
    for p in me.polygons: p.use_smooth = True
    return o

HX, HY = -0.22, 0.0
zs = [top_z(HX + dx, HY + dy) for dx in (-0.4, 0, 0.4) for dy in (-0.35, 0.35)]
zl = (top_z(HX - 0.4, -0.3) + top_z(HX - 0.4, 0.3)) / 2
zr = (top_z(HX + 0.4, -0.3) + top_z(HX + 0.4, 0.3)) / 2
tilt = math.atan2(zl - zr, 0.8)          # el gorro sigue la pendiente del techo
base_z = max(z for z in zs if z) - 0.06
print("GORRO base", base_z, "inclinación", math.degrees(tilt))

gorro = empty("Gorro_PapaNoel", (HX, HY, base_z)); gorro.parent = maq
gorro.rotation_euler = (0, tilt, 0)
# cuerpo: cono blando que cae hacia la derecha y adelante
N = 34; pts = []; radii = []
for i in range(N + 1):
    t = i / N
    h = 0.95 * t
    bend = t ** 2.2
    p = Vector((0.55 * bend, -0.18 * bend, h * (1 - 0.55 * bend)))
    pts.append(p); radii.append(0.44 * (1 - t) ** 0.85 + 0.015)
cuerpo = link(tube_along("Gorro_cuerpo", pts, radii, seg=48), gorro); assign(cuerpo, M_GORRO)
sub = cuerpo.modifiers.new("Subdiv", "SUBSURF"); sub.levels = 1
# ribete de pelo
bpy.ops.mesh.primitive_torus_add(major_radius=0.46, minor_radius=0.11, major_segments=72, minor_segments=20, location=(0, 0, 0.02))
ribete = bpy.context.object; ribete.name = "Gorro_ribete"; ribete.parent = gorro
ribete.location = (0, 0, 0.02); ribete.scale = (1.0, 0.98, 0.8)
for v in ribete.data.vertices:
    v.co += v.normal * 0.018 * noise(v.co * 14)
assign(ribete, M_PELO); bpy.ops.object.shade_smooth()
# pompón
end = pts[-1]
bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=4, radius=0.11, location=end)
pom = bpy.context.object; pom.name = "Gorro_pompon"; pom.parent = gorro; pom.location = end + Vector((0.04, 0, -0.03))
for v in pom.data.vertices: v.co += v.normal * 0.02 * noise(v.co * 25)
assign(pom, M_PELO); bpy.ops.object.shade_smooth()

# ---------- regalos ----------
S = 0.13  # lado de la caja (cabe por la boca de salida)
def box(name, sx, sy, sz, loc, m, uv_full=False):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=(sx, sy, sz), verts=bm.verts)
    bmesh.ops.translate(bm, vec=Vector(loc), verts=bm.verts)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    if uv_full:  # cada cara lateral recibe la textura completa y derecha
        uvl = me.uv_layers.new(name="UVMap")
        for p in me.polygons:
            n = p.normal; vs = [me.vertices[me.loops[li].vertex_index].co for li in p.loop_indices]
            for li, co in zip(p.loop_indices, vs):
                if abs(n.z) > 0.5: u, v = (co.x / sx + 0.5), (co.y / sy + 0.5)
                elif abs(n.y) > 0.5: u, v = ((co.x / sx + 0.5) if n.y < 0 else (0.5 - co.x / sx)), co.z / sz - (loc[2] / sz) + 0.5
                else: u, v = ((co.y / sy + 0.5) if n.x > 0 else (0.5 - co.y / sy)), co.z / sz - (loc[2] / sz) + 0.5
                uvl.data[li].uv = (u, v)
    o = bpy.data.objects.new(name, me); assign(o, m)
    bev = o.modifiers.new("Bisel", "BEVEL"); bev.width = 0.004; bev.segments = 3; bev.limit_method = "ANGLE"
    return o

def loop_ribbon(name, m, r=0.035, w=0.016, ang=0.0, tilt=0.5):
    """bucle del lazo: anillo aplanado"""
    bpy.ops.mesh.primitive_torus_add(major_radius=r, minor_radius=w / 2.6, major_segments=40, minor_segments=10)
    o = bpy.context.object; o.name = name
    o.scale = (1.0, 0.45, 1.0)
    o.rotation_euler = (math.pi / 2 - tilt, 0, ang)
    assign(o, m); bpy.ops.object.shade_smooth()
    bpy.context.scene.collection.objects.unlink(o)
    return o

def regalo(name, m_lazo, estilo, x):
    root = empty(name, (x, 0, 0))
    h_body, h_lid = S * 0.86, S * 0.22
    link(box(name + "_caja", S, S, h_body, (0, 0, h_body / 2), M_CAJA, uv_full=True), root)
    link(box(name + "_tapa", S * 1.06, S * 1.06, h_lid, (0, 0, h_body + h_lid / 2 - S * 0.06), M_TAPA), root)
    top = h_body + h_lid - S * 0.06
    bw = S * 0.16
    # cinta: rodea por los laterales izquierdo/derecho y cruza la tapa → el logo de frente y detrás queda libre
    link(box(name + "_cinta_a", S * 1.075, bw, top + 0.003, (0, 0, (top + 0.003) / 2), m_lazo), root)
    link(box(name + "_cinta_b", bw, S * 1.075, 0.004, (0, 0, top + 0.001), m_lazo), root)
    if estilo == "blanco":
        for s in (-1, 1):
            lp = loop_ribbon(name + f"_bucle{s}", m_lazo, r=S * 0.30, w=S * 0.17, ang=0, tilt=0.45)
            lp.location = (s * S * 0.27, 0, top + S * 0.20); lp.rotation_euler = (math.pi / 2, s * 0.55, 0)
            link(lp, root)
            # caídas
            tail = box(name + f"_caida{s}", S * 0.13, S * 0.45, 0.003, (0, 0, 0), m_lazo)
            tail.location = (s * S * 0.18, -S * 0.25, top + 0.01); tail.rotation_euler = (0.25, 0, s * 0.5)
            link(tail, root)
    else:  # dorado: lazo de pompón con muchos bucles
        for k in range(10):
            a = k * 2 * math.pi / 10
            lp = loop_ribbon(name + f"_bucle{k}", m_lazo, r=S * 0.17, w=S * 0.12)
            lp.location = (math.cos(a) * S * 0.13, math.sin(a) * S * 0.13, top + S * 0.12)
            lp.rotation_euler = (math.pi / 2 - 0.55, 0, a + math.pi / 2)
            link(lp, root)
        for k in range(5):
            a = k * 2 * math.pi / 5 + 0.3
            lp = loop_ribbon(name + f"_bucle_alto{k}", m_lazo, r=S * 0.14, w=S * 0.11)
            lp.location = (math.cos(a) * S * 0.06, math.sin(a) * S * 0.06, top + S * 0.2)
            lp.rotation_euler = (math.pi / 2 - 0.2, 0, a + math.pi / 2)
            link(lp, root)
    bpy.ops.mesh.primitive_uv_sphere_add(radius=S * 0.075, location=(0, 0, top + S * 0.08))
    nudo = bpy.context.object; nudo.name = name + "_nudo"; assign(nudo, m_lazo); bpy.ops.object.shade_smooth()
    bpy.context.scene.collection.objects.unlink(nudo); link(nudo, root)
    return root

r1 = regalo("Regalo_LazoBlanco", M_SATEN, "blanco", 1.2)
r2 = regalo("Regalo_LazoDorado", M_ORO, "dorado", 1.5)
for r in (r1, r2): r.location.y = -0.9

# ---------- regalos dentro de la máquina (bandejas visibles en el corte de la landing) ----------
# (la web instancia los regalos; aquí dejamos 3 de muestra delante para el render)

# ---------- aplicar modificadores para exportar ----------
bpy.ops.object.select_all(action="DESELECT")
for o in bpy.data.objects:
    if o.type == "MESH" and o.modifiers:
        bpy.context.view_layer.objects.active = o
        for md in list(o.modifiers): bpy.ops.object.modifier_apply(modifier=md.name)

# ---------- luz / cámara para previsualizar ----------
sc = bpy.context.scene
sc.render.engine = "BLENDER_EEVEE"
sc.render.resolution_x, sc.render.resolution_y = 1200, 1500
sc.view_settings.view_transform = "Standard"
w = bpy.data.worlds.new("Mundo"); sc.world = w; w.use_nodes = True
w.node_tree.nodes["Background"].inputs[0].default_value = (*srgb("F1D8DE"), 1)
w.node_tree.nodes["Background"].inputs[1].default_value = 0.35
for nm, loc, e in [("Clave", (2.5, -3.5, 4.5), 260), ("Relleno", (-3.5, -2.0, 2.5), 90), ("Contra", (0.5, 3.5, 4.0), 160)]:
    ld = bpy.data.lights.new(nm, "AREA"); ld.energy = e; ld.size = 3
    lo = bpy.data.objects.new(nm, ld); lo.location = loc; link(lo)
    lo.rotation_euler = (Vector((0, 0, 1.3)) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
suelo = bpy.data.meshes.new("Suelo"); bm = bmesh.new(); bmesh.ops.create_circle(bm, cap_ends=True, radius=6, segments=64); bm.to_mesh(suelo); bm.free()
so = bpy.data.objects.new("Suelo_render", suelo); link(so); assign(so, mat("Suelo", srgb("F1D8DE"), rough=0.9))
cam = bpy.data.cameras.new("Camara"); co = bpy.data.objects.new("Camara", cam); link(co); sc.camera = co
cam.lens = 55

def shot(fname, loc, tgt=(0, 0, 1.35)):
    co.location = loc; co.rotation_euler = (Vector(tgt) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    sc.render.filepath = fname; bpy.ops.render.render(write_still=True)

os.makedirs(ROOT + "/render", exist_ok=True)
shot(ROOT + "/render/maquina_frontal_34.png", (3.2, -5.6, 2.6))
shot(ROOT + "/render/maquina_lateral_izq.png", (-5.2, -3.0, 2.4))
shot(ROOT + "/render/maquina_trasera.png", (-2.6, 5.4, 2.6))
# regalos de cerca
r1.location = (-0.12, -0.9, 0); r2.location = (0.12, -0.9, 0)
for r in (r1, r2): r.rotation_euler = (0, 0, 0.35)
shot(ROOT + "/render/regalos.png", (0.4, -1.9, 0.45), tgt=(0, -0.9, 0.09))
for r, x in ((r1, 1.2), (r2, 1.5)): r.location = (x, -0.9, 0); r.rotation_euler = (0, 0, 0)

os.makedirs(ROOT + "/blender", exist_ok=True)
bpy.ops.wm.save_as_mainfile(filepath=ROOT + "/blender/maquina_samplia_navidad.blend")

# ---------- exportar GLB (sin luces, cámara ni suelo) ----------
for o in bpy.data.objects: o.select_set(False)
for o in bpy.data.objects:
    if o.type in ("MESH", "EMPTY") and o.name != "Suelo_render": o.select_set(True)
for r in (r1, r2): r.location = (0, 0, 0)
os.makedirs(ROOT + "/assets", exist_ok=True)
bpy.ops.export_scene.gltf(filepath=ROOT + "/assets/maquina_samplia_navidad.glb", export_format="GLB",
                          use_selection=True, export_apply=True, export_image_format="JPEG",
                          export_jpeg_quality=88, export_yup=True)
print("HECHO")
