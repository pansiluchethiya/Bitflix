/**
 * Time-to-first-frame instrumentation for the player.
 *
 * `metrics` owns the marks; this module knows which media events correspond to
 * the visible milestones and reports the breakdown once per session. The
 * summary is the number we optimise against, so it must measure a decoded
 * frame rather than a manifest response.
 */

import { metrics, type MetricName } from './metrics';

export type TtffReport = {
	totalToFirstFrame: number | null;
	phases: Record<string, number>;
};

export type TtffOptions = {
	/** Called once, after the first frame is on screen. */
	onReport?: (report: TtffReport) => void;
	/** Log the breakdown to the console in development. */
	debug?: boolean;
};

export function markTtff(name: MetricName): void {
	metrics.mark(name);
}

/**
 * Attaches the media milestones the engine cannot see (it has no opinion on
 * metrics). Returns a cleanup that removes every listener.
 */
export function installTtff(video: HTMLVideoElement, options: TtffOptions = {}): () => void {
	let reported = false;

	const mark = (name: MetricName) => () => metrics.mark(name);
	const onLoadedData = mark('play:loadeddata');
	const onCanPlay = mark('play:canplay');
	const onFirstFrame = () => {
		if (reported) return;
		reported = true;
		// `playing` fires before the compositor presents the frame; the next
		// animation frame is the first point the user can actually see it.
		requestAnimationFrame(() => {
			requestAnimationFrame(() => {
				metrics.mark('play:firstframe');
				const summary = metrics.summary();
				const report: TtffReport = {
					totalToFirstFrame: summary.totalToFirstFrame ?? null,
					phases: summary
				};
				metrics.flush();
				options.onReport?.(report);
				if (options.debug) {
					(window as unknown as { __bitflixTtff?: TtffReport }).__bitflixTtff = report;
					console.info(`[ttff] ${report.totalToFirstFrame}ms to first frame`, summary);
				}
			});
		});
	};

	video.addEventListener('loadeddata', onLoadedData);
	video.addEventListener('canplay', onCanPlay);
	video.addEventListener('playing', onFirstFrame);

	return () => {
		video.removeEventListener('loadeddata', onLoadedData);
		video.removeEventListener('canplay', onCanPlay);
		video.removeEventListener('playing', onFirstFrame);
	};
}
