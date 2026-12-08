/**
 * SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: MIT
 */

import { mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import CalendarAvailability from './CalendarAvailability.vue'
import { getFirstDay } from '@nextcloud/l10n'

vi.mock('@nextcloud/l10n', async (importOriginal) => ({
	...await importOriginal(),
	getFirstDay: vi.fn(() => 1),
}))

/**
 * Unix timestamp for today at the given local time
 *
 * @param {number} hours Hours
 * @param {number} minutes Minutes
 */
function at(hours, minutes = 0) {
	const date = new Date()
	date.setHours(hours, minutes, 0, 0)
	return Math.round(date.getTime() / 1000)
}

/**
 * Local "HH:MM" of a unix timestamp
 *
 * @param {number} timestamp Unix timestamp
 */
function hhmm(timestamp) {
	const date = new Date(timestamp * 1000)
	return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
}

const l10n = {
	l10nTo: 'to',
	l10nDeleteSlot: 'Delete slot',
	l10nEmptyDay: 'No working hours set',
	l10nAddSlot: 'Add slot',
	l10nMonday: 'Monday',
	l10nTuesday: 'Tuesday',
	l10nWednesday: 'Wednesday',
	l10nThursday: 'Thursday',
	l10nFriday: 'Friday',
	l10nSaturday: 'Saturday',
	l10nSunday: 'Sunday',
}

/**
 * @param {object} slots Slots per day id
 */
function mountWith(slots) {
	return mount(CalendarAvailability, {
		props: {
			...l10n,
			slots: { MO: [], TU: [], WE: [], TH: [], FR: [], SA: [], SU: [], ...slots },
		},
	})
}

/**
 * Last emitted slots, as "HH:MM-HH:MM" strings per day id
 *
 * @param {object} wrapper Mounted component
 */
function lastEmitted(wrapper) {
	const events = wrapper.emitted('update:slots')
	const slots = events[events.length - 1][0]
	return Object.fromEntries(Object.entries(slots)
		.map(([day, daySlots]) => [day, daySlots.map(({ start, end }) => `${hhmm(start)}-${hhmm(end)}`)]))
}

describe('CalendarAvailability', () => {
	it('starts the week on the locale first day', () => {
		getFirstDay.mockReturnValueOnce(0)
		const wrapper = mountWith({})
		expect(wrapper.vm.internalSlots.map(day => day.id))
			.toEqual(['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'])
	})

	it('adds a 09:00 to 17:00 slot', async () => {
		const wrapper = mountWith({ MO: [{ start: at(8), end: at(12) }] })
		await wrapper.findAll('button[aria-label="Add slot"]')[0].trigger('click')
		expect(lastEmitted(wrapper).MO).toEqual(['08:00-12:00', '09:00-17:00'])
	})

	it('removes a slot', async () => {
		const wrapper = mountWith({ MO: [{ start: at(8), end: at(12) }, { start: at(13, 30), end: at(17) }] })
		await wrapper.findAll('button[aria-label="Delete slot"]')[0].trigger('click')
		expect(lastEmitted(wrapper).MO).toEqual(['13:30-17:00'])
	})
})
