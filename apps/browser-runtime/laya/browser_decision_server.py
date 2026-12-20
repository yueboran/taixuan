"""Loopback HTTP service for the resident Laya browser decision model."""

from __future__ import annotations

from contextlib import asynccontextmanager
import logging
import os
from pathlib import Path
from typing import Any

from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, ConfigDict, Field, model_validator

from browser_model import (
    OPERATIONS,
    BrowserDecisionModel,
    BrowserDecisionRequest,
    BrowserElement,
)


LOGGER = logging.getLogger(__name__)
DEFAULT_MODEL_NAME = "cklxx/laya-browser:v19s"


class ElementPayload(BaseModel):
    model_config = ConfigDict(extra="forbid")

    ref: str = Field(min_length=1, max_length=200)
    role: str = Field(min_length=1, max_length=80)
    name: str = Field(default="", max_length=500)
    value: str | None = Field(default=None, max_length=1000)
    disabled: bool = False
    password: bool = False

    @model_validator(mode="after")
    def reject_passwords(self):
        if self.password or "password" in self.role.lower():
            raise ValueError("password elements are not accepted")
        return self


class DecisionPayload(BaseModel):
    model_config = ConfigDict(extra="forbid")

    goal: str = Field(min_length=1, max_length=4000)
    url: str = Field(max_length=4000)
    title: str = Field(default="", max_length=1000)
    page_text: str = Field(default="", max_length=20_000)
    history: list[str] = Field(default_factory=list, max_length=30)
    typed_text: str | None = Field(default=None, max_length=4000)
    elements: list[ElementPayload] = Field(default_factory=list, max_length=60)

    def to_request(self) -> BrowserDecisionRequest:
        return BrowserDecisionRequest(
            goal=self.goal,
            url=self.url,
            title=self.title,
            page_text=self.page_text,
            history=self.history,
            typed_text=self.typed_text,
            elements=[BrowserElement(**element.model_dump()) for element in self.elements],
        )


def create_app(
    model: BrowserDecisionModel | Any | None = None,
    *,
    model_name: str = DEFAULT_MODEL_NAME,
    device: str | None = None,
) -> FastAPI:
    selected_device = device or os.environ.get("LAYA_BROWSER_DEVICE", "cpu")

    @asynccontextmanager
    async def lifespan(application: FastAPI):
        application.state.model = model
        application.state.load_error = None
        if application.state.model is None:
            checkpoint = os.environ.get("LAYA_BROWSER_MODEL_PATH", "models/laya-browser/v19s")
            checkpoint_path = Path(checkpoint)
            if not checkpoint_path.is_absolute():
                checkpoint_path = Path(__file__).resolve().parents[1] / checkpoint_path
            try:
                application.state.model = BrowserDecisionModel.from_checkpoint(
                    checkpoint_path, device=selected_device
                )
            except Exception as exc:  # pragma: no cover - exercised by real service startup
                application.state.load_error = type(exc).__name__
                LOGGER.error("Browser decision model failed to load (%s)", type(exc).__name__)
        yield
        application.state.model = None

    application = FastAPI(title="Laya Browser Decision Service", lifespan=lifespan)

    @application.get("/health")
    def health():
        ready = application.state.model is not None
        return {
            "status": "ok" if ready else "unavailable",
            "ready": ready,
            "model": model_name,
            "device": selected_device,
        }

    @application.post("/v1/browser/decide")
    def decide(payload: DecisionPayload):
        resident_model = application.state.model
        if resident_model is None:
            raise HTTPException(status_code=503, detail="Browser decision model unavailable")
        try:
            decision = resident_model.decide(payload.to_request())
            if decision.operation not in OPERATIONS:
                raise ValueError("invalid model operation")
            return {
                "model": model_name,
                "device": selected_device,
                "operation": decision.operation,
                "target_ref": decision.target_ref,
                "text": decision.text,
                "operation_confidence": decision.operation_confidence,
                "target_confidence": decision.target_confidence,
                "confidence": decision.confidence,
                "latency_ms": decision.latency_ms,
                "usage": decision.usage,
            }
        except HTTPException:
            raise
        except Exception as exc:
            LOGGER.error("Browser decision failed (%s)", type(exc).__name__)
            raise HTTPException(
                status_code=503, detail="Browser decision model unavailable"
            ) from None

    return application


app = create_app()
