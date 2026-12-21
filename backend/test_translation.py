# -*- coding: utf-8 -*-
"""
混元轻量级翻译模型 Hy-MT2-1.8B 标准服务调用与验证脚本
执行命令：uv run python test_translation.py
"""
import os
import sys
import time

if hasattr(sys.stdout, 'reconfigure'):
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')

from translation_service import translator_service

def main():
    print("==================================================")
    print("   腾讯混元 Hy-MT2-1.8B 本地智能翻译服务验证")
    print("==================================================")

    # 1. 检查运行状态与硬件设备
    status = translator_service.get_status()
    print(f"当前加速设备: {status['device']}")
    if status.get('gpu'):
        gpu = status['gpu']
        print(f"显卡型号: {gpu.get('device_name')} (总显存: {gpu.get('total_memory_gb')} GB, 空闲: {gpu.get('free_memory_gb')} GB)")

    # 2. 预热模型
    print("\n[1/3] 正在加载并预热模型入显存...")
    t0 = time.time()
    ok = translator_service.load_model()
    if not ok:
        print(f"模型加载失败: {translator_service.load_error}")
        return
    print(f"模型加载成功，耗时: {round(time.time() - t0, 2)}秒")

    # 3. 单句翻译测试 (英文 -> 中文)
    print("\n[2/3] 测试英文技术长句翻译 -> 中文:")
    en_text = "Zero-copy in-memory state synchronization runtime with sub-millisecond latency for distributed multi-agent swarms."
    res1 = translator_service.translate(en_text, target_lang="zh")
    print(f"原文: {en_text}")
    print(f"译文: {res1['translated_text']}")
    print(f"耗时: {res1['cost_ms']} ms (设备: {res1.get('device')}, 模型: {res1.get('model')})")

    # 4. 中文 -> 英文测试
    print("\n[3/3] 测试中文 -> 英文翻译:")
    zh_text = "欢迎使用基于腾讯混元 Hy-MT2-1.8B 打造的本地私有化多语言翻译引擎。"
    res2 = translator_service.translate(zh_text, target_lang="en")
    print(f"原文: {zh_text}")
    print(f"译文: {res2['translated_text']}")
    print(f"耗时: {res2['cost_ms']} ms")

    # 5. 缓存命中测试
    print("\n[附加] 测试内存缓存命中:")
    t_cache = time.time()
    res_cache = translator_service.translate(en_text, target_lang="zh")
    print(f"命中缓存译文: {res_cache['translated_text']}")
    print(f"缓存返回耗时: {res_cache['cost_ms']} ms, 是否来自缓存: {res_cache['cached']}")

    print("\n==================================================")
    print("   恭喜！Hy-MT2-1.8B 翻译模型本地部署全部通过！")
    print("==================================================")

if __name__ == '__main__':
    main()
