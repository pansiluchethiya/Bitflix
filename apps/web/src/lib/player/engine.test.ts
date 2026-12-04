import { describe, expect, it } from 'vitest';
import {
	behindLive,
	classifyError,
	emptySnapshot,
	hlsConfig,
	liveEdgeFrom,
	mapLevels,
	qualityLabel
} from './engine';

describe('emptySnapshot', () => {
	it('is idle and adaptive with no tracks', () => {
		const snapshot = emptySnapshot();
		expect(snapshot.status).toBe('idle');
		expect(snapshot.activeLevel).toBe(-1);
		expect(snapshot.autoLevel).toBe(true);
		expect(snapshot.levels).toEqual([]);
		expect(snapshot.error).toBeNull();
	});
});

describe('classifyError', () => {
	it('reports offline before anything else', () => {
		const error = classifyError({ type: 'networkError', details: 'manifestLoadError' }, false);
		expect(error.category).toBe('offline');
		expect(error.retryable).toBe(true);
	});

	it('treats 401 and 403 as an expired link', () => {
		expect(classifyError({ type: 'networkError', response: { code: 403 } }).category).toBe('expired');
		expect(classifyError({ type: 'networkError', response: { code: 401 } }).category).toBe('expired');
	});

	it('treats 404 and 410 as a dead source', () => {
		const error = classifyError({ type: 'networkError', response: { code: 404 } });
		expect(error.category).toBe('source');
		expect(error.retryable).toBe(false);
	});

	it('separates manifest transport from manifest syntax', () => {
		expect(classifyError({ type: 'networkError', details: 'manifestLoadError' }).category).toBe('manifest');
		expect(classifyError({ type: 'networkError', details: 'manifestParsingError' }).category).toBe('manifest');
	});

	it('marks incompatible codecs as a non-retryable source problem', () => {
		const error = classifyError({ type: 'mediaError', details: 'manifestIncompatibleCodecsError' });
		expect(error.category).toBe('source');
		expect(error.retryable).toBe(false);
	});

	it('maps media failures to decode', () => {
		expect(classifyError({ type: 'mediaError', details: 'bufferAppendError' }).category).toBe('decode');
	});

	it('maps transport failures to network', () => {
		expect(classifyError({ type: 'networkError', details: 'fragLoadError' }).category).toBe('network');
	});

	it('keeps a stall as a retryable network condition', () => {
		const error = classifyError({ type: 'networkError', details: 'bufferStalledError' });
		expect(error.category).toBe('network');
		expect(error.retryable).toBe(true);
	});

	it('falls back to unknown for unresolvable failures', () => {
		const error = classifyError({});
		expect(error.category).toBe('unknown');
		expect(error.message).toBe('Playback failed.');
	});
});

describe('quality levels', () => {
	it('labels by height, then name, then position', () => {
		expect(qualityLabel(1080, 'ignored', 0)).toBe('1080p');
		expect(qualityLabel(0, 'Source', 2)).toBe('Source');
		expect(qualityLabel(undefined, undefined, 2)).toBe('Level 3');
	});

	it('keeps manifest order so manual selection maps to the right index', () => {
		const levels = mapLevels([
			{ height: 1080, bitrate: 5_000_000 },
			{ height: 720, bitrate: 2_500_000 },
			{ height: 480, bitrate: 1_000_000 }
		]);
		expect(levels.map((level) => level.index)).toEqual([0, 1, 2]);
		expect(levels.map((level) => level.label)).toEqual(['1080p', '720p', '480p']);
	});
});

describe('live edge', () => {
	const seekable = (ranges: Array<[number, number]>) => ({
		length: ranges.length,
		start: (i: number) => ranges[i]?.[0] ?? 0,
		end: (i: number) => ranges[i]?.[1] ?? 0
	});

	it('returns null without a seekable range', () => {
		expect(liveEdgeFrom(seekable([]))).toBeNull();
	});

	it('uses the end of the last range', () => {
		expect(liveEdgeFrom(seekable([[0, 30], [40, 95]]))).toBe(95);
	});

	it('measures how far playback sits behind the edge', () => {
		expect(behindLive(80, 95)).toBe(15);
		expect(behindLive(100, 95)).toBe(0);
		expect(behindLive(80, null)).toBeNull();
	});
});

describe('hlsConfig', () => {
	it('starts low and buffers forward on VOD', () => {
		const config = hlsConfig(false);
		expect(config.startLevel).toBe(-1);
		expect(config.lowLatencyMode).toBe(false);
		expect(config.maxBufferLength).toBe(30);
		expect(config.backBufferLength).toBe(30);
		expect(config.liveSyncDurationCount).toBeUndefined();
	});

	it('enables low latency and short buffers for live', () => {
		const config = hlsConfig(true);
		expect(config.lowLatencyMode).toBe(true);
		expect(config.maxBufferLength).toBe(20);
		expect(config.backBufferLength).toBe(10);
		expect(config.liveSyncDurationCount).toBe(3);
		expect(config.liveMaxLatencyDurationCount).toBe(10);
	});

	it('always caps the ladder to the rendered player size', () => {
		expect(hlsConfig(false).capLevelToPlayerSize).toBe(true);
		expect(hlsConfig(true).capLevelToPlayerSize).toBe(true);
	});
});
