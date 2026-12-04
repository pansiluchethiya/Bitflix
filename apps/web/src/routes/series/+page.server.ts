import { loadBrowse } from '#lib/server/browse';

export const load = (event: import('@sveltejs/kit').RequestEvent) =>
	loadBrowse(['series'], event, 'Series');
