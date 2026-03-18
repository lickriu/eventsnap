import test from 'node:test'
import assert from 'node:assert/strict'
import { readFlyer, eventPayload, calendarLinks } from '../src/flyer.ts'

const today = new Date('2026-12-23T15:00')
test('separate lines and an explicit location', () => {
  const result = readFlyer('Rooftop Jazz\nSeptember 19, 2027\n7:00 PM- 9:00 PM\nLocation: The Terrace', today)
  assert.deepEqual(result, {
    title: 'Rooftop Jazz',
    date: '2027-09-19',
    start: '19:00',
    end: '21:00',
    location: 'The Terrace',
  })
})

test('fills the next year and detects a venue after a bullet', () => {
  const result = readFlyer('Book Swap\nJanuary 8 • 10 AM – 12 PM\nSproul Plaza', today)
  assert.deepEqual(result, {
    title: 'Book Swap',
    date: '2027-01-08',
    start: '10:00',
    end: '12:00',
    location: 'Sproul Plaza',
  })
})

test('does not invent a missing date or start time', () => {
  const result = readFlyer('Coffee Club\nRoom 205', today)
  assert.equal(result.date, '')
  assert.equal(result.start, '')
})

test('midnight rollover, calendar links and escaped punctuation', () => {
  const payload = eventPayload({
    title: 'Jazz & More',
    date: '2026-12-31',
    start: '23:00',
    end: '01:00',
    location: 'The Terrace',
  })
  assert.equal(Date.parse(payload.end) - Date.parse(payload.start), 7200000)
  const links = calendarLinks({ ...payload, id: '1234' })
  assert.equal(new URL(links.google).searchParams.get('text'), 'Jazz & More')
  assert.equal(new URL(links.outlook).searchParams.get('startdt'), payload.start)
  assert.equal(links.apple, '/api/events/1234.ics')
})
