import hashlib
import os
import secrets
import sqlite3
from contextlib import closing
from datetime import datetime, timezone
from pathlib import Path

from fastapi import APIRouter, Depends, HTTPException, Request, Response
from icalendar import Calendar, Event
from pydantic import AwareDatetime, BaseModel, ConfigDict, Field, model_validator

router = APIRouter(prefix="/api")


class Draft(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)
    title: str = Field(min_length=1, max_length=200)
    location: str = Field(default="", max_length=300)
    start: AwareDatetime
    end: AwareDatetime

    @model_validator(mode="after")
    def ordered(self):
        if self.start >= self.end:
            raise ValueError("End time must follow start time")
        return self


def database():
    path = Path(os.getenv("EVENTSNAP_DB", "data/calendar.sqlite"))
    path.parent.mkdir(exist_ok=True, parents=True)
    with closing(sqlite3.connect(path, check_same_thread=False)) as db:
        db.row_factory = sqlite3.Row
        db.execute("""CREATE TABLE IF NOT EXISTS events (
            calendar TEXT NOT NULL, id TEXT PRIMARY KEY, title TEXT, location TEXT,
            start TEXT, end TEXT, created TEXT
        )""")
        db.execute("CREATE INDEX IF NOT EXISTS lookup ON events(calendar, start)")
        yield db


def calendar_key(request: Request, response: Response) -> str:
    # Only the browser cookie allows edits. Subscriptions get its one-way digest.
    secret = request.cookies.get("eventsnap")
    if not secret:
        secret = secrets.token_urlsafe(32)
        response.set_cookie("eventsnap", secret, max_age=365 * 86400, httponly=True,
                            samesite="strict", secure=request.url.scheme == "https")
    response.headers["Cache-Control"] = "private, no-store"
    return hashlib.sha256(secret.encode()).hexdigest()


def fetch(db, key: str, event_id: str | None = None):
    query = "SELECT id, title, location, start, end, created FROM events WHERE calendar=?"
    if event_id:
        return db.execute(query + " AND id=?", (key, event_id)).fetchall()
    return db.execute(query + " ORDER BY start", (key,)).fetchall()


@router.get("/events")
def events(key: str = Depends(calendar_key), db=Depends(database)):
    return {"items": [dict(row) for row in fetch(db, key)], "feed": f"/api/feed/{key}.ics"}


@router.post("/events", status_code=201)
def add(draft: Draft, key: str = Depends(calendar_key), db=Depends(database)):
    uid = secrets.token_hex(16)
    with db:
        db.execute(
            "INSERT INTO events VALUES (?, ?, ?, ?, ?, ?, ?)",
            (key, uid, draft.title, draft.location, draft.start.astimezone(timezone.utc).isoformat(),
             draft.end.astimezone(timezone.utc).isoformat(), datetime.now(timezone.utc).isoformat()),
        )
    return dict(fetch(db, key, uid)[0])


@router.delete("/events/{uid}", status_code=204)
def remove(uid: str, key: str = Depends(calendar_key), db=Depends(database)):
    with db:
        deleted = db.execute("DELETE FROM events WHERE calendar = ? AND id = ?", (key, uid))
        if not deleted.rowcount:
            raise HTTPException(404, "Event not found.")


def export(rows, filename: str):
    calendar = Calendar()
    calendar.add("prodid", "-//EventSnap//Flyers//EN")
    calendar.add("version", "2.0")
    calendar.add("x-wr-calname", "EventSnap")
    for row in rows:
        event = Event()
        event.add("uid", row["id"] + "@eventsnap")
        event.add("dtstamp", datetime.fromisoformat(row["created"]))
        event.add("dtstart", datetime.fromisoformat(row["start"]))
        event.add("dtend", datetime.fromisoformat(row["end"]))
        event.add("summary", row["title"])
        event.add("location", row["location"])
        calendar.add_component(event)
    return Response(calendar.to_ical(), media_type="text/calendar", headers={
        "Content-Disposition": f'attachment; filename="{filename}.ics"',
        "Cache-Control": "private, no-store",
    })


@router.get("/events/{uid}.ics")
def download(uid: str, key: str = Depends(calendar_key), db=Depends(database)):
    rows = fetch(db, key, uid)
    if not rows:
        raise HTTPException(404, "Event not found.")
    return export(rows, "event")


@router.get("/feed/{key}.ics")
def feed(key: str, db=Depends(database)):
    return export(fetch(db, key), "eventsnap")
