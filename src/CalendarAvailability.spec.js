/**
 * SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: MIT
 */

import { getFirstDay } from '@nextcloud/l10n'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import CalendarAvailability from './CalendarAvailability.vue'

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
		attachTo: document.body,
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

/**
 * Row of a day, by day id
 *
 * @param {object} wrapper Mounted component
 * @param {string} id Day id, e.g. MO
 */
function dayRow(wrapper, id) {
	const index = wrapper.vm.internalSlots.findIndex((day) => day.id === id)
	return wrapper.findAll('.availability__day')[index]
}

/**
 * Open the actions menu of a day and pick an entry
 *
 * @param {object} wrapper Mounted component
 * @param {string} id Day id, e.g. MO
 * @param {string} label Menu entry label
 */
async function pickAction(wrapper, id, label) {
	await dayRow(wrapper, id).find('.availability__actions button').trigger('click')
	// The popover renders asynchronously
	const entry = await vi.waitFor(() => {
		const item = [...document.querySelectorAll('[role="menuitem"]')].find((item) => item.textContent.trim() === label)
		expect(item).toBeDefined()
		return item
	})
	entry.click()
	await flushPromises()
}

enableAutoUnmount(afterEach)

describe('CalendarAvailability', () => {
	it('starts the week on the locale first day', () => {
		getFirstDay.mockReturnValueOnce(0)
		const wrapper = mountWith({})
		expect(wrapper.vm.internalSlots.map((day) => day.id))
			.toEqual(['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'])
	})

	it('adds a 09:00 to 17:00 slot', async () => {
		const wrapper = mountWith({ MO: [{ start: at(8), end: at(12) }] })
		await pickAction(wrapper, 'MO', 'Add slot')
		expect(lastEmitted(wrapper).MO).toEqual(['08:00-12:00', '09:00-17:00'])
	})

	it('removes a slot', async () => {
		const wrapper = mountWith({ MO: [{ start: at(8), end: at(12) }, { start: at(13, 30), end: at(17) }] })
		await wrapper.findAll('button[aria-label="Delete slot"]')[0].trigger('click')
		expect(lastEmitted(wrapper).MO).toEqual(['13:30-17:00'])
	})

	it('clears a day when its switch is turned off', async () => {
		const wrapper = mountWith({ MO: [{ start: at(8), end: at(12) }], TU: [{ start: at(8), end: at(12) }] })
		await dayRow(wrapper, 'MO').find('input[type="checkbox"]').trigger('click')
		expect(lastEmitted(wrapper)).toMatchObject({ MO: [], TU: ['08:00-12:00'] })
	})

	it('adds a 09:00 to 17:00 slot when a switch is turned on', async () => {
		const wrapper = mountWith({})
		await dayRow(wrapper, 'SA').find('input[type="checkbox"]').trigger('click')
		expect(lastEmitted(wrapper).SA).toEqual(['09:00-17:00'])
	})

	it('copies a day to weekdays only', async () => {
		const wrapper = mountWith({
			MO: [{ start: at(8), end: at(12) }, { start: at(13, 30), end: at(17) }],
			TU: [{ start: at(10), end: at(11) }],
			SA: [{ start: at(10), end: at(11) }],
		})
		await pickAction(wrapper, 'MO', 'Copy to weekdays')
		const week = ['08:00-12:00', '13:30-17:00']
		expect(lastEmitted(wrapper)).toEqual({ MO: week, TU: week, WE: week, TH: week, FR: week, SA: ['10:00-11:00'], SU: [] })
	})

	it('copies a day to all days', async () => {
		const wrapper = mountWith({ WE: [{ start: at(8), end: at(12) }] })
		await pickAction(wrapper, 'WE', 'Copy to all days')
		expect(new Set(Object.values(lastEmitted(wrapper)).flat())).toEqual(new Set(['08:00-12:00']))
		expect(Object.values(lastEmitted(wrapper)).every((slots) => slots.length === 1)).toBe(true)
	})

	it('does not link copied slots to the source day', async () => {
		const wrapper = mountWith({ MO: [{ start: at(8), end: at(12) }] })
		await pickAction(wrapper, 'MO', 'Copy to all days')
		await dayRow(wrapper, 'MO').find('button[aria-label="Delete slot"]').trigger('click')
		expect(lastEmitted(wrapper)).toMatchObject({ MO: [], TU: ['08:00-12:00'] })
	})

	it('shows the weekly total and follows changes', async () => {
		const wrapper = mountWith({
			MO: [{ start: at(8), end: at(12) }, { start: at(13, 30), end: at(17) }],
			WE: [{ start: at(8), end: at(12) }],
		})
		expect(wrapper.find('.availability__total').text()).toBe('You\'re available 11 hours and 30 minutes over 2 days.')
		await dayRow(wrapper, 'MO').find('input[type="checkbox"]').trigger('click')
		expect(wrapper.find('.availability__total').text()).toBe('You\'re available 4 hours over 1 day.')
	})

	it('fills Monday to Friday with the preset on an empty week', async () => {
		const wrapper = mountWith({})
		await wrapper.find('.availability__empty-week button').trigger('click')
		const week = ['08:00-12:00', '13:00-17:00']
		expect(lastEmitted(wrapper)).toEqual({ MO: week, TU: week, WE: week, TH: week, FR: week, SA: [], SU: [] })
		expect(wrapper.find('.availability__total').text()).toBe('You\'re available 40 hours over 5 days.')
	})
})
