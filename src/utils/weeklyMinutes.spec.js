/**
 * SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: MIT
 */

import { describe, expect, it } from 'vitest'
import { getWeeklyMinutes } from './weeklyMinutes.js'

/**
 * @param {string} time Local time as HH:MM
 */
function at(time) {
	const [hours, minutes] = time.split(':').map(Number)
	const date = new Date()
	date.setHours(hours, minutes, 0, 0)
	return date
}

/**
 * @param {...string} ranges Slots as HH:MM-HH:MM
 */
function day(...ranges) {
	return {
		slots: ranges.map((range) => {
			const [start, end] = range.split('-')
			return { start: at(start), end: at(end) }
		}),
	}
}

describe('getWeeklyMinutes', () => {
	it('sums all slots of all days', () => {
		expect(getWeeklyMinutes([
			day('08:00-12:00', '13:30-17:00'),
			day('08:00-12:00'),
			day(),
		])).toBe(7.5 * 60 + 4 * 60)
	})

	it('counts overlapping slots once', () => {
		expect(getWeeklyMinutes([day('09:00-12:00', '11:00-13:00', '09:30-10:00')])).toBe(4 * 60)
	})

	it('ignores slots that end before they start', () => {
		expect(getWeeklyMinutes([day('17:00-09:00', '10:00-11:00')])).toBe(60)
	})
})
