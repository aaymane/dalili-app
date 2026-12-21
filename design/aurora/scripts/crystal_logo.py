"""Logo DALILI en verre optique (Blender, Cycles). La silhouette vient du monogramme officiel (deux pièces emboîtées).
usage : Blender -b --factory-startup -P crystal_logo.py -- <dossier sortie> <nb images> <taille px> <échantillons> [fichier.blend] [première] [pas]
Les images tournent de -32 à +32 degrés, fond transparent : l'app les fait défiler sous le doigt."""
import bpy, math, sys, os
from mathutils import Vector
a = sys.argv[sys.argv.index("--") + 1:]
OUT, N, SIZE, SPP = a[0], int(a[1]), int(a[2]), int(a[3])
BLEND = a[4] if len(a) > 4 and a[4] != "-" else None
FIRST = int(a[5]) if len(a) > 5 else 0
STEP = int(a[6]) if len(a) > 6 else 1

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene

# Les deux pièces du monogramme (src/components/brand/Logo.tsx, repère 100 x 99, y vers le bas)
BAS = [(71,23),(52,23),(31.5,41),(41.5,51),(56.5,38),(63.5,38),(79.5,59.5),(54.5,84),(27,84),(0,50.5),(0,75),(18.5,99),(60.5,99),(100,60.5)]
HAUT = [(29,76),(48,76),(68.5,58),(58.5,48),(43.5,61),(36.5,61),(20.5,39.5),(45.5,15),(73,15),(100,48.5),(100,24),(81.5,0),(39.5,0),(0,38.5)]

def material(name, color, rough, ior, disp, absorb):
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    p = nt.nodes.new("ShaderNodeBsdfPrincipled")
    p.inputs["Base Color"].default_value = (*color, 1)
    p.inputs["Roughness"].default_value = rough
    p.inputs["IOR"].default_value = ior
    p.inputs["Transmission Weight"].default_value = 1.0
    p.inputs["Coat Weight"].default_value = 0.6
    p.inputs["Coat Roughness"].default_value = 0.02
    p.inputs["Thin Film Thickness"].default_value = disp   # irisation de couche mince, discrète
    p.inputs["Thin Film IOR"].default_value = 1.38
    v = nt.nodes.new("ShaderNodeVolumeAbsorption")
    v.inputs["Color"].default_value = (*absorb, 1); v.inputs["Density"].default_value = 1.1
    nt.links.new(p.outputs[0], out.inputs["Surface"]); nt.links.new(v.outputs[0], out.inputs["Volume"])
    return m

rig = bpy.data.objects.new("Logo", None); sc.collection.objects.link(rig)
def piece(name, pts, mat, z):
    cu = bpy.data.curves.new(name, "CURVE"); cu.dimensions = "2D"; cu.fill_mode = "BOTH"
    cu.extrude = 0.115; cu.bevel_depth = 0.062; cu.bevel_resolution = 0; cu.offset = -0.062  # une seule facette nette, comme une taille de cristal
    s = cu.splines.new("POLY"); s.points.add(len(pts) - 1); s.use_cyclic_u = True
    for q, (x, y) in zip(s.points, pts): q.co = ((x - 50) / 50, (49.5 - y) / 50, 0, 1)
    o = bpy.data.objects.new(name, cu); sc.collection.objects.link(o)
    o.data.materials.append(mat); o.parent = rig; o.location.z = z
    return o
piece("Bas", BAS, material("Cristal bleu", (0.10, 0.36, 1.0), 0.03, 1.46, 380, (0.10, 0.36, 1.0)), 0)
piece("Haut", HAUT, material("Cristal glacier", (0.55, 0.78, 1.0), 0.02, 1.46, 430, (0.35, 0.66, 1.0)), 0)

# Studio : softbox principale, contre-jour, liseré chaud (l'aube), dôme bleu nuit
def light(name, loc, size, power, color, sy=None):
    l = bpy.data.lights.new(name, "AREA"); l.energy = power; l.color = color; l.size = size
    if sy: l.shape = "RECTANGLE"; l.size_y = sy
    o = bpy.data.objects.new(name, l); o.location = loc
    o.rotation_euler = (Vector((0, 0, 0)) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    sc.collection.objects.link(o)
light("Softbox", (-3.4, 3.4, 2.6), 1.5, 120, (0.92, 0.96, 1.0))
light("Bande", (3.2, 0.6, 1.2), 0.22, 70, (0.75, 0.90, 1.0), 3.6)
light("Contre-jour", (0.4, 2.2, -3.0), 2.2, 260, (0.30, 0.58, 1.0))
light("Aube", (-2.2, -2.8, -1.6), 1.2, 210, (1.0, 0.62, 0.42))
# Réflecteurs derrière le logo : on ne les voit qu'à travers le verre, ils y dessinent des veines de lumière qui
# glissent quand il tourne.
def reflector(name, loc, size, rot, color, power):
    me = bpy.data.meshes.new(name); w2, h2 = size[0] / 2, size[1] / 2
    me.from_pydata([(-w2, -h2, 0), (w2, -h2, 0), (w2, h2, 0), (-w2, h2, 0)], [], [(0, 1, 2, 3)])
    o = bpy.data.objects.new(name, me); o.location = loc; o.rotation_euler = (0, 0, math.radians(rot)); sc.collection.objects.link(o)
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
    em = nt.nodes.new("ShaderNodeEmission"); em.inputs[0].default_value = (*color, 1); em.inputs[1].default_value = power
    out = nt.nodes.new("ShaderNodeOutputMaterial"); nt.links.new(em.outputs[0], out.inputs["Surface"]); me.materials.append(m)
    o.visible_camera = False; o.visible_shadow = False; o.visible_diffuse = False
reflector("Veine glacier", (-0.35, 0.30, -1.3), (0.34, 5), -42, (0.62, 0.88, 1.0), 2.6)
reflector("Veine fine", (0.28, 0.0, -1.35), (0.07, 5), -42, (0.85, 0.96, 1.0), 3.2)
reflector("Aube", (0.95, -0.75, -1.5), (0.55, 1.3), -42, (1.0, 0.55, 0.32), 1.9)
reflector("Nuit", (0.55, 0.62, -1.45), (0.5, 5), -42, (0.004, 0.02, 0.16), 1.0)
# Ciel du studio : nuit en bas, bleu électrique à l'horizon, glacier en haut (ce que le verre réfracte)
w = bpy.data.worlds.new("Ciel"); sc.world = w; w.use_nodes = True; nt = w.node_tree
bg = next(n for n in nt.nodes if n.type == "BACKGROUND")
tc = nt.nodes.new("ShaderNodeTexCoord"); sep = nt.nodes.new("ShaderNodeSeparateXYZ"); mr = nt.nodes.new("ShaderNodeMapRange"); ramp = nt.nodes.new("ShaderNodeValToRGB")
mr.inputs["From Min"].default_value = -1.0
nt.links.new(tc.outputs["Generated"], sep.inputs[0]); nt.links.new(sep.outputs["Y"], mr.inputs["Value"]); nt.links.new(mr.outputs[0], ramp.inputs[0]); nt.links.new(ramp.outputs[0], bg.inputs[0])
e = ramp.color_ramp.elements
e[0].position = 0.18; e[0].color = (0.004, 0.012, 0.075, 1); e[1].position = 1.0; e[1].color = (0.62, 0.84, 1.0, 1)
for pos, col in ((0.44, (0.003, 0.075, 0.78, 1)), (0.60, (0.02, 0.22, 1.0, 1)), (0.76, (0.16, 0.50, 1.0, 1))):
    x = e.new(pos); x.color = col
bg.inputs[1].default_value = 1.0

cam = bpy.data.objects.new("Camera", bpy.data.cameras.new("Camera")); sc.collection.objects.link(cam)
cam.location = (0, 0, 5.6); cam.data.lens = 72; cam.data.sensor_width = 36; sc.camera = cam

r = sc.render; r.engine = "CYCLES"; r.resolution_x = r.resolution_y = SIZE; r.film_transparent = True
r.image_settings.file_format = "PNG"; r.image_settings.color_mode = "RGBA"
r.threads_mode = "FIXED"; r.threads = 5
cy = sc.cycles; cy.samples = SPP; cy.use_denoising = True; cy.film_transparent_glass = False  # le verre réfracte le ciel du studio, pas le vide : matière dense sur fond clair comme sombre
cy.max_bounces = 14; cy.transmission_bounces = 12; cy.caustics_refractive = False; cy.caustics_reflective = False
sc.view_settings.view_transform = "AgX"; sc.view_settings.look = "AgX - Medium High Contrast"; sc.view_settings.exposure = 0.35

def pose(i):
    k = 0 if N == 1 else i / (N - 1) * 2 - 1
    rig.rotation_euler = (math.radians(-9 + 3 * math.cos(k * math.pi)), math.radians(32 * k), 0)
for i in range(N):
    pose(i); rig.keyframe_insert("rotation_euler", frame=i + 1)
sc.frame_end = N
if BLEND: bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(BLEND))
for i in range(FIRST, N, STEP):
    sc.frame_set(i + 1); r.filepath = os.path.join(OUT, f"logo_{i:02d}.png"); bpy.ops.render.render(write_still=True)
