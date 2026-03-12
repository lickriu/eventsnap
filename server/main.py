from fastapi import FastAPI

from .scan import engine, scan

app = FastAPI(title="EventSnap")
app.get("/api/scanner")(lambda: {"engine": engine()})
app.post("/api/scan")(scan)
