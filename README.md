# EventSnap

Turn a flyer into a calendar event. Drop in a photo or paste the text, check the date and venue, then save it. Times use your browser’s time zone.

## Run locally

I use Python 3.12 and Node 24.

```sh
python3.12 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
npm ci
npm run build
uvicorn server.main:app --no-access-log
```

Open http://127.0.0.1:8000. For frontend changes, run `npm run dev` in another terminal and open the address Vite prints.

## Photo scanning

On macOS the default is Apple Vision. Elsewhere you can paste text without setting anything up.

To use Google Cloud Vision, enable the Vision API in your Google Cloud project and set up Application Default Credentials. For local development, run `gcloud auth application-default login`, then start the server with:

```sh
EVENTSNAP_OCR=google uvicorn server.main:app --no-access-log
```

That sends uploaded photos to Google and can incur charges. Keep credentials outside the repo. Set `EVENTSNAP_OCR=manual` for text only.

## Calendars

Saved events live in SQLite under `data/`. A browser cookie identifies your calendar. Clearing it loses access.

Download an .ics file for Apple Calendar, or use the Google and Outlook links. For ongoing updates, subscribe to the private feed in Saved. Anyone with that URL can read the calendar. Keep it out of logs. Cloud calendars need a reachable HTTPS address to fetch it.

This is a personal app. Add access controls and upload limits at the proxy before hosting it publicly.

## Tests

```sh
npm test
python -m unittest discover -s tests
```
