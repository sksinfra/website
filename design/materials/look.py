import bpy, sys
f = sys.argv[sys.argv.index('--') + 1]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=f)
bpy.context.view_layer.update()
print('##', f.split('/')[-1])
from mathutils import Vector
for o in bpy.data.objects:
    if o.type == 'MESH':
        P = [o.matrix_world @ Vector(c) for c in o.bound_box]; lo = [min(p[i] for p in P) for i in range(3)]; hi = [max(p[i] for p in P) for i in range(3)]
        print('##  ', o.name, len(o.data.polygons), [round(v, 2) for v in lo], [round(v, 2) for v in hi], [m.name for m in o.data.materials])
