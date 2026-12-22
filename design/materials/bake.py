# blender -b -P bake.py -- <job> <px> <spp> <threads>   photographs a tree from 4 sides at 3 heights: colour, coverage, normals, how much sky it sees
import os; W = os.environ['WORK']   # the work folder, see design/README.md
import bpy, sys, os, math, random
import numpy as np
from mathutils import Vector, Matrix
job, px, spp, thr = sys.argv[sys.argv.index('--') + 1:][:4]; px, spp, thr = int(px), int(spp), int(thr)
B = W + '/assets/'
JOBS = {   # name: ([(model, object or None, how many)], spread in metres, aspect)
  'neem': (['jacaranda_tree'], None), 'olive': (['island_tree_01'], None), 'acacia': (['tree_small_02'], None), 'bush': (['searsia_burchellii:searsia_burchellii_large_LOD0'], None),
  'bush2': (['searsia_lucida:searsia_lucida_a_LOD0'], None), 'fir': (['fir_tree_01:fir_tree_01_a_LOD0'], None), 'fir2': (['fir_tree_01:fir_tree_01_b_LOD0'], None),
  'grove': (['jacaranda_tree', 'island_tree_01', 'tree_small_02'], (34, 11)), 'pines': (['fir_tree_01:fir_tree_01_a_LOD0', 'fir_tree_01:fir_tree_01_b_LOD0'], (24, 9)),
}
SCALE = {'jacaranda_tree': 0.56, 'island_tree_01': 2.0, 'tree_small_02': 2.1}
models, spread = JOBS[job]
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
src = []
for m in models:
    mid, _, want = m.partition(':')
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=f'{B}model/{mid}/{mid}.gltf')
    for o in [o for o in bpy.data.objects if o not in before]:
        if o.type == 'MESH' and (not want or o.name.startswith(want)): src.append((mid, o))
        elif o.type == 'MESH': bpy.data.objects.remove(o)
bpy.context.view_layer.update()
def bounds(o):
    P = [o.matrix_world @ Vector(c) for c in o.bound_box]
    return [min(p[i] for p in P) for i in range(3)], [max(p[i] for p in P) for i in range(3)]
def seat(o, scale):          # stand the tree on the origin
    lo, hi = bounds(o)
    M = o.matrix_world.copy(); o.parent = None
    o.matrix_world = Matrix.Scale(scale, 4) @ Matrix.Translation((-(lo[0] + hi[0]) / 2, -(lo[1] + hi[1]) / 2, -max(lo[2], -0.1))) @ M
for mid, o in src: seat(o, SCALE.get(mid, 1.0) if spread else 1.0)
objs = [o for _, o in src]
if spread:
    random.seed(11 if job == 'grove' else 5); n = 17 if job == 'grove' else 16; made = []
    weights = [0.45, 0.35, 0.2] if job == 'grove' else [0.6, 0.4]
    spots = []
    for i in range(n):
        for _ in range(200):
            x, y = random.uniform(-1, 1), random.uniform(-1, 1)
            if x * x + y * y < 1 and all(math.hypot((x - a) * spread[0], (y - b) * spread[1]) > (6.2 if job == 'grove' else 4) for a, b in spots): break
        spots.append((x, y)); o = random.choices(objs, weights)[0]; c = o.copy(); sc.collection.objects.link(c); made.append(c)
        k = random.uniform(0.7, 1.15) * (1 - 0.3 * (x * x + y * y))
        c.matrix_world = Matrix.Translation((x * spread[0], y * spread[1], 0)) @ Matrix.Rotation(random.uniform(0, 6.283), 4, 'Z') @ Matrix.Scale(k, 4) @ o.matrix_world
    for o in objs: o.hide_render = True
    objs = made
bpy.context.view_layer.update()
lo = [min(bounds(o)[0][i] for o in objs) for i in range(3)]; hi = [max(bounds(o)[1][i] for o in objs) for i in range(3)]
rad = max(math.hypot(x, y) for x in (lo[0], hi[0]) for y in (lo[1], hi[1])) * (0.80 if not spread else 0.97); H = hi[2]
if spread: rad = max(-lo[0], hi[0])
for m in bpy.data.materials:
    if m.use_nodes:
        for nd in m.node_tree.nodes:
            if nd.type == 'BSDF_PRINCIPLED':
                nd.inputs['Specular IOR Level'].default_value = 0.0; nd.inputs['Metallic'].default_value = 0.0
                for l in list(nd.inputs['Metallic'].links): m.node_tree.links.remove(l)
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (1, 1, 1, 1)
r = sc.render; r.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = spp; sc.cycles.use_denoising = False; sc.cycles.use_adaptive_sampling = False
sc.cycles.max_bounces = 3; sc.cycles.diffuse_bounces = 2; sc.cycles.transparent_max_bounces = 24; r.film_transparent = True; r.threads_mode = 'FIXED'; r.threads = thr; r.use_persistent_data = True
asp = 2 if spread else 1
r.resolution_x, r.resolution_y, r.resolution_percentage = px * asp, px, 100
sc.view_settings.view_transform = 'Raw' if 'Raw' in [i.name for i in bpy.types.ColorManagedViewSettings.bl_rna.properties['view_transform'].enum_items] else 'Standard'
vl = bpy.context.view_layer; vl.use_pass_diffuse_color = True; vl.use_pass_normal = True
sc.use_nodes = True; nt = sc.node_tree; nt.nodes.clear(); rl = nt.nodes.new('CompositorNodeRLayers'); fo = nt.nodes.new('CompositorNodeOutputFile')
tmp = f'{B}bake/tmp_{job}/'; os.makedirs(tmp, exist_ok=True); fo.base_path = tmp; fo.format.file_format = 'OPEN_EXR'; fo.format.color_mode = 'RGBA'; fo.format.color_depth = '32'
fo.file_slots.clear()
for n, out in (('img', 'Image'), ('col', 'DiffCol'), ('nor', 'Normal')): fo.file_slots.new(n); nt.links.new(rl.outputs[out], fo.inputs[n])
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam; cam.data.type = 'ORTHO'; cam.data.clip_end = 2000
size = max(2 * rad / asp, H * 1.02); cam.data.ortho_scale = size * asp       # the frame is `size` metres high and asp times as wide; the foot stands at its lower edge, seen level
out = []
for e, el in enumerate((8, 30, 56)):
    for a in range(4):
        az = math.radians(a * (90 if not spread else 180) + (20 if not spread else a // 2 * 14)); E = math.radians(el)
        mid = Vector((0, 0, H * 0.5)); d = Vector((math.sin(az) * math.cos(E), -math.cos(az) * math.cos(E), math.sin(E)))
        cam.location = mid + d * 400; cam.rotation_euler = d.to_track_quat('Z', 'Y').to_euler(); bpy.context.view_layer.update()
        sc.frame_set(e * 4 + a + 1); bpy.ops.render.render(write_still=False)
        def load(n):
            f = f'{tmp}{n}{e * 4 + a + 1:04d}.exr'; i = bpy.data.images.load(f); i.colorspace_settings.name = 'Non-Color'
            p = np.empty(len(i.pixels), np.float32); i.pixels.foreach_get(p); p = p.reshape(px, px * asp, 4)[::-1].copy(); bpy.data.images.remove(i); os.remove(f); return p
        img, col, nor = load('img'), load('col'), load('nor')
        M = np.array(cam.matrix_world.to_3x3()); n = nor[..., :3] @ M                              # to the camera's own right, up, towards
        out.append(np.dstack([img, col[..., :3], n]).astype(np.float16)); print('##', job, el, a, flush=True)
np.savez_compressed(f'{B}bake/{job}.npz', f=np.stack(out), size=size, H=H, asp=asp); os.rmdir(tmp); print('## done', job, 'height', round(H, 2), 'frame', round(size, 2))
