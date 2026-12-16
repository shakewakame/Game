# 『最後の約束』レオの土台を作るスクリプト（Blender 4.x / 5.x）
# 使い方：Blender の上のタブ「Scripting」→「開く」でこのファイル → ▶（スクリプト実行）
#         いまの場面は消えて、レオの土台（形・色・骨）ができる。あとは自由に形を直してよい
#
# ゲームに入れるときの決まり（守ると、そのままゲームで動く）
#  ・正面は -Y（テンキー1の「前から見た図」で顔が見える向き）。上は +Z
#  ・大きさ：頭のてっぺんまで約 1.1（m）。ゲームの中では 50 倍して使う
#  ・骨（LeoRig）の名前は変えない：root / body / head / arm.R / arm.L / leg.R / leg.L
#    部品は骨にくっつけてある（その骨を回すと一緒に動く）。部品を増やしたら、近い骨にくっつける
#  ・書き出し：ファイル → エクスポート → glTF 2.0（.glb）。ファイル名 leo.glb
import bpy, math
from mathutils import Matrix, Vector

U = 0.02  # ゲームの 1 = 0.02 m


def P(front, up, side):
    """ゲームのローカル座標（前・上・横）→ Blender の座標（横=X、前=-Y、上=Z）"""
    return Vector((side * U, -front * U, up * U))


# ---------- 場面を空にする ----------
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene

# ---------- 色（材質） ----------
def material(name, rgb, metal=0.0, rough=0.55, emit=None):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes.get('Principled BSDF')
    b.inputs['Base Color'].default_value = (*rgb, 1)
    b.inputs['Metallic'].default_value = metal
    b.inputs['Roughness'].default_value = rough
    if emit:
        b.inputs['Emission Color'].default_value = (*emit, 1)
        b.inputs['Emission Strength'].default_value = 3.0
    return m

def srgb(h):  # '#2d5aa8' → 0〜1（リニア）
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)

MAT = {
    'coat': material('Coat', srgb('#2d5aa8')),
    'trim': material('Trim', srgb('#d8b25a'), metal=0.6, rough=0.35),
    'skin': material('Skin', srgb('#f3dcc8')),
    'hair': material('Hair', srgb('#1b1e28'), rough=0.7),
    'boot': material('Boot', srgb('#16181f')),
    'eye': material('Eye', srgb('#1a1d25'), rough=0.3),
    'blade': material('Blade', srgb('#7fe8ff'), emit=srgb('#7fe8ff')),
    'gun': material('Gun', srgb('#eef1f6'), metal=0.4, rough=0.3),
}

# ---------- 骨 ----------
arm_data = bpy.data.armatures.new('LeoRig')
rig = bpy.data.objects.new('LeoRig', arm_data)
scene.collection.objects.link(rig)
bpy.context.view_layer.objects.active = rig
bpy.ops.object.mode_set(mode='EDIT')
BONES = {  # 名前：(根もと, 先, 親)
    'root': (P(0, 0, 0), P(0, 4, 0), None),
    'body': (P(0, 8, 0), P(0, 26, 0), 'root'),
    'head': (P(0, 27, 0), P(0, 46, 0), 'body'),
    'arm.R': (P(2, 22, 8.5), P(2, 12, 8.5), 'body'),
    'arm.L': (P(2, 22, -8.5), P(2, 12, -8.5), 'body'),
    'leg.R': (P(0, 9, 3.6), P(0, 0.5, 3.6), 'root'),
    'leg.L': (P(0, 9, -3.6), P(0, 0.5, -3.6), 'root'),
}
for name, (h, t, par) in BONES.items():
    b = arm_data.edit_bones.new(name)
    b.head, b.tail = h, t
    if par:
        b.parent = arm_data.edit_bones[par]
bpy.ops.object.mode_set(mode='OBJECT')


def attach(obj, bone):
    """部品を骨にくっつける（見た目の位置はそのまま）"""
    obj.parent = rig
    obj.parent_type = 'BONE'
    obj.parent_bone = bone
    pb = rig.pose.bones[bone]
    tail = rig.matrix_world @ pb.matrix @ Matrix.Translation((0, pb.bone.length, 0))
    obj.matrix_parent_inverse = tail.inverted()


def part(name, mesh_op, at, mat, bone, rot=(0, 0, 0), scale=(1, 1, 1), **kw):
    mesh_op(location=at, rotation=rot, **kw)
    o = bpy.context.active_object
    o.name = name
    o.scale = scale
    o.data.materials.append(MAT[mat])
    bpy.ops.object.shade_smooth()
    attach(o, bone)
    return o

R = lambda d: math.radians(d)
uv, cyl, cone, tor, cube = (bpy.ops.mesh.primitive_uv_sphere_add, bpy.ops.mesh.primitive_cylinder_add,
                            bpy.ops.mesh.primitive_cone_add, bpy.ops.mesh.primitive_torus_add, bpy.ops.mesh.primitive_cube_add)

# ---------- 形 ----------
# 長靴
for s, bone in ((3.6, 'leg.R'), (-3.6, 'leg.L')):
    part('Boot.' + bone[-1], cyl, P(0, 4.5, s), 'boot', bone, radius=2.6 * U, depth=9 * U, vertices=12)
# 外套（すそが広がる）と、金の縁
part('Coat', cone, P(0, 16, 0), 'coat', 'body', radius1=10.5 * U, radius2=7 * U, depth=16 * U, vertices=20)
part('Hem', tor, P(0, 8.4, 0), 'trim', 'body', major_radius=10.3 * U, minor_radius=0.7 * U)
part('Belt', tor, P(0, 20, 0), 'trim', 'body', major_radius=7.4 * U, minor_radius=0.6 * U)
# 頭・髪・目
part('Head', uv, P(0, 34, 0), 'skin', 'head', radius=10.5 * U, segments=24, ring_count=16)
part('Hair', uv, P(-1.2, 35.5, 0), 'hair', 'head', radius=11.4 * U, segments=24, ring_count=16, scale=(1, 1, 0.92))
for i in range(7):
    a = i / 7 * math.tau
    part(f'HairSpike.{i}', cone, P(math.cos(a) * 6 - 3, 42.5 + math.sin(i * 2.1) * 1.5, math.sin(a) * 6), 'hair', 'head',
         rot=(R(-math.cos(a) * 40), R(math.sin(a) * 40), 0), radius1=3.2 * U, depth=9 * U, vertices=6)
for s in (3.8, -3.8):
    part('Eye.' + ('R' if s > 0 else 'L'), uv, P(9.6, 33.5, s), 'eye', 'head', radius=1.5 * U, scale=(1, 0.5, 1.3), segments=12, ring_count=8)
# 腕・武器
for s, bone in ((8.5, 'arm.R'), (-8.5, 'arm.L')):
    part('Arm.' + bone[-1], cyl, P(2, 17, s), 'coat', bone, radius=2.3 * U, depth=9 * U, vertices=10)
part('Blade', cube, P(22, 12, 8.5), 'blade', 'arm.R', scale=(0.8 * U / 2, 34 * U / 2, 1.6 * U / 2), size=1)
part('Gun', cube, P(8, 12, 8.5), 'gun', 'arm.R', scale=(3 * U / 2, 12 * U / 2, 4 * U / 2), size=1)

# 見やすいように、カメラと光を置く（ゲームには入らない）
bpy.ops.object.light_add(type='SUN', location=(2, -2, 4)); bpy.context.active_object.data.energy = 3
bpy.ops.object.camera_add(location=(1.6, -2.4, 1.2), rotation=(R(78), 0, R(34)))
scene.camera = bpy.context.active_object
print('レオの土台ができました')
