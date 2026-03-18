import { useEffect, useRef, useState, type FormEvent } from 'react'
import { ArrowRight, CalendarDays, Clock3, FileText, Image, LoaderCircle, Upload, X } from 'lucide-react'
import { blank, readFlyer, eventPayload, type Draft, type Saved } from './flyer'
import { request } from './api'

function Poster() {
  return (
    <svg className="poster" viewBox="0 0 190 136" fill="none" aria-hidden="true">
      <g transform="rotate(13 108 70)">
        <rect x="75" y="19" width="83" height="103" rx="5" fill="#ffbb69" stroke="#fff" strokeWidth="3" />
        <circle cx="124" cy="54" r="20" stroke="#fff0c1" strokeWidth="6" />
        <path d="M90 90H146M90 97H135M90 105H137" stroke="#5e3526" strokeWidth="3" />
      </g>
      <g transform="rotate(-10 78 69)">
        <rect x="39" y="11" width="86" height="112" rx="5" fill="#3353db" stroke="#fff" strokeWidth="3" />
        <text x="47" y="30" fontFamily="sans-serif" fontSize="12" fontWeight="900" fill="white">
          NIGHT JAZZ
        </text>
        <circle cx="82" cy="67" r="27" fill="#14265f" />
        <circle cx="82" cy="67" r="21" stroke="#3c5197" />
        <circle cx="82" cy="67" r="16" stroke="#3c5197" />
        <circle cx="82" cy="67" r="10" fill="#ff845f" />
        <circle cx="82" cy="67" r="2.5" fill="#fff" />
        <path d="M104 41v14M97 48h14M55 81v12M49 87h12" stroke="#ffdc7e" strokeWidth="2.5" />
        <path d="M49 103h64M49 110h41" stroke="white" strokeWidth="3" />
      </g>
      <path
        d="M13 51V28q0-6 6-6h18M153 22h18q6 0 6 6v23M13 85v23q0 6 6 6h18M153 114h18q6 0 6-6V85"
        stroke="#4263ea"
        strokeWidth="3"
        strokeLinecap="round"
      />
    </svg>
  )
}

function Source({
  engine,
  fill,
  busy,
  setBusy,
}: {
  engine: string
  fill: (draft: Draft) => void
  busy: boolean
  setBusy: (value: boolean) => void
}) {
  const input = useRef<HTMLInputElement>(null)
  const [mode, setMode] = useState<'text' | 'photo' | null>(null)
  const [photo, setPhoto] = useState('')
  const [text, setText] = useState('')
  const [error, setError] = useState('')
  const [drag, setDrag] = useState(false)
  const isText = mode ? mode === 'text' : engine === 'manual'
  useEffect(
    () => () => {
      if (photo) URL.revokeObjectURL(photo)
    },
    [photo],
  )

  function fromText(value: string) {
    setText(value)
    fill(readFlyer(value))
  }

  async function scan(file?: File) {
    if (!file || busy) return
    if (file.size > 10 * 1024 ** 2) return setError('Choose a photo up to 10 MB.')
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type))
      return setError('Choose a JPG, PNG or WebP.')
    setError('')
    setBusy(true)
    setPhoto(URL.createObjectURL(file))
    const body = new FormData()
    body.append('image', file)
    try {
      const result = await request('scan', { method: 'POST', body })
      fromText(result.text)
    } catch (e) {
      setError((e as Error).message)
      setPhoto('')
    } finally {
      setBusy(false)
    }
  }

  function sample() {
    const d = new Date()
    d.setDate(d.getDate() + 7)
    setMode('text')
    setError('')
    setPhoto('')
    fromText(
      [
        'Night Jazz',
        d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }),
        '7:00 PM – 9:00 PM',
        'Venue: The Terrace',
      ].join('\n'),
    )
  }

  return (
    <section className="source">
      <div className="row">
        <h2>Flyer</h2>
        {engine !== 'manual' && (
          <button
            type="button"
            className="link"
            disabled={busy}
            onClick={() => {
              setMode(isText ? 'photo' : 'text')
              setError('')
            }}
          >
            {isText ? (
              <>
                <Image /> Use photo
              </>
            ) : (
              <>
                <FileText /> Paste text
              </>
            )}
          </button>
        )}
      </div>
      <input
        ref={input}
        type="file"
        hidden
        accept="image/jpeg,image/png,image/webp"
        onChange={(e) => {
          scan(e.target.files?.[0])
          e.target.value = ''
        }}
      />
      {isText ? (
        <textarea
          value={text}
          disabled={busy}
          aria-label="Flyer text"
          maxLength={12000}
          placeholder={'Paste the event title, date, time and venue here.'}
          onChange={(e) => {
            setPhoto('')
            fromText(e.target.value)
          }}
        />
      ) : (
        <div
          className={'drop' + (drag ? ' dragging' : '')}
          onDragOver={(e) => {
            e.preventDefault()
            setDrag(true)
          }}
          onDragLeave={() => setDrag(false)}
          onDrop={(e) => {
            e.preventDefault()
            setDrag(false)
            scan(e.dataTransfer.files[0])
          }}
        >
          {photo ? (
            <>
              <img src={photo} alt="Selected flyer" />
              {busy ? (
                <span className="reading" role="status">
                  <LoaderCircle className="spinner" /> Reading flyer…
                </span>
              ) : (
                <button
                  className="remove"
                  aria-label="Remove flyer"
                  onClick={() => {
                    setPhoto('')
                    fromText('')
                  }}
                >
                  <X />
                </button>
              )}
            </>
          ) : (
            <>
              <Poster />
              <h3>Drop a flyer here</h3>
              <p>JPG, PNG or WebP · Up to 10 MB</p>
              <button type="button" className="outline" onClick={() => input.current?.click()}>
                <Upload /> Choose photo
              </button>
            </>
          )}
        </div>
      )}
      {error ? (
        <p role="alert">{error}</p>
      ) : (
        <div className="foot">
          <span>
            {isText
              ? 'Edit the text to refill the form.'
              : engine === 'google'
                ? 'Photos go to Google Cloud Vision.'
                : 'Scanned on this Mac.'}
          </span>
          {!photo && !text && (
            <button className="link" onClick={sample}>
              Try a sample <ArrowRight />
            </button>
          )}
          {photo && !isText && !busy && (
            <button className="link" onClick={() => input.current?.click()}>
              Replace photo
            </button>
          )}
        </div>
      )}
    </section>
  )
}

export function Editor({ save, engine }: { save: (item: Saved) => void; engine: string }) {
  const [draft, setDraft] = useState(blank)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const zone = Intl.DateTimeFormat('en-US', { timeZoneName: 'short' })
    .formatToParts(draft.date ? new Date(draft.date + 'T12:00') : new Date())
    .find((part) => part.type === 'timeZoneName')?.value
  const overnight = draft.end && draft.end < draft.start
  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!draft.title.trim()) return setError('Give this event a title.')
    if (draft.start === draft.end) return setError('Choose a different end time.')
    setSaving(true)
    try {
      save(
        await request('events', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(eventPayload(draft)),
        }),
      )
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setSaving(false)
    }
  }
  function field(name: keyof Draft, label: string, type: string, placeholder?: string) {
    return (
      <label>
        {label}
        <input
          type={type}
          required={name !== 'location'}
          placeholder={placeholder}
          maxLength={name === 'title' ? 200 : 300}
          value={draft[name]}
          onChange={(e) => {
            setDraft({ ...draft, [name]: e.target.value })
            setError('')
          }}
        />
      </label>
    )
  }
  return (
    <>
      <div className="intro">
        <h1>Flyer to calendar</h1>
        <p>
          {engine === 'manual'
            ? 'Paste the flyer text and check the details before saving.'
            : 'Add a photo or paste the text, then check the details before saving.'}
        </p>
      </div>
      <div className="panel editor">
        <Source
          engine={engine}
          busy={busy || saving}
          setBusy={setBusy}
          fill={(value) => {
            setDraft(value)
            setError('')
          }}
        />
        <form onSubmit={submit}>
          <div className="row">
            <h2>Event details</h2>
            <CalendarDays />
          </div>
          <fieldset disabled={busy || saving}>
            {field('title', 'Event name', 'text', 'What’s happening?')}
            {field('date', 'Date', 'date')}
            <div className="pair">
              {field('start', 'Starts', 'time')}
              {field('end', overnight ? 'Ends next day' : 'Ends', 'time')}
            </div>
            {field('location', 'Location', 'text', 'Venue or address')}
          </fieldset>
          <div className="foot">
            <span>
              <Clock3 /> Local time · {zone}
            </span>
          </div>
          {error && <p role="alert">{error}</p>}
          <button className="primary" disabled={busy || saving}>
            {saving ? 'Saving…' : 'Save event'}
            <ArrowRight />
          </button>
        </form>
      </div>
    </>
  )
}
