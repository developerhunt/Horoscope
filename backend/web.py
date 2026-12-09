"""Serve the built UI and the calculation API from one origin."""
from pathlib import Path

from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from backend.main import app as chart_api

dist = Path(__file__).resolve().parents[1] / "dist"
app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)


@app.get("/")
def home():
    return FileResponse(dist / "index.html")


app.mount("/assets", StaticFiles(directory=dist / "assets"), name="assets")


@app.get("/sw.js")
@app.get("/manifest.webmanifest")
@app.get("/registerSW.js")
@app.get("/workbox-{digest}.js")
def pwa_asset(request: Request):
    filename = request.url.path.rsplit("/", 1)[-1]
    path = dist / filename
    if not path.is_file():
        raise HTTPException(404)
    return FileResponse(path)


app.mount("/", chart_api)
