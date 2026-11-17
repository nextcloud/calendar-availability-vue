<!--
  - SPDX-FileCopyrightText: 2021 Nextcloud GmbH and Nextcloud contributors
  - SPDX-License-Identifier: MIT
-->
<template>
	<div class="availability">
		<NcNoteCard v-if="isEmpty" class="availability__empty-week" type="info">
			<p>{{ l10nEmptyWeek }}</p>
			<NcButton :disabled="loading" @click="applyPreset">
				{{ l10nApplyPreset }}
			</NcButton>
		</NcNoteCard>
		<NcNoteCard
			v-else-if="weeklyMinutes > 0"
			class="availability__total"
			type="info"
			:text="l10nWeeklyTotal(Math.floor(weeklyMinutes / 60), weeklyMinutes % 60, workingDays)" />
		<ul class="availability__days" :aria-label="l10nWeekDayListLabel">
			<li
				v-for="day in internalSlots"
				:key="`day-${day.id}`"
				class="availability__day"
				:class="{ 'availability__day--off': day.slots.length === 0 }">
				<NcCheckboxRadioSwitch
					:modelValue="day.slots.length > 0"
					type="switch"
					class="availability__toggle"
					:disabled="loading"
					@update:modelValue="toggleDay(day, $event)">
					{{ day.displayName }}
				</NcCheckboxRadioSwitch>

				<div class="availability__slots">
					<div
						v-for="(slot, idx) in day.slots"
						:key="`slot-${day.id}-${idx}`"
						class="availability__slot">
						<NcDateTimePickerNative
							:id="`start-${day.id}-${idx}`"
							v-model="slot.start"
							type="time"
							:label="l10nStartPickerLabel?.(day.displayName)"
							:hideLabel="true"
							class="availability__time"
							@change="onChangeSlots" />
						<span class="availability__to">
							{{ l10nTo }}
						</span>
						<NcDateTimePickerNative
							:id="`end-${day.id}-${idx}`"
							v-model="slot.end"
							type="time"
							:label="l10nEndPickerLabel?.(day.displayName)"
							:hideLabel="true"
							class="availability__time"
							@change="onChangeSlots" />
						<NcButton
							variant="tertiary"
							:aria-label="l10nDeleteSlot"
							:title="l10nDeleteSlot"
							@click="removeSlot(day, idx)">
							<template #icon>
								<IconDelete :size="20" />
							</template>
						</NcButton>
					</div>
					<span v-if="day.slots.length === 0" class="availability__empty">
						{{ l10nEmptyDay }}
					</span>
				</div>

				<NcActions
					v-if="day.slots.length > 0"
					class="availability__actions"
					:aria-label="l10nDayActions(day.displayName)"
					:disabled="loading">
					<NcActionButton closeAfterClick @click="addSlot(day)">
						<template #icon>
							<IconAdd :size="20" />
						</template>
						{{ l10nAddSlot }}
					</NcActionButton>
					<NcActionSeparator />
					<NcActionButton closeAfterClick @click="copySlots(day, weekdayIds)">
						<template #icon>
							<IconCopy :size="20" />
						</template>
						{{ l10nCopyToWeekdays }}
					</NcActionButton>
					<NcActionButton closeAfterClick @click="copySlots(day, allDayIds)">
						<template #icon>
							<IconCopy :size="20" />
						</template>
						{{ l10nCopyToAllDays }}
					</NcActionButton>
				</NcActions>
			</li>
		</ul>
	</div>
</template>

<script>
import { getFirstDay } from '@nextcloud/l10n'
import NcActionButton from '@nextcloud/vue/components/NcActionButton'
import NcActions from '@nextcloud/vue/components/NcActions'
import NcActionSeparator from '@nextcloud/vue/components/NcActionSeparator'
import NcButton from '@nextcloud/vue/components/NcButton'
import NcCheckboxRadioSwitch from '@nextcloud/vue/components/NcCheckboxRadioSwitch'
import NcDateTimePickerNative from '@nextcloud/vue/components/NcDateTimePickerNative'
import NcNoteCard from '@nextcloud/vue/components/NcNoteCard'
import IconCopy from 'vue-material-design-icons/ContentCopy.vue'
import IconAdd from 'vue-material-design-icons/Plus.vue'
import IconDelete from 'vue-material-design-icons/TrashCanOutline.vue'
import { getWeeklyMinutes } from './utils/weeklyMinutes.js'

export default {
	name: 'CalendarAvailability',
	components: {
		NcActionButton,
		NcActions,
		NcActionSeparator,
		NcButton,
		NcCheckboxRadioSwitch,
		NcDateTimePickerNative,
		NcNoteCard,
		IconAdd,
		IconCopy,
		IconDelete,
	},

	props: {
		/**
		 * Availability slots per weekday (MO-SU), each a list of `{ start, end }` Unix timestamps
		 */
		slots: {
			type: Object,
			required: true,
		},

		/**
		 * Disable the controls, e.g. while the availability is being saved
		 */
		loading: {
			type: Boolean,
			default: false,
		},

		/**
		 * Translated separator between start and end time
		 */
		l10nTo: {
			type: String,
			required: true,
		},

		/**
		 * Translated label of the delete slot button
		 */
		l10nDeleteSlot: {
			type: String,
			required: true,
		},

		/**
		 * Translated text for a day without slots
		 */
		l10nEmptyDay: {
			type: String,
			required: true,
		},

		/**
		 * Translated label of the add slot action
		 */
		l10nAddSlot: {
			type: String,
			required: true,
		},

		/**
		 * Translated accessible label of the weekday list
		 */
		l10nWeekDayListLabel: {
			type: String,
			default: 'Weekdays',
		},

		/**
		 * Translated name of Monday
		 */
		l10nMonday: {
			type: String,
			required: true,
		},

		/**
		 * Translated name of Tuesday
		 */
		l10nTuesday: {
			type: String,
			required: true,
		},

		/**
		 * Translated name of Wednesday
		 */
		l10nWednesday: {
			type: String,
			required: true,
		},

		/**
		 * Translated name of Thursday
		 */
		l10nThursday: {
			type: String,
			required: true,
		},

		/**
		 * Translated name of Friday
		 */
		l10nFriday: {
			type: String,
			required: true,
		},

		/**
		 * Translated name of Saturday
		 */
		l10nSaturday: {
			type: String,
			required: true,
		},

		/**
		 * Translated name of Sunday
		 */
		l10nSunday: {
			type: String,
			required: true,
		},

		/**
		 * Returns the translated label of the start time picker for a day name
		 */
		l10nStartPickerLabel: {
			type: Function,
			default: (dayName) => `Pick a start time for ${dayName}`,
		},

		/**
		 * Returns the translated label of the end time picker for a day name
		 */
		l10nEndPickerLabel: {
			type: Function,
			default: (dayName) => `Pick a end time for ${dayName}`,
		},

		/**
		 * Returns the translated accessible label of the actions menu for a day name
		 */
		l10nDayActions: {
			type: Function,
			default: (dayName) => `Actions for ${dayName}`,
		},

		/**
		 * Translated label of the action that copies a day's slots to all weekdays
		 */
		l10nCopyToWeekdays: {
			type: String,
			default: 'Copy to weekdays',
		},

		/**
		 * Returns the translated summary of the available hours, minutes and days per week
		 */
		l10nWeeklyTotal: {
			type: Function,
			default: (hours, minutes, days) => {
				const duration = (hours === 1 ? '1 hour' : `${hours} hours`)
					+ (minutes ? ` and ${minutes} minutes` : '')
				return `You're available ${duration} over ${days === 1 ? '1 day' : `${days} days`}.`
			},
		},

		/**
		 * Translated hint shown when no day has slots
		 */
		l10nEmptyWeek: {
			type: String,
			default: 'You haven\'t set your working hours yet. Want to start from a usual week?',
		},

		/**
		 * Translated label of the button that applies the default working hours
		 */
		l10nApplyPreset: {
			type: String,
			default: 'Monday to Friday, 08:00 to 12:00 and 13:00 to 17:00',
		},

		/**
		 * Translated label of the action that copies a day's slots to all days
		 */
		l10nCopyToAllDays: {
			type: String,
			default: 'Copy to all days',
		},
	},

	emits: ['update:slots'],
	data() {
		return {
			internalSlots: this.slotsToInternalData(this.slots),
			weekdayIds: ['MO', 'TU', 'WE', 'TH', 'FR'],
			allDayIds: ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU'],
		}
	},

	computed: {
		isEmpty() {
			return this.internalSlots.every((day) => day.slots.length === 0)
		},

		weeklyMinutes() {
			return getWeeklyMinutes(this.internalSlots)
		},

		workingDays() {
			return this.internalSlots.filter((day) => getWeeklyMinutes([day]) > 0).length
		},
	},

	watch: {
		slots() {
			this.internalSlots = this.slotsToInternalData(this.slots)
		},
	},

	methods: {
		timeStampSlotsToDateObjectSlots(slots) {
			return slots.map((slot) => ({
				start: new Date(slot.start * 1000),
				end: new Date(slot.end * 1000),
			}))
		},

		slotsToInternalData() {
			const moToSa = [
				{
					id: 'MO',
					displayName: this.l10nMonday,
					slots: this.timeStampSlotsToDateObjectSlots(this.slots.MO),
				},
				{
					id: 'TU',
					displayName: this.l10nTuesday,
					slots: this.timeStampSlotsToDateObjectSlots(this.slots.TU),
				},
				{
					id: 'WE',
					displayName: this.l10nWednesday,
					slots: this.timeStampSlotsToDateObjectSlots(this.slots.WE),
				},
				{
					id: 'TH',
					displayName: this.l10nThursday,
					slots: this.timeStampSlotsToDateObjectSlots(this.slots.TH),
				},
				{
					id: 'FR',
					displayName: this.l10nFriday,
					slots: this.timeStampSlotsToDateObjectSlots(this.slots.FR),
				},
				{
					id: 'SA',
					displayName: this.l10nSaturday,
					slots: this.timeStampSlotsToDateObjectSlots(this.slots.SA),
				},
			]
			const sunday = {
				id: 'SU',
				displayName: this.l10nSunday,
				slots: this.timeStampSlotsToDateObjectSlots(this.slots.SU),
			}

			return getFirstDay() === 1 ? [...moToSa, sunday] : [sunday, ...moToSa]
		},

		internalDataToSlots() {
			const converted = {}
			this.internalSlots.forEach(({ id, slots }) => {
				converted[id] = slots.map((slot) => ({
					start: Math.round(slot.start.getTime() / 1000),
					end: Math.round(slot.end.getTime() / 1000),
				}))
			})
			return converted
		},

		addSlot(day) {
			const start = new Date()
			start.setHours(9, 0, 0, 0)
			const end = new Date()
			end.setHours(17, 0, 0, 0)

			day.slots.push({
				start,
				end,
			})

			this.onChangeSlots()
		},

		toggleDay(day, enabled) {
			if (enabled) {
				this.addSlot(day)
			} else {
				day.slots.splice(0)
				this.onChangeSlots()
			}
		},

		copySlots(source, targetIds) {
			this.internalSlots
				.filter((day) => day !== source && targetIds.includes(day.id))
				.forEach((day) => {
					day.slots = source.slots.map((slot) => ({
						start: new Date(slot.start),
						end: new Date(slot.end),
					}))
				})

			this.onChangeSlots()
		},

		applyPreset() {
			const at = (hours) => {
				const date = new Date()
				date.setHours(hours, 0, 0, 0)
				return date
			}
			this.internalSlots
				.filter((day) => this.weekdayIds.includes(day.id))
				.forEach((day) => {
					day.slots = [
						{ start: at(8), end: at(12) },
						{ start: at(13), end: at(17) },
					]
				})

			this.onChangeSlots()
		},

		removeSlot(day, idx) {
			day.slots.splice(idx, 1)

			this.onChangeSlots()
		},

		onChangeSlots() {
			this.$emit('update:slots', this.internalDataToSlots())
		},
	},
}
</script>

<style lang="scss" scoped>
.availability {
	container-type: inline-size;
	width: 100%;
	max-width: 700px;
	margin-bottom: calc(var(--default-grid-baseline) * 8);
}

.availability__empty-week p {
	margin-block-end: calc(var(--default-grid-baseline) * 2);
}

// One grid for the whole week, so the day name column fits the longest name
.availability__days {
	display: grid;
	grid-template-columns: max-content 1fr auto;
	column-gap: calc(var(--default-grid-baseline) * 4);
}

.availability__day {
	display: grid;
	grid-column: 1 / -1;
	grid-template-columns: subgrid;
	grid-template-areas: 'toggle slots actions';
	// Everything lines up with the first slot, not the middle of the row
	align-items: start;
	row-gap: calc(var(--default-grid-baseline) * 2);
	padding-block: calc(var(--default-grid-baseline) * 3);
	border-bottom: 1px solid var(--color-border);
}

.availability__toggle {
	grid-area: toggle;
	// Line up with the time inputs, flush with the list edge
	margin-block: calc(-1 * var(--default-grid-baseline));
	font-weight: bold;

	:deep(.checkbox-content) {
		padding-inline-start: 0;
	}
}

// nc-vue offsets the switch icon for multi-line labels, center it on the
// day name instead (needs to beat its four class selector)
.availability__day .availability__toggle :deep(.checkbox-content .checkbox-content__icon) {
	margin-block: auto;
}

.availability__day--off .availability__toggle {
	color: var(--color-text-maxcontrast);
	font-weight: normal;
}

// One slot per line, a day can have any number of them
.availability__slots {
	grid-area: slots;
	display: flex;
	flex-direction: column;
	align-items: flex-start;
	gap: calc(var(--default-grid-baseline) * 2);
}

.availability__slot {
	display: flex;
	align-items: center;
	gap: calc(var(--default-grid-baseline) * 2);
}

.availability__to {
	color: var(--color-text-maxcontrast);
}

.availability__empty {
	display: flex;
	align-items: center;
	min-height: var(--default-clickable-area);
	color: var(--color-text-maxcontrast);
}

.availability__actions {
	grid-area: actions;
}

// Narrow containers (sidebars, modals, mobile): slots go below the day name
@container (max-width: 600px) {
	.availability__days {
		grid-template-columns: 1fr auto;
	}

	.availability__day {
		grid-template-areas:
			'toggle actions'
			'slots slots';
	}

	// Full width slots, so the delete buttons line up under the actions menu
	.availability__slots {
		align-items: stretch;
	}

	.availability__time {
		flex: 1 1 0;
		min-width: 0;
	}

	// The switch already says the day is off
	.availability__day--off {
		grid-template-areas: 'toggle actions';

		.availability__slots {
			display: none;
		}
	}
}
</style>
