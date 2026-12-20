from pathlib import Path
import sys

import pytest


PYTHON_ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(PYTHON_ROOT))

from browser_model import (  # noqa: E402
    BrowserDecisionError,
    BrowserDecisionModel,
    BrowserDecisionRequest,
    BrowserElement,
)


class FakeAgent:
    def __init__(self, result):
        self.result = result
        self.calls = []
        self.cfg = {"head_max_len": 192, "head_max_len_train": 768}

    def predict(self, state, questions):
        self.calls.append((state, questions))
        return self.result


def request(**overrides):
    values = {
        "goal": "Search for Playwright",
        "url": "https://example.test",
        "title": "Example",
        "page_text": "A public test page",
        "history": ["opened the page"],
        "typed_text": "Playwright",
        "elements": [
            BrowserElement(ref="e-search", role="searchbox", name="Search"),
            BrowserElement(ref="e-submit", role="button", name="Submit"),
            BrowserElement(ref="e-country", role="combobox", name="Country", value="China"),
            BrowserElement(ref="e-password", role="textbox", name="Password", password=True),
            BrowserElement(ref="e-disabled", role="button", name="Disabled", disabled=True),
        ],
    }
    values.update(overrides)
    return BrowserDecisionRequest(**values)


def choice(value, confidence):
    return {"type": "choice", "choice": value, "confidence": confidence}


def test_builds_v17_state_and_maps_type_target_back_to_browser_ref():
    agent = FakeAgent({
        "answers": {
            "operation": choice("TYPE_TEXT", 0.93),
            "type_text_target": choice("1", 0.88),
        },
        "usage": {"input_tokens": 42, "output_tokens": 0},
    })

    decision = BrowserDecisionModel(agent).decide(request())

    state, questions = agent.calls[0]
    assert state == {
        "page": {"url": "https://example.test", "title": "Example", "text": "A public test page"},
        "recent_actions": ["opened the page"],
    }
    assert list(questions["operation"]["criteria"]) == [
        "CLICK", "TYPE_TEXT", "SCROLL_DOWN", "WAIT", "DONE", "BLOCKED"
    ]
    assert questions["type_text_target"]["criteria"] == {
        "1": "[1] Search (searchbox)",
        "3": "[3] Country (combobox) = China",
    }
    assert "e-password" not in str(questions)
    assert "Disabled" not in str(questions)
    assert decision.operation == "TYPE_TEXT"
    assert decision.target_ref == "e-search"
    assert decision.text == "Playwright"
    assert decision.confidence == 0.88
    assert decision.operation_confidence == 0.93
    assert decision.target_confidence == 0.88
    assert decision.usage == {"input_tokens": 42, "output_tokens": 0}
    assert decision.latency_ms >= 0


def test_done_has_no_target_and_uses_operation_confidence():
    agent = FakeAgent({
        "answers": {"operation": choice("DONE", 0.97)},
        "usage": {"input_tokens": 18, "output_tokens": 0},
    })

    decision = BrowserDecisionModel(agent).decide(request())

    assert decision.operation == "DONE"
    assert decision.target_ref is None
    assert decision.confidence == 0.97
    assert decision.target_confidence is None


def test_click_target_confidence_is_lower_bound():
    agent = FakeAgent({
        "answers": {
            "operation": choice("CLICK", 0.76),
            "click_target": choice("2", 0.91),
        },
        "usage": {"input_tokens": 21, "output_tokens": 0},
    })

    decision = BrowserDecisionModel(agent).decide(request())

    assert decision.target_ref == "e-submit"
    assert decision.confidence == 0.76


def test_rejects_target_not_present_in_the_filtered_candidate_map():
    agent = FakeAgent({
        "answers": {
            "operation": choice("CLICK", 0.9),
            "click_target": choice("99", 0.9),
        },
        "usage": {"input_tokens": 21, "output_tokens": 0},
    })

    with pytest.raises(BrowserDecisionError, match="unknown target"):
        BrowserDecisionModel(agent).decide(request())


def test_from_checkpoint_loads_laya_and_restores_training_head_budget(monkeypatch, tmp_path):
    agent = FakeAgent({"answers": {}})
    loaded = []

    class FakeLaya:
        @staticmethod
        def load(path, device=None):
            loaded.append((path, device))
            return agent

    monkeypatch.setitem(sys.modules, "laya", FakeLaya)
    model = BrowserDecisionModel.from_checkpoint(tmp_path, device="cpu")

    assert loaded == [(str(tmp_path), "cpu")]
    assert model.agent is agent
    assert agent.cfg["head_max_len"] == 768
