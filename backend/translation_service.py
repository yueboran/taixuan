# -*- coding: utf-8 -*-
"""
混元轻量级翻译模型 Hy-MT2-1.8B 本地高性能推理与服务封装
支持：
1. GPU (RTX 4060) 自动加速与显存安全隔离
2. 33种主流多语言互译与自动语言识别
3. 术语干预机制 (Terminology Intervention)
4. 内存级翻译缓存 (LRU Cache)，极大提升重复请求响应速度
"""
import os
import sys
import time
import threading
from typing import List, Dict, Optional, Any

import torch

# 针对低版本 PyTorch 无符号整型映射做完备补丁
for utype, itype in [('uint16', torch.int16), ('uint32', torch.int32), ('uint64', torch.int64)]:
    if not hasattr(torch, utype):
        setattr(torch, utype, itype)

if hasattr(torch, 'nn') and not hasattr(torch.nn, 'Buffer'):
    torch.nn.Buffer = torch.Tensor

from transformers import AutoModelForCausalLM, AutoTokenizer

# 常用语言代码与官方全称规范映射表
LANGUAGE_NAME_MAP = {
    "zh": "中文",
    "zh-cn": "中文",
    "cn": "中文",
    "chinese": "中文",
    "en": "英语",
    "english": "英语",
    "ja": "日语",
    "japanese": "日语",
    "ko": "韩语",
    "korean": "韩语",
    "fr": "法语",
    "french": "法语",
    "es": "西班牙语",
    "spanish": "西班牙语",
    "ru": "俄语",
    "russian": "俄语",
    "de": "德语",
    "german": "德语",
    "pt": "葡萄牙语",
    "portuguese": "葡萄牙语",
    "it": "意大利语",
    "italian": "意大利语",
    "ar": "阿拉伯语",
    "arabic": "阿拉伯语",
    "th": "泰语",
    "thai": "泰语",
    "vi": "越南语",
    "vietnamese": "越南语",
}

class HyMTTranslationService:
    _instance: Optional["HyMTTranslationService"] = None
    _lock = threading.Lock()

    def __init__(self):
        self.model = None
        self.tokenizer = None
        self.device = "cuda" if torch.cuda.is_available() else "cpu"
        self.is_loaded = False
        self.load_error = None
        self.model_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "models", "Hy-MT2-1.8B")
        self._cache: Dict[str, str] = {}
        self._cache_lock = threading.Lock()
        self._infer_lock = threading.Lock()

    @classmethod
    def get_instance(cls) -> "HyMTTranslationService":
        if cls._instance is None:
            with cls._lock:
                if cls._instance is None:
                    cls._instance = cls()
        return cls._instance

    def load_model(self) -> bool:
        """按需延迟加载模型至 GPU 显存"""
        if self.is_loaded and self.model is not None:
            return True

        # 本地优先；可显式设置 ENABLE_LOCAL_HYMT=0 禁用。
        enable_local = os.getenv("ENABLE_LOCAL_HYMT", "true").lower() in ("true", "1")
        if not enable_local:
            self.load_error = "本地 Hy-MT2-1.8B 模型已被 ENABLE_LOCAL_HYMT 禁用"
            return False

        with self._lock:
            if self.is_loaded and self.model is not None:
                return True

            if not os.path.exists(self.model_path):
                self.load_error = f"模型目录不存在: {self.model_path}"
                print(f"[Hy-MT2] 错误: {self.load_error}")
                return False

            try:
                t0 = time.time()
                if self.device == "cuda":
                    torch.cuda.empty_cache()
                print(f"[Hy-MT2] 正在加载 Tokenizer ({self.model_path})...")
                self.tokenizer = AutoTokenizer.from_pretrained(
                    self.model_path,
                    trust_remote_code=True,
                    fix_mistral_regex=True
                )

                dtype = torch.bfloat16 if self.device == "cuda" else torch.float32
                print(f"[Hy-MT2] 正在加载模型权重到 {self.device} ({dtype})...")
                self.model = AutoModelForCausalLM.from_pretrained(
                    self.model_path,
                    dtype=dtype,
                    low_cpu_mem_usage=True,
                    trust_remote_code=True
                )
                if self.device == "cuda":
                    self.model.to("cuda")
                else:
                    self.model.to("cpu")
                self.model.eval()

                self.is_loaded = True
                self.load_error = None
                cost = round(time.time() - t0, 2)
                mem = round(torch.cuda.memory_allocated() / 1024**3, 2) if self.device == "cuda" else 0
                print(f"[Hy-MT2] 模型加载就绪！耗时: {cost}s，显存占用: {mem} GB")
                return True
            except Exception as e:
                self.load_error = str(e)
                print(f"[Hy-MT2] 加载模型失败: {e}")
                return False

    def build_prompt(
        self,
        text: str,
        target_lang: str = "zh",
        terms: Optional[Dict[str, str]] = None
    ) -> str:
        """构建腾讯混元官方标准的翻译 Prompt"""
        target_lang_name = LANGUAGE_NAME_MAP.get(target_lang.lower().strip(), target_lang)

        # 术语干预 Prompt
        if terms and len(terms) > 0:
            term_lines = "\n".join([f"{src} 翻译成 {dst}" for src, dst in terms.items()])
            prompt = (
                f"参考下面的翻译：\n{term_lines}\n"
                f"将以下文本翻译为 {target_lang_name}，注意只需要输出翻译后的结果，不要额外解释：\n\n{text}"
            )
        else:
            prompt = (
                f"将以下文本翻译为 {target_lang_name}，注意只需要输出翻译后的结果，不要额外解释：\n\n{text}"
            )
        return prompt

    def translate(
        self,
        text: str,
        target_lang: str = "zh",
        source_lang: Optional[str] = None,
        terms: Optional[Dict[str, str]] = None,
        max_new_tokens: int = 512
    ) -> Dict[str, Any]:
        """执行文本翻译"""
        text = text.strip()
        if not text:
            return {
                "translated_text": "",
                "source_text": text,
                "target_lang": target_lang,
                "cost_ms": 0,
                "cached": False,
                "model": "Hy-MT2-1.8B"
            }

        # 检查内存缓存
        cache_key = f"{target_lang}:{hash(str(terms))}:{text}"
        with self._cache_lock:
            if cache_key in self._cache:
                return {
                    "translated_text": self._cache[cache_key],
                    "source_text": text,
                    "target_lang": target_lang,
                    "cost_ms": 1,
                    "cached": True,
                    "model": "Hy-MT2-1.8B"
                }

        # 确保模型已加载
        if not self.load_model():
            return {
                "translated_text": text,
                "source_text": text,
                "target_lang": target_lang,
                "cost_ms": 0,
                "cached": False,
                "model": "Fallback-Passthrough",
                "warning": self.load_error or "模型未加载，已启用原文透传降级"
            }

        t0 = time.time()
        translated_text = self._generate([text], target_lang, terms, max_new_tokens)[0]
        cost_ms = int(round((time.time() - t0) * 1000))

        # GitHub工作进程由上层统一执行字节上限与FIFO，不保留第二份无界模型缓存。
        if os.getenv("STARMAP_TRANSLATION_WORKER") != "1":
            with self._cache_lock:
                if len(self._cache) > 10000:
                    self._cache.clear()
                self._cache[cache_key] = translated_text
    
        return {
            "translated_text": translated_text,
            "source_text": text,
            "target_lang": target_lang,
            "cost_ms": cost_ms,
            "cached": False,
            "model": "Hy-MT2-1.8B",
            "device": self.device
        }

    def _generate(self, texts, target_lang, terms, max_new_tokens):
        conversations = [
            [{"role": "user", "content": self.build_prompt(text, target_lang, terms)}]
            for text in texts
        ]
        with self._infer_lock, torch.inference_mode():
            # Decoder-only generation starts after the common padded prompt width.
            self.tokenizer.padding_side = "left"
            inputs = self.tokenizer.apply_chat_template(
                conversations, add_generation_prompt=True, padding=True,
                return_tensors="pt", return_dict=True,
            ).to(self.model.device)
            width = inputs["input_ids"].shape[1]
            outputs = self.model.generate(
                input_ids=inputs["input_ids"], attention_mask=inputs["attention_mask"],
                max_new_tokens=max_new_tokens, do_sample=False, repetition_penalty=1.05,
            )
            generated = outputs[:, width:]
            if generated.shape[0] != len(texts):
                raise RuntimeError("Unexpected translation batch size")
            if generated.shape[1] >= max_new_tokens:
                eos = self.model.generation_config.eos_token_id
                endings = eos if isinstance(eos, list) else [eos]
                if any(not any(token in endings for token in row) for row in generated.tolist()):
                    raise RuntimeError("Translation reached the token limit")
            return [s.strip() for s in self.tokenizer.batch_decode(generated, skip_special_tokens=True)]

    def batch_translate(
        self,
        texts: List[str],
        target_lang: str = "zh",
        terms: Optional[Dict[str, str]] = None,
        max_new_tokens: int = 1024
    ) -> List[Dict[str, Any]]:
        """批量翻译多个短文本或分块章节"""
        results = []
        for start in range(0, len(texts), 4):
            batch = [t.strip() for t in texts[start:start + 4]]
            if (self.device == "cuda" and len(batch) > 1 and all(batch)
                    and max(map(len, batch)) <= 700 and self.load_model()):
                started = time.monotonic()
                try:
                    translations = self._generate(batch, target_lang, terms, max_new_tokens)
                except torch.cuda.OutOfMemoryError:
                    translations = None
                if translations is not None:
                    elapsed = round(1000 * (time.monotonic() - started))
                    results.extend({
                        "translated_text": translated, "source_text": source,
                        "target_lang": target_lang, "cost_ms": elapsed, "cached": False,
                        "model": "Hy-MT2-1.8B", "device": self.device,
                    } for source, translated in zip(batch, translations, strict=True))
                    continue
                torch.cuda.empty_cache()
            results.extend(self.translate(t, target_lang=target_lang, terms=terms,
                                          max_new_tokens=max_new_tokens) for t in batch)
        return results

    def get_status(self) -> Dict[str, Any]:
        """获取当前翻译模型运行时状态"""
        gpu_info = {}
        if torch.cuda.is_available():
            gpu_info = {
                "device_name": torch.cuda.get_device_name(0),
                "total_memory_gb": round(torch.cuda.get_device_properties(0).total_memory / 1024**3, 2),
                "allocated_memory_gb": round(torch.cuda.memory_allocated() / 1024**3, 2) if self.is_loaded else 0.0,
                "free_memory_gb": round(torch.cuda.mem_get_info()[0] / 1024**3, 2)
            }

        return {
            "model_name": "Tencent-Hunyuan/Hy-MT2-1.8B",
            "parameters": "1.8B",
            "is_loaded": self.is_loaded,
            "device": self.device,
            "load_error": self.load_error,
            "cache_size": len(self._cache),
            "gpu": gpu_info,
            "supported_languages": list(LANGUAGE_NAME_MAP.keys())
        }

# 全局单例
class IsolatedTranslationService:
    """Keep native model failures outside the API process; one resident inference process."""
    def __init__(self):
        self._worker = None
        self._rpc_lock = threading.Lock()
        self._status = HyMTTranslationService.get_instance().get_status()
        self._retry_after = 0
        self._is_loading = False
        self._preload_started = False

    def _call(self, operation, **payload):
        import json
        import queue
        import subprocess
        if os.getenv("ENABLE_LOCAL_HYMT", "true").lower() in ("0", "false"):
            raise RuntimeError("本地模型已被 ENABLE_LOCAL_HYMT 禁用")
        with self._rpc_lock:
            is_cold_start = operation == "preload" or not self._status.get("is_loaded")
            if self._worker is None or self._worker.poll() is not None:
                if operation != "preload" and time.monotonic() < self._retry_after:
                    raise RuntimeError("本地模型进程异常，冷却中；请稍后重试")
                env = {**os.environ, "STARMAP_TRANSLATION_WORKER": "1", "ENABLE_LOCAL_HYMT": "1", "PYTHONIOENCODING": "utf-8"}
                root = os.path.dirname(os.path.abspath(__file__))
                log_dir = os.path.join(root, ".generated")
                os.makedirs(log_dir, exist_ok=True)
                with open(os.path.join(log_dir, "translation-worker.log"), "a", encoding="utf-8") as log:
                    self._worker = subprocess.Popen([sys.executable, "-u", os.path.join(root, "translation_worker.py")], stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=log, text=True, encoding="utf-8", env=env, cwd=root, creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
                worker = self._worker
                self._replies = queue.Queue()
                replies = self._replies
                def read_reply():
                    try:
                        for line in worker.stdout:
                            replies.put(json.loads(line))
                    except Exception:
                        pass
                    finally:
                        replies.put({"ok": False, "error": "本地模型工作进程已退出，请查看 translation-worker.log"})
                threading.Thread(target=read_reply, daemon=True).start()
                is_cold_start = True
            try:
                if is_cold_start:
                    self._is_loading = True
                self._worker.stdin.write(json.dumps({"operation": operation, **payload}, ensure_ascii=False) + "\n")
                self._worker.stdin.flush()
                # 冷启动加载权重在 Windows/磁盘缓存冷时可能需要 30~120 秒，给予 180 秒宽限防止误杀
                wait_timeout = 180 if is_cold_start else 90
                response = self._replies.get(timeout=wait_timeout)
                if not response.get("ok"):
                    raise RuntimeError(response.get("error", "本地模型翻译失败"))
                self._status = response["status"]
                self._retry_after = 0
                return response["result"]
            except Exception as exc:
                detail = "本地模型工作进程响应超时" if isinstance(exc, queue.Empty) else str(exc)
                self._status.update(is_loaded=False, load_error=detail)
                self._retry_after = time.monotonic() + 10
                if self._worker and self._worker.poll() is None:
                    self._worker.kill()
                raise RuntimeError("本地模型不可用：" + detail) from exc
            finally:
                self._is_loading = False

    def start_background_preload(self):
        """在后端启动时异步预热本地混元翻译模型，避免首次点击翻译冷启动超时"""
        if self._preload_started or self._status.get("is_loaded"):
            return
        if os.getenv("ENABLE_LOCAL_HYMT", "true").lower() in ("0", "false"):
            return
        self._preload_started = True
        def _runner():
            try:
                print("[Hy-MT2] 后台自动预热加载本地混元翻译模型...")
                ok = self.load_model()
                print(f"[Hy-MT2] 后台自动预热结束: {'成功' if ok else '失败'}")
            except Exception as exc:
                print(f"[Hy-MT2] 后台自动预热异常: {exc}")
        threading.Thread(target=_runner, daemon=True, name="hymt-preload").start()

    def load_model(self):
        try:
            return self._call("preload")
        except RuntimeError:
            return False

    def translate(self, text, target_lang="zh", source_lang=None, terms=None, max_new_tokens=512):
        return self._call("translate", text=text, target_lang=target_lang, source_lang=source_lang, terms=terms, max_new_tokens=max_new_tokens)

    def batch_translate(self, texts, target_lang="zh", terms=None, max_new_tokens=1024):
        return self._call("batch", texts=texts, target_lang=target_lang, terms=terms, max_new_tokens=max_new_tokens)

    def get_status(self):
        return {**self._status, "is_loading": self._is_loading, "isolated_worker": True}

translator_service = HyMTTranslationService.get_instance() if os.getenv("STARMAP_TRANSLATION_WORKER") == "1" else IsolatedTranslationService()
