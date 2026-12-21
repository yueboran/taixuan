"""Resident translation worker. All model loading and inference use its main thread."""
import contextlib
import json
import sys

sys.stdout.reconfigure(encoding="utf-8")
sys.stdin.reconfigure(encoding="utf-8")
with contextlib.redirect_stdout(sys.stderr):
    from translation_service import translator_service

for line in sys.stdin:
    try:
        data = json.loads(line)
        operation = data.pop("operation")
        with contextlib.redirect_stdout(sys.stderr):
            if operation == "preload":
                result = translator_service.load_model()
                if not result:
                    raise RuntimeError(translator_service.load_error or "本地模型加载失败")
            elif operation == "batch":
                result = translator_service.batch_translate(**data)
            elif operation == "translate":
                result = translator_service.translate(**data)
            else:
                raise ValueError("不支持的翻译操作")
            status = translator_service.get_status()
        response = {"ok": True, "result": result, "status": status}
    except Exception as error:
        response = {"ok": False, "error": str(error)}
    print(json.dumps(response, ensure_ascii=False), flush=True)
