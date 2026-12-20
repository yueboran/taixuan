"""Download the pinned browser checkpoint into the project, once per distribution."""
import os
from pathlib import Path

MODEL_ROOT = Path(os.environ.get("LAYA_BROWSER_MODEL_PATH", Path(__file__).parent / "models"))
REQUIRED = ("model.safetensors", "rl_agent_config.json", "encoder/config.json", "tokenizer/tokenizer_config.json")


def prepare():
    if all((MODEL_ROOT / name).is_file() for name in REQUIRED):
        return MODEL_ROOT
    from huggingface_hub import snapshot_download

    snapshot_download(
        repo_id="cklxx/laya-browser",
        revision=os.environ.get("LAYA_BROWSER_MODEL_REVISION", "645cf366a2ae35f1086e8c20eff48f909bb49206"),
        allow_patterns=["model.safetensors", "rl_agent_config.json", "encoder/**", "tokenizer/**"],
        local_dir=MODEL_ROOT,
    )
    if not all((MODEL_ROOT / name).is_file() for name in REQUIRED):
        raise RuntimeError("Browser decision checkpoint is incomplete")
    return MODEL_ROOT


if __name__ == "__main__":
    print(prepare())
