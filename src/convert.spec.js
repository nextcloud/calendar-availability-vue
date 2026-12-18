/**
 * SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: MIT
 */

import ICAL from 'ical.js'
import { describe, expect, it } from 'vitest'
import { slotsToVavailability, vavailabilityToSlots } from './convert.js'

const vavailability = `BEGIN:VCALENDAR
PRODID:Nextcloud DAV app
BEGIN:VTIMEZONE
TZID:Europe/Berlin
END:VTIMEZONE
BEGIN:VAVAILABILITY
BEGIN:AVAILABLE
DTSTART;TZID=Europe/Berlin:20260105T080000
DTEND;TZID=Europe/Berlin:20260105T120000
UID:morning
RRULE:FREQ=WEEKLY;BYDAY=MO,TU
END:AVAILABLE
BEGIN:AVAILABLE
DTSTART;TZID=Europe/Berlin:20260105T133000
DTEND;TZID=Europe/Berlin:20260105T170000
UID:afternoon
RRULE:FREQ=WEEKLY;BYDAY=MO
END:AVAILABLE
BEGIN:AVAILABLE
DTSTART;TZID=Europe/Berlin:20260105T090000
DTEND;TZID=Europe/Berlin:20260105T100000
UID:daily
RRULE:FREQ=DAILY;BYDAY=WE
END:AVAILABLE
END:VAVAILABILITY
END:VCALENDAR`

/**
 * @param {number} hours hour of the day
 * @param {number} minutes minutes
 * @return {number} unix timestamp of that time today
 */
function today(hours, minutes = 0) {
	const date = new Date()
	date.setHours(hours, minutes, 0, 0)
	return date.getTime() / 1000
}

/**
 * @param {string} ics the serialized calendar
 * @return {ICAL.Component[]} its AVAILABLE components
 */
function availableComponents(ics) {
	return new ICAL.Component(ICAL.parse(ics))
		.getFirstSubcomponent('vavailability')
		.getAllSubcomponents('available')
}

describe('vavailabilityToSlots', () => {
	it('spreads each weekly AVAILABLE over its days, keeping wall-clock times', () => {
		const { slots, timezoneId } = vavailabilityToSlots(vavailability)

		expect(timezoneId).toBe('Europe/Berlin')
		expect(slots.MO).toEqual([
			{ start: today(8), end: today(12) },
			{ start: today(13, 30), end: today(17) },
		])
		expect(slots.TU).toEqual([{ start: today(8), end: today(12) }])
	})

	it('skips rules that are not weekly', () => {
		const { slots } = vavailabilityToSlots(vavailability)

		expect(slots.WE).toEqual([])
	})

	it('skips a one-off AVAILABLE without a rule and keeps the weekly ones', () => {
		const oneOff = `BEGIN:AVAILABLE
DTSTART;TZID=Europe/Berlin:20260107T100000
DTEND;TZID=Europe/Berlin:20260107T110000
UID:once
END:AVAILABLE
END:VAVAILABILITY`
		const { slots } = vavailabilityToSlots(vavailability.replace('END:VAVAILABILITY', oneOff))

		expect(Object.values(slots).flat()).not.toContainEqual({ start: today(10), end: today(11) })
		expect(slots.TU).toEqual([{ start: today(8), end: today(12) }])
	})
})

describe('slotsToVavailability', () => {
	it('writes one AVAILABLE per distinct time range, listing each day once', () => {
		const ics = slotsToVavailability([
			{ day: 'MO', start: today(8), end: today(12) },
			{ day: 'TU', start: today(8), end: today(12) },
			{ day: 'TU', start: today(8), end: today(12) },
			{ day: 'MO', start: today(13), end: today(17) },
		], 'Europe/Berlin')

		const ranges = availableComponents(ics).map((comp) => ({
			start: comp.getFirstPropertyValue('dtstart').toString(),
			tzid: comp.getFirstProperty('dtstart').getParameter('tzid'),
			end: comp.getFirstPropertyValue('dtend').toString(),
		}))
		expect(ranges).toEqual([
			{ start: expect.stringMatching(/T08:00:00$/), tzid: 'Europe/Berlin', end: expect.stringMatching(/T12:00:00$/) },
			{ start: expect.stringMatching(/T13:00:00$/), tzid: 'Europe/Berlin', end: expect.stringMatching(/T17:00:00$/) },
		])
		// ical.js drops repeated days when parsing, so read the written text
		expect(ics.match(/^RRULE:FREQ=WEEKLY[^\r\n]*/gm)).toEqual([
			'RRULE:FREQ=WEEKLY;BYDAY=MO,TU',
			'RRULE:FREQ=WEEKLY;BYDAY=MO',
		])
	})

	it.each([
		['Europe/Berlin', true],
		['Not/A_Zone', false],
	])('stores the %s time zone (full definition: %s)', (timezoneId, hasRules) => {
		const ics = slotsToVavailability([{ day: 'MO', start: today(8), end: today(12) }], timezoneId)

		const timezone = new ICAL.Component(ICAL.parse(ics)).getFirstSubcomponent('vtimezone')
		expect(timezone.getFirstPropertyValue('tzid')).toBe(timezoneId)
		expect(timezone.getAllSubcomponents().length > 0).toBe(hasRules)
	})
})
