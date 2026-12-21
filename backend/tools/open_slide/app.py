"""Standalone ASGI entry; does not import the host database or agent."""
from fastapi import FastAPI
from .api import create_router

app = FastAPI(title="Open Slide HTML", version="1.0.0")
app.include_router(create_router())

@app.get('/health')
def health():
    return {'status': 'ok', 'module': 'open-slide-html', 'nativeEditor': True}
