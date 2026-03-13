from pathlib import Path

from fastapi import FastAPI, UploadFile
from fastapi.staticfiles import StaticFiles

from .events import router
from .scan import engine, scan

app = FastAPI(title="EventSnap")
app.include_router(router)


@app.get("/api/scanner")
def scanner():
    return {"engine": engine()}


@app.post("/api/scan")
def read_photo(image: UploadFile):
    return scan(image)


dist = Path(__file__).resolve().parents[1] / "dist"
if dist.is_dir():
    app.mount("/", StaticFiles(directory=dist, html=True))
