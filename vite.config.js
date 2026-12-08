/**
 * SPDX-FileCopyrightText: 2023 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: MIT
 */

import { createLibConfig } from '@nextcloud/vite-config'

export default createLibConfig({
	index: 'src/index.js',
}, {
	libraryFormats: ['es'],
	inlineCSS: true,
	config: {
		test: {
			environment: 'happy-dom',
			server: {
				deps: {
					// @nextcloud/vue imports its CSS, which Node cannot load
					inline: [/@nextcloud\/vue/],
				},
			},
		},
	},
})
