import type { Provider } from '@bitflix/shared';
import { apiGet } from '#lib/server/api';

export const load = async () => {
	try {
		const data = await apiGet<{ items: Provider[]; region: string }>(
			'/api/v1/providers?region=US'
		);
		return { providers: data.items, region: data.region, unavailable: false };
	} catch {
		return { providers: [] as Provider[], region: 'US', unavailable: true };
	}
};