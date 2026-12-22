# blender -b -P core.py -- <out.png> <width> <height> <samples>   a road core: wearing course, binder, broken stone, earth
import os; W = os.environ['WORK']   # the work folder, see design/README.md
import bpy, sys, math, numpy as np
out, RW, RH, SPP = sys.argv[sys.argv.index('--') + 1:][:4]; RW, RH, SPP = int(RW), int(RH), int(SPP)
T = W + '/assets/tex/'; HD = W + '/assets/hdri/'
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene
R, H = .60, 2.86
# from the ground up: name, thickness, texture, metres of texture per unit, how rough the face is, tone, roughness
LAY = [('earth', 1.00, 'brown_mud_dry', .75, .012, (.62, .42, .27), .95), ('stone', .92, 'gravel_stones', .50, .022, (.80, .76, .68), .85), ('binder', .50, 'aerial_asphalt_01', 1.05, .012, (.17, .18, .178), .75), ('wearing', .44, 'aerial_asphalt_01', 2.2, .006, (.070, .076, .080), .62)]
def lum(n):
    im = bpy.data.images.load(T + n + '/Diffuse.jpg'); w, h = im.size; a = np.empty(w * h * 4, np.float32); im.pixels.foreach_get(a); a = a.reshape(h, w, 4)[..., :3].mean(-1); return (a - a.mean()) / a.std()
L = {n: lum(n) for n in {l[2] for l in LAY}}
def height(n, k):                                          # stones stand proud of the gaps between them
    im = bpy.data.images.load(T + n + '/AO.jpg'); w, h = im.size; a = np.empty(w * h * 4, np.float32); im.pixels.foreach_get(a); a = a.reshape(h, w, 4)[..., 0]; f = np.fft.rfft2(a); y = np.fft.fftfreq(h)[:, None]; x = np.fft.rfftfreq(w)[None]; a = np.fft.irfft2(f * np.exp(-2 * (np.pi * k) ** 2 * (x * x + y * y)), (h, w)); return (a - a.mean()) / a.std()
A = {'gravel_stones': height('gravel_stones', 5), 'brown_mud_dry': height('brown_mud_dry', 4), 'aerial_asphalt_01': height('aerial_asphalt_01', 1.5)}
def samp(a, u, v): h, w = a.shape; return a[(np.floor(v * h).astype(int)) % h, (np.floor(u * w).astype(int)) % w]
NT, rng = 900, np.random.default_rng(4)
def wave(seed, amp):
    r = np.random.default_rng(seed); t = np.arange(NT) / NT * 2 * np.pi; return amp * sum(r.normal() / k ** .8 * np.cos(k * t + r.random() * 6.28) for k in range(2, 40))
mats = []
def material(name, tx, scale, tone, rough):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']; b.inputs['Roughness'].default_value = rough; b.inputs['Specular IOR Level'].default_value = .35
    im = nt.nodes.new('ShaderNodeTexImage'); im.image = bpy.data.images.load(T + tx + '/Diffuse.jpg', check_existing=True)
    bw = nt.nodes.new('ShaderNodeRGBToBW'); mul = nt.nodes.new('ShaderNodeMath'); mul.operation = 'MULTIPLY'; a = np.array(im.image.pixels[:4000]).reshape(-1, 4)[:, :3].mean(); nt.links.new(im.outputs[0], bw.inputs[0])
    mean = float((lambda q: q)(np.mean([a]))); mul.inputs[1].default_value = 1 / max(mean ** 2.2, .02) * .55
    mix = nt.nodes.new('ShaderNodeMix'); mix.data_type = 'RGBA'; mix.blend_type = 'MULTIPLY'; mix.inputs['Factor'].default_value = 1; col = nt.nodes.new('ShaderNodeCombineColor')
    nt.links.new(bw.outputs[0], mul.inputs[0]); 
    for i in range(3): nt.links.new(mul.outputs[0], col.inputs[i])
    nt.links.new(col.outputs[0], mix.inputs[6]); mix.inputs[7].default_value = (*tone, 1)
    mx2 = nt.nodes.new('ShaderNodeMix'); mx2.data_type = 'RGBA'; mx2.inputs['Factor'].default_value = .35 if name in ('stone', 'earth') else .08; nt.links.new(mix.outputs[2], mx2.inputs[6]); nt.links.new(im.outputs[0], mx2.inputs[7]); nt.links.new(mx2.outputs[2], b.inputs['Base Color'])
    nm = nt.nodes.new('ShaderNodeTexImage'); nm.image = bpy.data.images.load(T + tx + '/nor_gl.jpg', check_existing=True); nm.image.colorspace_settings.name = 'Non-Color'; nn = nt.nodes.new('ShaderNodeNormalMap'); nn.inputs['Strength'].default_value = 1.3; nt.links.new(nm.outputs[0], nn.inputs['Color']); nt.links.new(nn.outputs[0], b.inputs['Normal'])
    bpy.data.materials[name]; mats.append(m); return m
def grid(name, X, Y, Z, U, V, mat, close=True):
    n, m = X.shape; me = bpy.data.meshes.new(name); co = np.stack([X, Y, Z], -1).reshape(-1, 3).astype(np.float32); i, j = np.meshgrid(np.arange(n - 1), np.arange(m - 1), indexing='ij'); q = np.stack([i * m + j, i * m + j + 1, (i + 1) * m + j + 1, (i + 1) * m + j], -1).reshape(-1, 4)
    me.vertices.add(len(co)); me.vertices.foreach_set('co', co.ravel()); me.loops.add(q.size); me.loops.foreach_set('vertex_index', q.ravel()); me.polygons.add(len(q)); me.polygons.foreach_set('loop_start', np.arange(0, q.size, 4)); me.update(calc_edges=True)
    uv = me.uv_layers.new(); uvs = np.stack([U, V], -1).reshape(-1, 2)[q.ravel()].astype(np.float32); uv.data.foreach_set('uv', uvs.ravel()); me.polygons.foreach_set('use_smooth', np.ones(len(q), bool)); me.materials.append(mat); me.validate(); o = bpy.data.objects.new(name, me); sc.collection.objects.link(o); return o
t = np.arange(NT + 1) / NT * 2 * np.pi; z0 = np.zeros(NT); zs = 0.
for k, (name, th, tx, sc_, rough, tone, ro) in enumerate(LAY):
    zs += th; z1 = np.full(NT, zs) + (wave(k + 10, .010 if name != 'earth' else .018) if k < 3 else 0); m = material(name, tx, sc_, tone, ro); n = int(th * 420)
    f = np.linspace(0, 1, n)[:, None]; a = np.append(z0, z0[0])[None]; b = np.append(z1, z1[0])[None]; Z = a + (b - a) * f; TH = np.broadcast_to(t[None], Z.shape); U = TH / (2 * np.pi) * round(2 * np.pi * R * sc_ ) if False else TH * R * sc_ ; V = Z * sc_
    d = samp(A[tx], U, V); d = np.clip(d, -2.4, 1.6); 
    for _ in range(3): d = (d + np.roll(d, 1, 1) + np.roll(d, -1, 1) + np.vstack([d[:1], d[:-1]]) + np.vstack([d[1:], d[-1:]])) / 5
    d[:, -1] = d[:, 0]; w = 1.0; rr = R + rough * d * w - .008 * np.exp(-(np.minimum(f, 1 - f) * th) / .012) + (.006 if name == 'wearing' else 0)
    grid(name, rr * np.cos(TH), rr * np.sin(TH), Z, U, V, m); z0 = z1
# the top, with a painted lane line
n = 160; r = np.linspace(0.0001, 1, n)[:, None]; TH = np.broadcast_to(t[None], (n, NT + 1)); X = r * (R + .004) * np.cos(TH); Y = r * (R + .004) * np.sin(TH); Z = np.full_like(X, zs) - .012 * np.clip((r - .965) / .035, 0, 1) ** 2
top = grid('top', X, Y, Z, X * 2.2, Y * 2.2, mats[3])
pm = bpy.data.materials.new('paint'); pm.use_nodes = True; pb = pm.node_tree.nodes['Principled BSDF']; pb.inputs['Base Color'].default_value = (.82, .82, .78, 1); pb.inputs['Roughness'].default_value = .6
nz = pm.node_tree.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 26; nz.inputs['Detail'].default_value = 8; rp = pm.node_tree.nodes.new('ShaderNodeValToRGB'); rp.color_ramp.elements[0].position = .34; rp.color_ramp.elements[1].position = .42; pm.node_tree.links.new(nz.outputs['Fac'], rp.inputs[0]); pm.node_tree.links.new(rp.outputs[0], pb.inputs['Alpha'])
xs = np.linspace(-1, 1, 200)[:, None]; ww = np.linspace(-.085, .085, 24)[None]; yy = np.broadcast_to(ww, (200, 24)); hx = np.sqrt(np.maximum((R - .012) ** 2 - yy ** 2, 0)); P = xs * hx; grid('line', P * .82 - yy * .57, P * .57 + yy * .82, np.full_like(P, zs + .004), P, yy, pm)
# the ground catches the shadow
bpy.ops.mesh.primitive_plane_add(size=30, location=(0, 0, 0)); pl = bpy.context.object; pl.is_shadow_catcher = True
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; e = w.node_tree.nodes.new('ShaderNodeTexEnvironment'); e.image = bpy.data.images.load(HD + 'kloofendal_48d_partly_cloudy_puresky.hdr'); bg = w.node_tree.nodes['Background']; bg.inputs[1].default_value = .62; cl = w.node_tree.nodes.new('ShaderNodeVectorMath'); cl.operation = 'MINIMUM'; cl.inputs[1].default_value = (1.6, 1.6, 1.6); w.node_tree.links.new(e.outputs[0], cl.inputs[0]); w.node_tree.links.new(cl.outputs[0], bg.inputs[0])
sun = bpy.data.lights.new('sun', 'SUN'); sun.energy = 4.2; sun.angle = math.radians(1.2); sun.color = (1, .93, .82); so = bpy.data.objects.new('sun', sun); so.rotation_euler = (math.radians(52), 0, math.radians(-128 + 90)); sc.collection.objects.link(so)
cam = bpy.data.cameras.new('c'); cam.lens = 95; cam.sensor_fit = 'VERTICAL'; cam.sensor_height = 36; co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co); sc.camera = co
import mathutils
eye = mathutils.Vector((0, -9.6, 4.05)); at = mathutils.Vector((0, 0, 1.40)); co.location = eye; co.rotation_euler = (at - eye).to_track_quat('-Z', 'Y').to_euler()
sc.render.engine = 'CYCLES'; sc.cycles.samples = SPP; sc.cycles.use_denoising = False; sc.cycles.max_bounces = 4; sc.render.film_transparent = True; sc.render.resolution_x = RW; sc.render.resolution_y = RH; sc.render.resolution_percentage = 100
sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'; sc.view_settings.exposure = .25
sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'; sc.render.filepath = out; sc.render.threads_mode = 'FIXED'; sc.render.threads = 4
bpy.ops.render.render(write_still=True)
