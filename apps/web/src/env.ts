import { defineEnvVars } from '@sveltejs/kit/env';

/**
 * Typed environment contract for both runtime processes and the browser.
 * Public values are serialisable and reach the client; private ones never leave
 * the server.
 */
export const variables = defineEnvVars({
	BITFLIX_API_URL: {
		public: true,
		static: false,
		description: 'Base URL of the Bitflix API (e.g. http://localhost:8787)',
		schema: (value: string | undefined) => value?.trim() || 'http://localhost:8787'
	},

	BITFLIX_TEST_MANIFEST: {
		description: 'HLS manifest used for playback in alpha (operator-supplied)',
		schema: (value: string | undefined) =>
			value?.trim() || 'https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8'
	},

	BITFLIX_ADMIN_TOKEN: {
		description: 'Bearer token required by POST /iptv/refresh in production',
		schema: (value: string | undefined) => value || ''
	}
});
