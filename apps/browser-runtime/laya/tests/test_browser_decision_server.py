from pathlib import Path
import sys

from fastapi.testclient import TestClient


PYTHON_ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(PYTHON_ROOT))

from browser_decision_server import create_app  # noqa: E402
from browser_model import BrowserDecision  # noqa: E402


class FakeModel:
    def __init__(self, decision=None, error=None):
        self.decision = decision or BrowserDecision(
            operation="CLICK",
            target_ref="e-submit",
            text=None,
            confidence=0.87,
            operation_confidence=0.91,
            target_confidence=0.87,
            usage={"input_tokens": 33, "output_tokens": 0},
            latency_ms=19.5,
        )
        self.error = error
        self.requests = []

    def decide(self, request):
        self.requests.append(request)
        if self.error:
            raise self.error
        return self.decision


def payload():
    return {
        "goal": "Submit the form",
        "url": "https://example.test",
        "title": "Example",
        "page_text": "A form",
        "history": [],
        "typed_text": None,
        "elements": [{"ref": "e-submit", "role": "button", "name": "Submit"}],
    }


def test_health_and_valid_decision_contract():
    model = FakeModel()
    with TestClient(create_app(model, model_name="cklxx/laya-browser:v19s", device="cpu")) as client:
        health = client.get("/health")
        response = client.post("/v1/browser/decide", json=payload())

    assert health.json() == {
        "status": "ok", "ready": True, "model": "cklxx/laya-browser:v19s", "device": "cpu"
    }
    assert response.status_code == 200
    assert response.json() == {
        "model": "cklxx/laya-browser:v19s",
        "device": "cpu",
        "operation": "CLICK",
        "target_ref": "e-submit",
        "text": None,
        "operation_confidence": 0.91,
        "target_confidence": 0.87,
        "confidence": 0.87,
        "latency_ms": 19.5,
        "usage": {"input_tokens": 33, "output_tokens": 0},
    }
    assert model.requests[0].elements[0].ref == "e-submit"


def test_validation_rejects_missing_goal_passwords_and_more_than_60_elements():
    with TestClient(create_app(FakeModel())) as client:
        missing = payload()
        missing.pop("goal")
        assert client.post("/v1/browser/decide", json=missing).status_code == 422

        password = payload()
        password["elements"][0]["password"] = True
        assert client.post("/v1/browser/decide", json=password).status_code == 422

        oversized = payload()
        oversized["elements"] = [
            {"ref": f"e-{index}", "role": "button", "name": str(index)} for index in range(61)
        ]
        assert client.post("/v1/browser/decide", json=oversized).status_code == 422


def test_model_failure_is_a_path_safe_503():
    model = FakeModel(error=RuntimeError(r"failed at C:\secret\checkpoint\model.safetensors"))
    with TestClient(create_app(model)) as client:
        response = client.post("/v1/browser/decide", json=payload())

    assert response.status_code == 503
    assert response.json() == {"detail": "Browser decision model unavailable"}
    assert "secret" not in response.text


def test_invalid_model_operation_is_a_503():
    bad = FakeModel()
    bad.decision = BrowserDecision(
        operation="DELETE_ACCOUNT",
        target_ref=None,
        text=None,
        confidence=0.99,
        operation_confidence=0.99,
        target_confidence=None,
        usage={"input_tokens": 1, "output_tokens": 0},
        latency_ms=1.0,
    )
    with TestClient(create_app(bad)) as client:
        response = client.post("/v1/browser/decide", json=payload())

    assert response.status_code == 503
