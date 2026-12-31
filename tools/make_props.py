"""Renders the cat house, its cushion and the food bowl: blender -b --factory-startup -P make_props.py -- OUT_DIR"""
import bpy, sys, math, os, random
from mathutils import Vector, Euler
OUT = sys.argv[sys.argv.index('--') + 1]; random.seed(3)
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
sc = bpy.context.scene; sc.render.engine = 'CYCLES'; cy = sc.cycles
pr = bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type = 'OPTIX'; pr.get_devices()
for d in pr.devices: d.use = d.type == 'OPTIX'
cy.device = 'GPU'; cy.samples = 96; cy.use_denoising = True; sc.render.film_transparent = True
sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'; sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'
sc.world = sc.world or bpy.data.worlds.new('w'); sc.world.use_nodes = True; bg = sc.world.node_tree.nodes['Background']; bg.inputs[0].default_value = (.6, .68, .85, 1); bg.inputs[1].default_value = .4

def mat(n, c, rough=.6, noise=0, coat=0):
    m = bpy.data.materials.new(n); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*c, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Coat Weight'].default_value = coat
    if noise:   # wood grain stretched along X
        tc, mp, no, rp = (nt.nodes.new(x) for x in ('ShaderNodeTexCoord', 'ShaderNodeMapping', 'ShaderNodeTexNoise', 'ShaderNodeValToRGB'))
        mp.inputs['Scale'].default_value = (.7, 9, 9); no.inputs['Scale'].default_value = noise
        rp.color_ramp.elements[0].color = (*[x * .55 for x in c], 1); rp.color_ramp.elements[1].color = (*[min(1, x * 1.25) for x in c], 1); rp.color_ramp.elements[0].position = .35; rp.color_ramp.elements[1].position = .65
        nt.links.new(tc.outputs['Object'], mp.inputs[0]); nt.links.new(mp.outputs[0], no.inputs['Vector']); nt.links.new(no.outputs[0], rp.inputs[0]); nt.links.new(rp.outputs[0], b.inputs['Base Color'])
    return m
wood, dark, roof, cloth, cream = mat('wood', (.52, .29, .13), .55, 2.2), mat('dark', (.20, .10, .05), .7, 2.2), mat('roof', (.10, .20, .30), .6, 2), mat('cloth', (.62, .16, .17), .95), mat('cream', (.86, .76, .60), .6)
def box(size, loc, m, rot=(0, 0, 0), bev=.03):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot); o = bpy.context.object; o.scale = size; bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    o.data.materials.append(m); b = o.modifiers.new('b', 'BEVEL'); b.width = bev; b.segments = 3; return o
def light(kind, loc, tgt, e, size, col=(1, 1, 1)):
    l = bpy.data.lights.new('l', kind); l.energy = e; l.color = col
    if kind == 'AREA': l.size = size
    else: l.shadow_soft_size = size
    o = bpy.data.objects.new('l', l); o.location = loc; o.rotation_euler = (Vector(tgt) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); bpy.context.collection.objects.link(o)
light('AREA', (3, -7, 6), (0, 0, 1), 900, 2.5, (1, .97, .92)); light('AREA', (-6, -1, 5), (0, 0, 1), 600, 2, (.8, .9, 1)); light('AREA', (5, 4, 5), (0, 0, 2), 500, 2)
cam = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', cam); bpy.context.collection.objects.link(co); sc.camera = co
def shoot(name, loc, tgt, span, w, h, show):
    for o in bpy.data.objects:
        if o.type in ('MESH', 'FONT', 'CURVE'): o.hide_render = o not in show
    d = Vector(tgt) - Vector(loc); co.location = loc; co.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler(); cam.lens = 36 * d.length / span
    sc.render.resolution_x = w; sc.render.resolution_y = h; sc.render.filepath = os.path.join(OUT, name); bpy.ops.render.render(write_still=True)

W, D, H = 4.7, 2.3, 1.95; house = []
house.append(box((W, .04, H), (0, D / 2 + .06, H / 2 + .1), dark))
house.append(box((W + .3, D + .3, .12), (0, 0, .06), dark))
for i in range(6): house.append(box((W, .10, H / 6 - .02), (0, D / 2, .12 + H / 6 * (i + .5)), wood))
for sx in (-1, 1):
    for i in range(6): house.append(box((.12, D, H / 6 - .02), (sx * W / 2, 0, .12 + H / 6 * (i + .5)), wood))
    house.append(box((.20, .20, H + .05), (sx * W / 2, -D / 2, .12 + H / 2), dark))
rise = 1.15; half = W / 2 + .38; ang = math.atan2(rise, half); ln = math.hypot(rise, half) + .05; top = H + .12
for sx in (-1, 1):
    for i in range(6):
        t = (i + .5) / 6; house.append(box((ln / 6 + .10, D + .75, .10), (sx * half * (1 - t), -.10, top + rise * t + .06), roof, (0, sx * (ang + .10), 0), .04))
me = bpy.data.meshes.new('gable'); y0, y1 = -D / 2 - .06, -D / 2 + .06; g = [(-W / 2 - .05, top), (W / 2 + .05, top), (0, top + rise * .93)]
me.from_pydata([(x, y, z) for y in (y0, y1) for x, z in g], [], [(0, 1, 2), (5, 4, 3), (0, 3, 4, 1), (1, 4, 5, 2), (2, 5, 3, 0)]); me.materials.append(cream); go = bpy.data.objects.new('gable', me); bpy.context.collection.objects.link(go); house.append(go)
house.append(box((W + .25, .20, .20), (0, -D / 2 - .03, top), dark))
cu = bpy.data.curves.new('heart', 'CURVE'); cu.dimensions = '2D'; cu.fill_mode = 'BOTH'; cu.extrude = .04; sp = cu.splines.new('POLY'); N = 60; sp.points.add(N - 1); sp.use_cyclic_u = True
for i in range(N):
    a = i * 2 * math.pi / N; sp.points[i].co = (.022 * 16 * math.sin(a) ** 3, .022 * (13 * math.cos(a) - 5 * math.cos(2 * a) - 2 * math.cos(3 * a) - math.cos(4 * a)), 0, 1)
cu.materials.append(cloth); ho = bpy.data.objects.new('heart', cu); ho.location = (0, -D / 2 - .11, top + .50); ho.rotation_euler = (math.pi / 2, 0, 0); bpy.context.collection.objects.link(ho); house.append(ho)
def cushion(front):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=64, ring_count=32, location=(0, -.15 if not front else -1.02, .20 if not front else .17)); o = bpy.context.object
    o.scale = (2.12, .95, .20) if not front else (2.18, .22, .19); o.data.materials.append(cloth); bpy.ops.object.shade_smooth(); return o
back, lip = cushion(False), cushion(True); light('POINT', (0, -.2, 1.8), (0, 0, 0), 28, .3, (1, .72, .40))
cl, ct = (1.6, -9.5, 2.6), (0, 0, 1.62)
shoot('house.png', cl, ct, 6.2, 640, 440, house + [back]); shoot('house_front.png', cl, ct, 6.2, 640, 440, [lip])

prof = [(0, .03), (.44, .03), (.50, .0), (.55, .03), (.47, .30), (.45, .34), (.41, .33), (.36, .14), (0, .10)]; n = 64
vs = [(x * math.cos(a * 2 * math.pi / n), x * math.sin(a * 2 * math.pi / n), z) for x, z in prof for a in range(n)]
fs = [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(len(prof) - 1) for j in range(n)]
bm = bpy.data.meshes.new('bowl'); bm.from_pydata(vs, [], fs); bm.materials.append(mat('enamel', (.05, .30, .42), .2, coat=1)); bowl = bpy.data.objects.new('bowl', bm); bpy.context.collection.objects.link(bowl)
bv = bowl.modifiers.new('s', 'SUBSURF'); bv.levels = bv.render_levels = 2; bm.polygons.foreach_set('use_smooth', [True] * len(fs))
km = [mat('k%d' % i, c, .8) for i, c in enumerate(((.42, .17, .05), (.55, .26, .08), (.33, .11, .04)))]; food = []
for i in range(150):
    a = random.random() * 6.283; q = .36 * math.sqrt(random.random()); z = .27 + .13 * (1 - (q / .36) ** 2) * random.random()
    bpy.ops.mesh.primitive_uv_sphere_add(segments=12, ring_count=8, location=(q * math.cos(a), q * math.sin(a), z), rotation=(random.random() * 3, random.random() * 3, 0)); o = bpy.context.object; o.scale = (.052, .046, .030); o.data.materials.append(random.choice(km)); bpy.ops.object.shade_smooth(); food.append(o)
bl, bt = (4.4, -6.5, 2.4), (0, 0, .20)
shoot('bowl_full.png', bl, bt, 1.3, 160, 100, [bowl] + food); shoot('bowl_empty.png', bl, bt, 1.3, 160, 100, [bowl])
