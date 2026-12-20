"""Adapter between browser observations and the specialised Laya browser checkpoint."""

from __future__ import annotations

from dataclasses import dataclass, field
from pathlib import Path
import time
from typing import Any, Mapping, Sequence


OPERATIONS = ("CLICK", "TYPE_TEXT", "SCROLL_DOWN", "WAIT", "DONE", "BLOCKED")
CLICK_ROLES = {"button", "link", "checkbox", "radio", "option", "menuitem", "tab", "combobox"}
TYPE_ROLES = {"textbox", "searchbox", "combobox"}


class BrowserDecisionError(ValueError):
    """Raised when a model answer cannot be executed safely."""


@dataclass(frozen=True)
class BrowserElement:
    ref: str
    role: str
    name: str
    value: str | None = None
    disabled: bool = False
    password: bool = False


@dataclass(frozen=True)
class BrowserDecisionRequest:
    goal: str
    url: str
    title: str
    page_text: str
    history: Sequence[str] = field(default_factory=tuple)
    typed_text: str | None = None
    elements: Sequence[BrowserElement] = field(default_factory=tuple)


@dataclass(frozen=True)
class BrowserDecision:
    operation: str
    target_ref: str | None
    text: str | None
    confidence: float
    operation_confidence: float
    target_confidence: float | None
    usage: Mapping[str, int]
    latency_ms: float


class BrowserDecisionModel:
    def __init__(self, agent: Any):
        self.agent = agent

    @classmethod
    def from_checkpoint(cls, checkpoint: str | Path, device: str = "cpu") -> "BrowserDecisionModel":
        import laya

        agent = laya.load(str(checkpoint), device=device)
        training_budget = agent.cfg.get("head_max_len_train")
        if training_budget is not None:
            agent.cfg["head_max_len"] = training_budget
        return cls(agent)

    def decide(self, request: BrowserDecisionRequest) -> BrowserDecision:
        state = {
            "page": {"url": request.url, "title": request.title, "text": request.page_text},
            "recent_actions": list(request.history),
        }
        questions, ref_by_choice = self._questions(request)
        started = time.perf_counter()
        result = self.agent.predict(state, questions)
        latency_ms = (time.perf_counter() - started) * 1000.0

        answers = result.get("answers", {})
        operation_answer = answers.get("operation")
        if not isinstance(operation_answer, Mapping):
            raise BrowserDecisionError("model response is missing operation")
        operation = operation_answer.get("choice")
        if operation not in OPERATIONS:
            raise BrowserDecisionError(f"unsupported operation: {operation!r}")

        operation_confidence = self._confidence(operation_answer)
        confidence = operation_confidence
        target_confidence = None
        target_ref = None
        target_question = {"CLICK": "click_target", "TYPE_TEXT": "type_text_target"}.get(operation)
        if target_question is not None:
            target_answer = answers.get(target_question)
            if not isinstance(target_answer, Mapping):
                raise BrowserDecisionError(f"model response is missing {target_question}")
            choice = str(target_answer.get("choice"))
            target_ref = ref_by_choice.get(target_question, {}).get(choice)
            if target_ref is None:
                raise BrowserDecisionError(f"unknown target {choice!r} for {target_question}")
            target_confidence = self._confidence(target_answer)
            confidence = min(confidence, target_confidence)

        return BrowserDecision(
            operation=operation,
            target_ref=target_ref,
            text=request.typed_text if operation == "TYPE_TEXT" else None,
            confidence=confidence,
            operation_confidence=operation_confidence,
            target_confidence=target_confidence,
            usage=result.get("usage", {"input_tokens": 0, "output_tokens": 0}),
            latency_ms=latency_ms,
        )

    @staticmethod
    def _confidence(answer: Mapping[str, Any]) -> float:
        try:
            return float(answer["confidence"])
        except (KeyError, TypeError, ValueError) as exc:
            raise BrowserDecisionError("model answer is missing a valid confidence") from exc

    @staticmethod
    def _questions(request: BrowserDecisionRequest) -> tuple[dict[str, Any], dict[str, dict[str, str]]]:
        rules = [
            "Choose exactly one next operation that advances the user's goal.",
            "Return DONE only when the goal is already satisfied.",
            "Return BLOCKED when no safe visible action can advance the goal.",
        ]
        questions: dict[str, Any] = {
            "operation": {
                "type": "choice",
                "instructions": {"goal": request.goal, "rules": rules},
                "criteria": {operation: operation.replace("_", " ").title() for operation in OPERATIONS},
            }
        }
        ref_by_choice: dict[str, dict[str, str]] = {}
        safe_elements = [element for element in request.elements if not element.disabled and not element.password]

        for question_id, roles, operation in (
            ("click_target", CLICK_ROLES, "CLICK"),
            ("type_text_target", TYPE_ROLES, "TYPE_TEXT"),
        ):
            criteria: dict[str, str] = {}
            refs: dict[str, str] = {}
            for index, element in enumerate(request.elements, start=1):
                if element not in safe_elements or element.role.lower() not in roles:
                    continue
                key = str(index)
                value = f" = {element.value}" if element.value else ""
                criteria[key] = f"[{key}] {element.name} ({element.role}){value}"
                refs[key] = element.ref
            if criteria:
                questions[question_id] = {
                    "type": "choice",
                    "instructions": {
                        "goal": request.goal,
                        "operation": operation,
                        "rules": rules + ["Choose only a visible candidate from this list."],
                    },
                    "criteria": criteria,
                }
                ref_by_choice[question_id] = refs

        return questions, ref_by_choice
