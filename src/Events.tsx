import { useState } from 'react'
import {
  CalendarDays,
  Check,
  ChevronRight,
  Clock3,
  Copy,
  Download,
  ExternalLink,
  Link2,
  MapPin,
  Plus,
  Trash2,
} from 'lucide-react'
import { calendarLinks, type Saved } from './flyer'
import { request } from './api'

export function Events({
  events,
  feed,
  remove,
  create,
}: {
  events: Saved[]
  feed: string
  remove: (id: string) => void
  create: () => void
}) {
  const [copied, setCopied] = useState(false)
  const [confirm, ask] = useState('')
  const [error, setError] = useState('')
  const url = new URL(feed, window.location.origin).href
  async function copy() {
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
    } catch {
      setError('Select the calendar link and copy it manually.')
    }
  }
  const time = (value: string) =>
    new Date(value).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
  return (
    <>
      <div className="intro">
        <h1>Saved events</h1>
        <p>These events stay with this browser. Open one in your calendar or subscribe to all of them.</p>
      </div>
      {!events.length ? (
        <div className="panel empty">
          <CalendarDays />
          <h2>No saved events yet</h2>
          <button className="primary" onClick={create}>
            <Plus /> New event
          </button>
        </div>
      ) : (
        <>
          {events.map((item) => {
            const day = new Date(item.start)
            const endDay = new Date(item.end)
            const links = calendarLinks(item)
            return (
              <article key={item.id} className="panel">
                <div className="day">
                  <span>{day.toLocaleDateString('en-US', { month: 'short' })}</span>
                  {day.getDate()}
                </div>
                <div className="info">
                  <h2>{item.title}</h2>
                  <p>
                    <Clock3 />{' '}
                    {day.toLocaleDateString([], {
                      weekday: 'short',
                      year: 'numeric',
                      month: 'short',
                      day: 'numeric',
                    })}{' '}
                    · {time(item.start)} – {time(item.end)}
                    {day.toDateString() !== endDay.toDateString() && ' (+1 day)'}
                  </p>
                  {item.location && (
                    <p>
                      <MapPin /> {item.location}
                    </p>
                  )}
                  <div className="exports">
                    <a href={links.apple} download>
                      <Download /> Apple (.ics)
                    </a>
                    <a href={links.google} target="_blank" rel="noreferrer">
                      Google <ExternalLink />
                    </a>
                    <a href={links.outlook} target="_blank" rel="noreferrer">
                      Outlook <ExternalLink />
                    </a>
                  </div>
                  {confirm === item.id && (
                    <div className="confirm">
                      Delete from EventSnap?{' '}
                      <button className="link" onClick={() => ask('')}>
                        Cancel
                      </button>
                      <button
                        className="danger"
                        onClick={async () => {
                          try {
                            await request('events/' + item.id, { method: 'DELETE' })
                            remove(item.id)
                          } catch (e) {
                            setError((e as Error).message)
                          }
                        }}
                      >
                        Delete
                      </button>
                    </div>
                  )}
                </div>
                <button className="trash" aria-label={'Delete ' + item.title} onClick={() => ask(item.id)}>
                  <Trash2 />
                </button>
              </article>
            )
          })}
          {error && <p role="alert">{error}</p>}
          <details className="panel">
            <summary>
              <Link2 /> Subscribe to this calendar <ChevronRight />
            </summary>
            <p>
              Use this private link in your calendar’s “Subscribe from URL” option. Anyone with the link can
              read your events.
            </p>
            <p>
              Google and Outlook need a public HTTPS address. A localhost link only works on this computer.
            </p>
            <div className="row">
              <input
                aria-label="Private calendar URL"
                readOnly
                value={url}
                onFocus={(e) => e.currentTarget.select()}
              />
              <button onClick={copy} className="outline">
                {copied ? (
                  <>
                    <Check /> Copied
                  </>
                ) : (
                  <>
                    <Copy /> Copy
                  </>
                )}
              </button>
            </div>
          </details>
        </>
      )}
    </>
  )
}
