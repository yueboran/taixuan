# -*- coding: utf-8 -*-
"""
纯流式 Safetensors 分卷切片工具
解决 Windows 系统在加载 >2GB 单一 safetensors 文件时的 "页面文件太小 (os error 1455)" 问题
将单个 4GB 的 model.safetensors 切分为标准 HuggingFace 多分卷 (每个约 1GB)
"""
import os
import sys
import json
import struct
import time
import torch
from safetensors.torch import save_file

DTYPE_MAP = {
    "F32": torch.float32,
    "F16": torch.float16,
    "BF16": torch.bfloat16,
    "I64": torch.int64,
    "I32": torch.int32,
    "I16": torch.int16,
    "I8": torch.int8,
    "U8": torch.uint8,
    "BOOL": torch.bool,
}

def shard_safetensors(model_dir: str, max_shard_size_mb: int = 1024):
    src_file = os.path.join(model_dir, "model.safetensors")
    if not os.path.exists(src_file):
        print(f"源权重文件不存在: {src_file}")
        return

    print(f"=== 开始对 {src_file} 执行流式分卷切片 (分卷上限: {max_shard_size_mb}MB) ===")
    t0 = time.time()
    
    with open(src_file, "rb") as f:
        header_len_bytes = f.read(8)
        header_len = struct.unpack("<Q", header_len_bytes)[0]
        header_json = f.read(header_len).decode("utf-8")
        metadata = json.loads(header_json)
        data_base_offset = 8 + header_len

        # 过滤非张量元数据
        tensor_items = {k: v for k, v in metadata.items() if k != "__metadata__"}
        print(f"解析到 {len(tensor_items)} 个张量，正在计算切片布局...")

        # 规划分卷
        shards = []
        current_shard = {}
        current_size = 0
        max_bytes = max_shard_size_mb * 1024 * 1024

        for name, info in tensor_items.items():
            t_dtype = DTYPE_MAP[info["dtype"]]
            offsets = info["data_offsets"]
            t_bytes = offsets[1] - offsets[0]

            if current_size + t_bytes > max_bytes and current_shard:
                shards.append(current_shard)
                current_shard = {}
                current_size = 0

            current_shard[name] = info
            current_size += t_bytes

        if current_shard:
            shards.append(current_shard)

        total_shards = len(shards)
        print(f"切分规划: 共划分为 {total_shards} 个标准分卷")

        weight_map = {}
        for shard_idx, shard_meta in enumerate(shards, start=1):
            shard_name = f"model-{shard_idx:05d}-of-{total_shards:05d}.safetensors"
            shard_path = os.path.join(model_dir, shard_name)
            shard_tensors = {}
            print(f"正在构建分卷 {shard_idx}/{total_shards}: {shard_name} ({len(shard_meta)} 个张量)...")

            for name, info in shard_meta.items():
                weight_map[name] = shard_name
                offsets = info["data_offsets"]
                f.seek(data_base_offset + offsets[0])
                raw_data = f.read(offsets[1] - offsets[0])
                
                t_dtype = DTYPE_MAP[info["dtype"]]
                shape = info["shape"]
                tensor = torch.frombuffer(bytearray(raw_data), dtype=t_dtype).reshape(shape).clone()
                shard_tensors[name] = tensor

            # 写入该分卷 safetensors
            save_file(shard_tensors, shard_path)
            print(f"分卷 {shard_name} 写入完成 ({round(os.path.getsize(shard_path) / 1024 / 1024, 1)}MB)")

        # 生成 Hugging Face 标准索引文件
        index_data = {
            "metadata": {"total_size": os.path.getsize(src_file)},
            "weight_map": weight_map
        }
        index_path = os.path.join(model_dir, "model.safetensors.index.json")
        with open(index_path, "w", encoding="utf-8") as f_idx:
            json.dump(index_data, f_idx, indent=2, ensure_ascii=False)
        print(f"索引文件已生成: {index_path}")

        # 将原单体大文件重命名为备份
        backup_file = os.path.join(model_dir, "model.safetensors.original_bak")
        if os.path.exists(backup_file):
            os.remove(backup_file)
        os.rename(src_file, backup_file)
        print(f"原大文件已重命名为备份: {backup_file}")

    print(f"=== 全部切片处理完成！总耗时: {round(time.time() - t0, 2)}秒 ===")

if __name__ == "__main__":
    target_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), "models", "Hy-MT2-1.8B"))
    shard_safetensors(target_dir, max_shard_size_mb=1024)
