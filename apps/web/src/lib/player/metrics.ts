/**
 * Time-to-first-frame instrumentation.
 *
 * Measures the real user-visible milestone (first decoded frame), not the
 * moment a playable URL is received. Marks are kept in memory and printed to a
 * dev overlay; `setSink` lets a future backend receive them.
 */

export type MetricName =
	| 'play:preconnect'
	| 'play:click'
	| 'play:request'
	| 'play:session'
	| 'play:manifest'
	| 'play:segment'
	| 'play:loadeddata'
	| 'play:canplay'
	| 'play:firstframe';

export type MetricSample = { name: MetricName; at: number };

export type MetricsSink = (samples: MetricSample[], summary: Record<string, number>) => void;

class MetricsRecorder {
	private samples = new Map<MetricName, number>();
	private sink: MetricsSink | null = null;

	setSink(sink: MetricsSink | null) {
		this.sink = sink;
	}

	mark(name: MetricName) {
		this.samples.set(name, performance.now());
	}

	reset() {
		this.samples.clear();
	}

	/** Milliseconds between two marks, or null when either is missing. */
	delta(from: MetricName, to: MetricName): number | null {
		const a = this.samples.get(from);
		const b = this.samples.get(to);
		if (a === undefined || b === undefined) return null;
		return Math.round(b - a);
	}

	summary(): Record<string, number> {
		const out: Record<string, number> = {};
		const click = this.samples.get('play:click');

		if (click !== undefined) {
			for (const [name, at] of this.samples) {
				if (name === 'play:click') continue;
				out[name] = Math.round(at - click);
			}
		}

		const ff = this.delta('play:click', 'play:firstframe');
		if (ff !== null) out.totalToFirstFrame = ff;
		return out;
	}

	flush() {
		const list = [...this.samples.entries()].map(([name, at]) => ({ name, at }));
		this.sink?.(list, this.summary());
	}
}

export const metrics = new MetricsRecorder();
