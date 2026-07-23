#!/usr/bin/env python3
"""
Blender批处理脚本：导入、调整、导出GLB模型

使用方法:
    blender --background --python blender-import-export.py
"""

import bpy
import os
import sys
from pathlib import Path


def clear_scene():
    """清空场景"""
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.object.delete()


def import_model(filepath):
    """导入模型"""
    ext = Path(filepath).suffix.lower()

    if ext == '.fbx':
        bpy.ops.import_scene.fbx(
            filepath=filepath,
            use_anim=False,
            ignore_leaf_bones=True
        )
    elif ext in ['.gltf', '.glb']:
        bpy.ops.import_scene.gltf(
            filepath=filepath
        )
    elif ext == '.obj':
        bpy.ops.import_scene.obj(
            filepath=filepath
        )


def scale_and_recenter(scale=0.8):
    """缩放和居中模型"""
    # 选中所有对象
    for obj in bpy.data.objects:
        if obj.type in ['MESH', 'ARMATURE']:
            obj.select_set(True)
        else:
            obj.select_set(False)

    if not bpy.context.selected_objects:
        return

    bpy.context.view_layer.objects.active = bpy.context.selected_objects[0]

    # 缩放
    bpy.ops.transform.resize(value=(scale, scale, scale))

    # 应用变换
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)

    # 居中到地面
    bpy.ops.object.origin_set(type='ORIGIN_GEOMETRY', center='MEDIAN')

    # 计算边界盒
    min_z = float('inf')
    for obj in bpy.context.selected_objects:
        if obj.type == 'MESH':
            for v in obj.bound_box:
                world_v = obj.matrix_world @ v
                min_z = min(min_z, world_v.z)

    # 移动到z=0
    bpy.ops.transform.translate(value=(0, 0, -min_z))


def delete_extra_objects():
    """删除不需要的对象（相机、灯光等）"""
    for obj in bpy.data.objects:
        if obj.type in ['CAMERA', 'LIGHT', 'CURVE', 'SURFACE', 'META', 'FONT', 'VOLUME']:
            obj.select_set(True)
        else:
            obj.select_set(False)
    bpy.ops.object.delete()


def export_glb(filepath):
    """导出GLB"""
    bpy.ops.export_scene.gltf(
        filepath=filepath,
        export_format='GLB',
        export_apply=True,
        export_animations=True,
        export_cameras=False,
        export_lights=False
    )


def process_single(input_path, output_path, scale=0.8):
    """处理单个文件"""
    print(f"处理: {input_path}")

    clear_scene()
    import_model(input_path)
    scale_and_recenter(scale)
    delete_extra_objects()
    export_glb(output_path)

    print(f"导出: {output_path}")


def batch_process(input_dir, output_dir, scale=0.8):
    """批处理"""
    input_path = Path(input_dir)
    output_path = Path(output_dir)
    output_path.mkdir(exist_ok=True, parents=True)

    supported_extensions = ['.fbx', '.gltf', '.glb', '.obj']

    for ext in supported_extensions:
        for file in input_path.glob(f"*{ext}"):
            print(f"\n{'='*60}")
            output_file = output_path / (file.stem + ".glb")
            process_single(str(file), str(output_file), scale)


if __name__ == "__main__":
    print("\n" + "="*60)
    print("🎮 Blender 批处理工具")
    print("="*60)

    # 检查参数
    import sys
    argv = sys.argv

    # 找到 -- 之后的参数
    if '--' in argv:
        idx = argv.index('--')
        args = argv[idx+1:]
    else:
        args = []

    # 默认路径
    current_dir = Path(__file__).parent
    input_dir = current_dir / "downloads"
    output_dir = current_dir / ".." / ".." / "packages" / "client" / "public" / "assets" / "models"

    # 解析参数
    import argparse
    parser = argparse.ArgumentParser()
    parser.add_argument('--input', type=str, default=str(input_dir))
    parser.add_argument('--output', type=str, default=str(output_dir))
    parser.add_argument('--scale', type=float, default=0.8)
    parsed_args = parser.parse_args(args)

    print(f"\n输入: {parsed_args.input}")
    print(f"输出: {parsed_args.output}")
    print(f"缩放: {parsed_args.scale}")

    batch_process(parsed_args.input, parsed_args.output, parsed_args.scale)

    print("\n" + "="*60)
    print("✅ 完成！")
    print("="*60)
