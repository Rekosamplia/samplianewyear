# -*- coding: utf-8 -*-
"""Render del hero del email «Elige tu regalo»: la máquina con los 4 regalos numerados delante.
Fondo transparente con sombra (Cycles, shadow catcher) para componerlo después en PIL.
Uso: Blender -b blender/maquina_samplia_navidad.blend -P herramientas/render_email.py -- <salida.png> <posiciones.json>
"""
import bpy, json, sys
from mathutils import Vector
from bpy_extras.object_utils import world_to_camera_view

OUT, POS = sys.argv[-2], sys.argv[-1]
sc = bpy.context.scene
ESC = 2.2
# 01 blanco · 02 dorado · 03 blanco · 04 dorado, en arco delante de la boca de salida
LUGAR = [(-1.02, -1.30, 0.35), (-0.36, -1.52, -0.2), (0.32, -1.52, 0.25), (0.98, -1.30, -0.3)]
TIPO = ["Regalo_LazoBlanco", "Regalo_LazoDorado", "Regalo_LazoBlanco", "Regalo_LazoDorado"]

def copia(nombre, loc, yaw):
    src = bpy.data.objects[nombre]
    raiz = bpy.data.objects.new(nombre + "_email", None)
    sc.collection.objects.link(raiz)
    for ch in src.children:
        o = ch.copy(); o.hide_render = False; sc.collection.objects.link(o)
        o.parent = raiz; o.matrix_parent_inverse = ch.matrix_parent_inverse.copy()
    raiz.location = loc; raiz.rotation_euler = (0, 0, yaw); raiz.scale = (ESC,) * 3
    return raiz

for n in ("Regalo_LazoBlanco", "Regalo_LazoDorado"):
    bpy.data.objects[n].hide_render = True
    for ch in bpy.data.objects[n].children: ch.hide_render = True
regalos = [copia(TIPO[i], (x, y, 0), yaw) for i, (x, y, yaw) in enumerate(LUGAR)]

sc.render.engine = "CYCLES"
sc.cycles.samples = 96; sc.cycles.use_denoising = True
sc.render.film_transparent = True
sc.render.resolution_x, sc.render.resolution_y = 1200, 1000
suelo = bpy.data.objects["Suelo_render"]; suelo.is_shadow_catcher = True; suelo.scale = (8, 8, 1)

co = sc.camera
co.data.lens = 50
co.location = (2.2, -8.4, 2.3)
tgt = Vector((0.0, -0.6, 1.08))
co.rotation_euler = (tgt - co.location).to_track_quat("-Z", "Y").to_euler()
sc.render.filepath = OUT
bpy.ops.render.render(write_still=True)

bpy.context.view_layer.update()
pos = []
for r in regalos:
    p = world_to_camera_view(sc, co, r.location + Vector((0, 0, 0.50)))
    pos.append([p.x * sc.render.resolution_x, (1 - p.y) * sc.render.resolution_y])
json.dump(pos, open(POS, "w"))
print("POS", pos)
