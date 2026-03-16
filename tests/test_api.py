import io
import os
import tempfile
import unittest
from concurrent.futures import ThreadPoolExecutor
from unittest.mock import patch

from fastapi.testclient import TestClient
from icalendar import Calendar
from PIL import Image

from server.main import app


class CalendarTest(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        env = patch.dict(os.environ, EVENTSNAP_DB=tmp.name + "/db.sqlite")
        env.start()
        self.addCleanup(env.stop)
        self.user = TestClient(app)
        self.draft = dict(title="Jazz, tea & cake", location="Café; Main Street",
                          start="2027-01-20T17:00:00-08:00", end="2027-01-20T18:00:00-08:00")

    def test_calendar(self):
        data = self.user.get("/api/events").json()
        self.assertEqual(data["items"], [])
        created = self.user.post("/api/events", json=self.draft)
        self.assertEqual(created.status_code, 201, created.text)
        uid = created.json()["id"]
        path = "/api/events/" + uid
        other = TestClient(app)
        self.assertEqual(other.get("/api/events").json()["items"], [])
        self.assertEqual(other.delete(path).status_code, 404)
        self.assertEqual(other.get(path + ".ics").status_code, 404)
        self.assertEqual(self.user.get("/api/events").json()["items"], [created.json()])
        shared = other.get(data["feed"]).content
        self.assertEqual(shared, self.user.get(path + ".ics").content)
        item = Calendar.from_ical(shared).walk("VEVENT")[0]
        self.assertEqual(str(item["summary"]), self.draft["title"])
        self.assertEqual(str(item["location"]), self.draft["location"])
        self.assertEqual(item.decoded("dtstart").isoformat(), "2027-01-21T01:00:00+00:00")
        self.assertEqual(self.user.delete(path).status_code, 204)
        self.assertNotIn(b"VEVENT", other.get(data["feed"]).content)

    def test_parallel_saves(self):
        self.user.get("/api/events")
        with ThreadPoolExecutor(max_workers=6) as workers:
            replies = list(workers.map(lambda _: self.user.post("/api/events", json=self.draft), range(12)))
        self.assertTrue(all(reply.status_code == 201 for reply in replies))
        self.assertEqual(len(self.user.get("/api/events").json()["items"]), 12)

    def test_invalid_dates(self):
        for end in ["2027-01-20T17:00:00-08:00", "2027-01-20T20:00:00"]:
            self.assertEqual(self.user.post("/api/events", json={**self.draft, "end": end}).status_code, 422)

    @patch.dict(os.environ, EVENTSNAP_OCR="google")
    @patch("server.scan.google_text", return_value="Outdoor concert")
    def test_photo(self, read):
        scan = lambda data: self.user.post("/api/scan", files={"image": ("flyer.jpg", data)})
        self.assertEqual(scan(b"broken").status_code, 422)
        read.assert_not_called()
        image = io.BytesIO()
        Image.new("RGB", (40, 20)).save(image, "PNG")
        self.assertEqual(scan(image.getvalue()).json()["text"], "Outdoor concert")
        read.assert_called_once()
