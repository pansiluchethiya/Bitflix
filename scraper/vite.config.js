import { sveltekit } from '@sveltejs/kit/vite';

// The scraper runs beside the Bitflix web app (which owns 5173 in dev), so it
// listens on its own port. The API and the browser both reach it here.
export default {
	plugins: [sveltekit()],
	server: { port: 5180, strictPort: true }
};
