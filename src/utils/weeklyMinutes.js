/**
 * SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: MIT
 */

/**
 * Minutes since midnight of a date, in local time
 *
 * @param {Date} date The date
 * @return {number}
 */
function minutesOfDay(date) {
	return date.getHours() * 60 + date.getMinutes()
}

/**
 * Total available minutes in a week. Overlapping slots of the same day
 * count once, slots that end before they start count as nothing.
 *
 * @param {Array<{slots: Array<{start: Date, end: Date}>}>} days The days with their slots
 * @return {number}
 */
export function getWeeklyMinutes(days) {
	return days.reduce((total, day) => {
		const ranges = day.slots
			.map((slot) => [minutesOfDay(slot.start), minutesOfDay(slot.end)])
			.filter(([start, end]) => end > start)
			.sort((a, b) => a[0] - b[0])

		let dayTotal = 0
		let coveredUntil = 0
		for (const [start, end] of ranges) {
			const from = Math.max(start, coveredUntil)
			if (end > from) {
				dayTotal += end - from
				coveredUntil = end
			}
		}
		return total + dayTotal
	}, 0)
}
