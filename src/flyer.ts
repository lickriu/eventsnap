import { parse } from 'chrono-node'

export type Draft = { title: string; location: string; date: string; start: string; end: string }
export type Saved = Omit<Draft, 'date'> & { id: string }
export const blank: Draft = { title: '', location: '', date: '', start: '', end: '' }

function pad(n: number) {
  return String(n).padStart(2, '0')
}

function clock(hour: number, minute: number) {
  return pad(hour % 24) + ':' + pad(minute)
}

export function readFlyer(input: string, now = new Date()): Draft {
  const text = input.replace(/[–—]/g, '-').trim()
  const matches = parse(text, now, { forwardDate: true })
  // A divider or a line break on a poster can split the date from its time range.
  const day = matches.find(({ start }) => start.isCertain('day') || start.isCertain('weekday'))
  const slot = matches.find(({ start }) => start.isCertain('hour'))
  const value = { ...blank }
  if (day) {
    const d = day.start.date()
    value.date = [d.getFullYear(), pad(d.getMonth() + 1), pad(d.getDate())].join('-')
  }
  if (slot) {
    const start = slot.start.date()
    value.start = clock(start.getHours(), start.getMinutes())
    const end = slot.end?.date()
    value.end = end
      ? clock(end.getHours(), end.getMinutes())
      : clock(start.getHours() + 1, start.getMinutes())
  }

  let rest = text
  for (const match of matches.reverse()) {
    if (match === day || match === slot) {
      rest = rest.slice(0, match.index) + '\n' + rest.slice(match.index + match.text.length)
    }
  }
  const lines = rest
    .split(/[\n|•]/)
    .map((line) => line.replace(/^\s*(date|time|when)\s*:\s*/i, '').replace(/^[\s,.\-]+|[\s,.\-]+$/g, ''))
    .filter((line) => /[\p{L}\d]/u.test(line) && !/^(at|on|from|to)$/i.test(line))
  const label = /^(?:(?:venue|where|location)\s*[:\-]\s*|at\s+|@\s*|📍\s*)/i
  const tagged = lines.find((line) => label.test(line))
  value.title = (lines.find((line) => line !== tagged) ?? '').replace(/^title:\s*/i, '').slice(0, 200)
  const venue =
    tagged ??
    lines
      .slice(1)
      .find((line) =>
        /\b(hall|center|centre|cafe|park|plaza|room|street|ave|ave\.|road|auditorium|theater|court|library|terrace|studio|gallery|building|theatre)\b/i.test(
          line,
        ),
      ) ??
    (lines.length === 2 ? lines[1] : '')
  value.location = venue.replace(label, '').slice(0, 300)
  return value
}

export function eventPayload(draft: Draft) {
  const start = new Date(draft.date + 'T' + draft.start)
  const end = new Date(draft.date + 'T' + draft.end)
  if (end < start) end.setDate(end.getDate() + 1)
  return {
    title: draft.title.trim(),
    location: draft.location.trim(),
    start: start.toISOString(),
    end: end.toISOString(),
  }
}

export function calendarLinks(event: Saved) {
  const { title, location, start, end } = event
  const compact = (date: string) => new Date(date).toISOString().slice(0, 19).replace(/[-:]/g, '') + 'Z'
  const google = new URLSearchParams({
    action: 'TEMPLATE',
    text: title,
    location,
    dates: compact(start) + '/' + compact(end),
  })
  const outlook = new URLSearchParams({
    subject: title,
    location,
    startdt: start,
    enddt: end,
    path: '/calendar/action/compose',
    rru: 'addevent',
  })
  return {
    google: 'https://calendar.google.com/calendar/render?' + google,
    outlook: 'https://outlook.live.com/calendar/0/deeplink/compose?' + outlook,
    apple: '/api/events/' + event.id + '.ics',
  }
}
