import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { CalendarDays, Camera, ScanLine } from 'lucide-react'
import { Editor } from './Editor'
import { Events } from './Events'
import type { Saved } from './flyer'
import { request } from './api'
import '@fontsource-variable/manrope'
import './style.css'

function App() {
  const [saved, setSaved] = useState(false)
  const [events, setEvents] = useState<Saved[]>([])
  const [feed, setFeed] = useState('')
  const [engine, setEngine] = useState('')
  const [failed, setFailed] = useState(false)
  const [version, reset] = useState(0)
  useEffect(() => {
    Promise.all([request('events'), request('scanner')])
      .then(([data, scanner]) => {
        setEvents(data.items)
        setFeed(data.feed)
        setEngine(scanner.engine)
      })
      .catch(() => setFailed(true))
  }, [])
  return (
    <>
      <header>
        <div className="wrap">
          <div className="brand">
            <span>
              <ScanLine />
            </span>
            EventSnap
          </div>
          <nav>
            <button aria-pressed={!saved} onClick={() => setSaved(false)}>
              <Camera /> New event
            </button>
            <button aria-pressed={saved} onClick={() => setSaved(true)}>
              <CalendarDays /> Saved <b>{events.length}</b>
            </button>
          </nav>
        </div>
      </header>
      <main className="wrap">
        {failed ? (
          <p role="alert">Couldn’t reach EventSnap. Start the API and reload this page.</p>
        ) : !engine ? (
          <p role="status">Loading…</p>
        ) : (
          <>
            <div hidden={saved}>
              <Editor
                key={version}
                engine={engine}
                save={(item) => {
                  setEvents([item, ...events])
                  reset(version + 1)
                  setSaved(true)
                  window.scrollTo(0, 0)
                }}
              />
            </div>
            {saved && (
              <Events
                feed={feed}
                events={events}
                create={() => setSaved(false)}
                remove={(id) => setEvents((list) => list.filter((e) => e.id !== id))}
              />
            )}
          </>
        )}
      </main>
    </>
  )
}

createRoot(document.getElementById('root')!).render(<App />)
