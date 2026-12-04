/**
 * Framework-agnostic playback engine.
 *
 * Nothing in this file imports Svelte. The UI subscribes to snapshots, so the
 * underlying implementation (hls.js, native HLS, or a future alternative) can
 * be swapped without touching components.
 *
 * The engine owns the media element and nothing else: no transport decisions,
 * no UI, no routing. That keeps time-to-first-frame work in one place.
 */

import type HlsType from 'hls.js';
import type { HlsConfig } from 'hls.js';

export type EngineStatus =
	| 'idle'
	| 'requesting'
	| 'loading'
	| 'ready'
	| 'playing'
	| 'paused'
	| 'buffering'
	| 'ended'
	| 'error';

export type ErrorCategory =
	| 'network'
	| 'manifest'
	| 'decode'
	| 'source'
	| 'offline'
	| 'expired'
	| 'unknown';

export type EngineError = {
	category: ErrorCategory;
	message: string;
	retryable: boolean;
};

export type QualityLevel = {
	index: number;
	height: number;
	bitrate: number;
	label: string;
};

export type AudioTrack = { id: number; label: string; lang: string };
export type TextTrack = { id: number; label: string; lang: string };

export type EngineSnapshot = {
	status: EngineStatus;
	currentTime: number;
	duration: number;
	/** Each entry is a buffered [start, end] range in seconds. */
	buffered: Array<[number, number]>;
	volume: number;
	muted: boolean;
	rate: number;
	levels: QualityLevel[];
	/** Selected level: -1 means adaptive. */
	activeLevel: number;
	/** Level actually on screen, even while adaptive. */
	currentLevel: number;
	autoLevel: boolean;
	audioTracks: AudioTrack[];
	audioTrack: number;
	textTracks: TextTrack[];
	textTrack: number;
	live: boolean;
	liveEdge: number | null;
	behindLive: number | null;
	/** Seconds of contiguous buffer ahead of the playhead. */
	bufferAhead: number;
	error: EngineError | null;
};

export type EngineListener = (snapshot: EngineSnapshot) => void;

export type LoadOptions = {
	live?: boolean;
	startPosition?: number;
};

type ErrorDataLike = {
	type?: string;
	details?: string;
	reason?: string;
	response?: { code?: number; text?: string };
};

type PendingLoad = {
	token: number;
	resolve: () => void;
	reject: (error: Error) => void;
};

/** A neutral snapshot, used before the media element has any data. */
export function emptySnapshot(): EngineSnapshot {
	return {
		status: 'idle',
		currentTime: 0,
		duration: 0,
		buffered: [],
		volume: 1,
		muted: false,
		rate: 1,
		levels: [],
		activeLevel: -1,
		currentLevel: -1,
		autoLevel: true,
		audioTracks: [],
		audioTrack: -1,
		textTracks: [],
		textTrack: -1,
		live: false,
		liveEdge: null,
		behindLive: null,
		bufferAhead: 0,
		error: null
	};
}

/**
 * HLS tuning shared by every load. The first level is chosen from the estimate
 * rather than the manifest order, which keeps start-up on a small rendition
 * even when the ladder is sorted high-to-low; ABR climbs immediately after.
 */
export function hlsConfig(live: boolean): Partial<HlsConfig> {
	const config: Partial<HlsConfig> = {
		enableWorker: true,
		lowLatencyMode: live,
		capLevelToPlayerSize: true,
		startLevel: -1,
		abrEwmaDefaultEstimate: 800_000,
		testBandwidth: false,
		maxBufferLength: live ? 20 : 30,
		maxMaxBufferLength: live ? 30 : 60,
		backBufferLength: live ? 10 : 30,
		manifestLoadingTimeOut: 8_000,
		manifestLoadingMaxRetry: 2,
		levelLoadingTimeOut: 8_000,
		levelLoadingMaxRetry: 3,
		fragLoadingTimeOut: 12_000,
		fragLoadingMaxRetry: 4
	};

	if (live) {
		config.liveSyncDurationCount = 3;
		config.liveMaxLatencyDurationCount = 10;
	}

	return config;
}

export function qualityLabel(height: number | undefined, name: string | undefined, index: number): string {
	if (height && height > 0) return `${height}p`;
	if (name) return name;
	return `Level ${index + 1}`;
}

export function mapLevels(
	levels: ReadonlyArray<{ height?: number; bitrate?: number; name?: string }>
): QualityLevel[] {
	return levels.map((level, index) => ({
		index,
		height: level.height ?? 0,
		bitrate: level.bitrate ?? 0,
		label: qualityLabel(level.height, level.name, index)
	}));
}

/** End of the last seekable range, in seconds. Null when the element has none. */
export function liveEdgeFrom(seekable: { length: number; start(i: number): number; end(i: number): number }): number | null {
	if (!seekable || seekable.length === 0) return null;
	const edge = seekable.end(seekable.length - 1);
	return Number.isFinite(edge) ? edge : null;
}

export function behindLive(currentTime: number, edge: number | null): number | null {
	if (edge === null || !Number.isFinite(edge)) return null;
	if (!Number.isFinite(currentTime)) return null;
	return Math.max(0, edge - currentTime);
}

const DETAIL_MESSAGES: Array<[RegExp, string]> = [
	[/manifestLoad/i, 'The stream manifest could not be loaded.'],
	[/manifestParsing|manifestInvalid/i, 'The stream manifest is invalid.'],
	[/manifestIncompatibleCodecs/i, 'This stream uses a codec your browser cannot play.'],
	[/levelLoad|levelEmpty/i, 'A video quality level failed to load.'],
	[/fragLoad|fragParsing/i, 'A video segment could not be loaded.'],
	[/fragDecrypt|keyLoad/i, 'The stream could not be unlocked.'],
	[/bufferStalled/i, 'Playback stalled while buffering.'],
	[/bufferAppend|bufferAddCodec/i, 'The browser could not decode this stream.']
];

function messageFor(details: string | undefined): string {
	if (!details) return 'Playback failed.';
	for (const [pattern, message] of DETAIL_MESSAGES) {
		if (pattern.test(details)) return message;
	}
	return details;
}

/**
 * Maps an hls.js error onto a category the UI can act on. Pure so the mapping
 * is testable without a browser.
 */
export function classifyError(data: ErrorDataLike, online = true): EngineError {
	const type = data.type ?? '';
	const details = data.details ?? '';
	const status = data.response?.code;

	if (!online) {
		return { category: 'offline', message: 'You appear to be offline.', retryable: true };
	}

	if (status === 401 || status === 403) {
		return { category: 'expired', message: 'This stream link has expired.', retryable: true };
	}

	if (status === 404 || status === 410) {
		return { category: 'source', message: 'This stream is no longer available.', retryable: false };
	}

	if (/manifestIncompatibleCodecs|fragParsing|fragDecrypt/i.test(details)) {
		return { category: 'source', message: messageFor(details), retryable: false };
	}

	if (/manifestLoad/i.test(details)) {
		return { category: 'manifest', message: messageFor(details), retryable: true };
	}

	if (/manifestParsing|manifestInvalid/i.test(details)) {
		return { category: 'manifest', message: messageFor(details), retryable: true };
	}

	if (/keyLoad/i.test(details)) {
		return { category: 'source', message: messageFor(details), retryable: true };
	}

	if (/bufferStalled/i.test(details)) {
		return { category: 'network', message: messageFor(details), retryable: true };
	}

	if (type === 'mediaError') {
		return { category: 'decode', message: messageFor(details), retryable: true };
	}

	if (type === 'networkError') {
		return { category: 'network', message: messageFor(details), retryable: true };
	}

	if (type === 'muxError') {
		return { category: 'source', message: messageFor(details), retryable: false };
	}

	return { category: 'unknown', message: messageFor(details), retryable: true };
}

const MEDIA_STATUS: Partial<Record<string, EngineStatus>> = {
	playing: 'playing',
	pause: 'paused',
	waiting: 'buffering',
	stalled: 'buffering',
	canplay: 'ready',
	ended: 'ended'
};

export class PlayerEngine {
	readonly video: HTMLVideoElement;

	private hls: HlsType | null = null;
	private listeners = new Set<EngineListener>();
	private mediaCleanups: Array<() => void> = [];

	private status: EngineStatus = 'idle';
	private error: EngineError | null = null;
	private levels: QualityLevel[] = [];
	private activeLevel = -1;
	private currentLevel = -1;
	private autoLevel = true;
	private audioTracks: AudioTrack[] = [];
	private audioTrack = -1;
	private textTracks: TextTrack[] = [];
	private textTrack = -1;
	private live = false;
	private sourceUrl: string | null = null;
	private startPosition = 0;
	private pendingLiveSeek = false;
	private recoveries = 0;
	private frame = 0;
	private usingNative = false;
	private loadToken = 0;
	private pending: PendingLoad | null = null;

	constructor(video: HTMLVideoElement) {
		this.video = video;
		this.bindMedia();
	}

	subscribe(listener: EngineListener): () => void {
		this.listeners.add(listener);
		listener(this.snapshot());
		return () => this.listeners.delete(listener);
	}

	private emit() {
		const snapshot = this.snapshot();
		for (const listener of this.listeners) listener(snapshot);
	}

	snapshot(): EngineSnapshot {
		const v = this.video;
		const buffered: Array<[number, number]> = [];
		for (let i = 0; i < v.buffered.length; i++) {
			buffered.push([v.buffered.start(i), v.buffered.end(i)]);
		}

		const liveEdge = this.live ? liveEdgeFrom(v.seekable) : null;
		const currentTime = Number.isFinite(v.currentTime) ? v.currentTime : 0;

		return {
			status: this.status,
			currentTime,
			duration: Number.isFinite(v.duration) ? v.duration : 0,
			buffered,
			volume: v.volume,
			muted: v.muted,
			rate: v.playbackRate,
			levels: this.levels,
			activeLevel: this.autoLevel ? -1 : this.activeLevel,
			currentLevel: this.currentLevel,
			autoLevel: this.autoLevel,
			audioTracks: this.audioTracks,
			audioTrack: this.audioTrack,
			textTracks: this.textTracks,
			textTrack: this.textTrack,
			live: this.live,
			liveEdge,
			behindLive: this.live ? behindLive(currentTime, liveEdge) : null,
			bufferAhead: bufferAheadAt(buffered, currentTime),
			error: this.error
		};
	}

	private setStatus(next: EngineStatus) {
		if (this.status === next) return;
		this.status = next;
		this.emit();
	}

	private on(event: string, handler: EventListener, target: EventTarget = this.video) {
		target.addEventListener(event, handler);
		this.mediaCleanups.push(() => target.removeEventListener(event, handler));
	}

	private bindMedia() {
		const v = this.video;

		for (const [event, status] of Object.entries(MEDIA_STATUS)) {
			if (!status) continue;
			this.on(event, () => {
				// Buffering is transient: never let a `canplay` clear a real error.
				if (this.status === 'error') return;
				if (this.status === 'buffering' && status === 'ready') return;
				this.setStatus(status);
			});
		}

		this.on('timeupdate', () => this.emit());
		this.on('progress', () => this.emit());
		this.on('volumechange', () => this.emit());

		this.on('loadedmetadata', () => {
			if (this.status !== 'error') this.setStatus('ready');
			if (this.pendingLiveSeek) {
				this.pendingLiveSeek = false;
				this.seekToLiveEdge();
			} else if (this.startPosition > 0) {
				this.seek(this.startPosition);
			}
			this.emit();
		});

		this.on('error', () => {
			const mediaError = v.error;
			if (!mediaError) return;
			const category: ErrorCategory =
				mediaError.code === 2 ? 'network' : mediaError.code === 3 ? 'decode' : mediaError.code === 4 ? 'source' : 'unknown';
			this.failWith({
				category,
				message: mediaError.message || 'The media could not be played.',
				retryable: category !== 'source'
			});
		});
	}

	private startFrameLoop() {
		cancelAnimationFrame(this.frame);
		const tick = () => {
			if (this.status === 'playing' || this.status === 'buffering') {
				this.emit();
				this.frame = requestAnimationFrame(tick);
			}
		};
		this.frame = requestAnimationFrame(tick);
	}

	private failWith(error: EngineError) {
		this.error = error;
		this.status = 'error';
		this.emit();
		this.rejectPending(new Error(error.message));
	}

	private fail(category: ErrorCategory, message: string, retryable = true) {
		this.failWith({ category, message, retryable });
	}

	private resolvePending() {
		const pending = this.pending;
		if (!pending) return;
		this.pending = null;
		pending.resolve();
	}

	private rejectPending(error: Error) {
		const pending = this.pending;
		if (!pending) return;
		this.pending = null;
		pending.reject(error);
	}

	async load(url: string, options: LoadOptions = {}): Promise<void> {
		const token = ++this.loadToken;
		this.teardownSource();

		this.error = null;
		this.live = options.live === true;
		this.sourceUrl = url;
		this.startPosition = options.startPosition ?? 0;
		this.pendingLiveSeek = this.live;
		this.recoveries = 0;
		this.levels = [];
		this.activeLevel = -1;
		this.currentLevel = -1;
		this.autoLevel = true;
		this.audioTracks = [];
		this.audioTrack = -1;
		this.textTracks = [];
		this.textTrack = -1;
		this.setStatus('loading');

		const video = this.video;
		const nativeHls = video.canPlayType('application/vnd.apple.mpegurl') !== '';

		try {
			const { default: Hls } = await import('hls.js');
			if (token !== this.loadToken) return;

			if (!Hls.isSupported()) {
				if (!nativeHls) throw new Error('HLS is not supported in this browser.');
				this.usingNative = true;
				video.src = url;
				await waitForMetadata(video);
				if (token !== this.loadToken) return;
				this.setStatus('ready');
				return;
			}

			this.usingNative = false;
			const hls = new Hls(hlsConfig(this.live));
			this.hls = hls;

			const ready = new Promise<void>((resolve, reject) => {
				this.pending = { token, resolve, reject };
			});

			hls.attachMedia(video);
			this.bindHls(hls, Hls, token);
			hls.loadSource(url);

			// A slow manifest must not block the UI forever; playback still
			// continues in the background if it lands after the timeout.
			await Promise.race([ready, delay(10_000)]);
			if (token !== this.loadToken) return;
			this.resolvePending();
		} catch (err) {
			if (token !== this.loadToken) return;
			const message = err instanceof Error ? err.message : 'Unable to load the stream.';
			this.fail('source', message, true);
			throw err;
		}
	}

	private bindHls(hls: HlsType, Hls: typeof import('hls.js').default, token: number) {
		hls.on(Hls.Events.MANIFEST_PARSED, () => {
			if (token !== this.loadToken) return;
			this.levels = mapLevels(hls.levels ?? []);
			this.readAudioTracks(hls);
			this.readTextTracks(hls);
			this.currentLevel = hls.currentLevel;
			this.autoLevel = hls.autoLevelEnabled;
			if (this.status !== 'error') this.setStatus('ready');
			this.resolvePending();
			this.emit();
		});

		hls.on(Hls.Events.LEVEL_SWITCHED, (_event: unknown, data: unknown) => {
			if (token !== this.loadToken) return;
			const level = (data as { level?: number }).level ?? -1;
			this.currentLevel = level;
			if (!this.autoLevel) this.activeLevel = level;
			this.emit();
		});

		hls.on(Hls.Events.LEVEL_LOADED, () => {
			if (token !== this.loadToken) return;
			if (this.pendingLiveSeek) {
				this.pendingLiveSeek = false;
				this.seekToLiveEdge();
			}
		});

		hls.on(Hls.Events.AUDIO_TRACKS_UPDATED, () => {
			if (token !== this.loadToken) return;
			this.readAudioTracks(hls);
			this.emit();
		});

		hls.on(Hls.Events.AUDIO_TRACK_SWITCHED, (_event: unknown, data: unknown) => {
			if (token !== this.loadToken) return;
			this.audioTrack = (data as { id?: number }).id ?? hls.audioTrack;
			this.emit();
		});

		hls.on(Hls.Events.SUBTITLE_TRACKS_UPDATED, () => {
			if (token !== this.loadToken) return;
			this.readTextTracks(hls);
			this.emit();
		});

		hls.on(Hls.Events.SUBTITLE_TRACK_SWITCH, (_event: unknown, data: unknown) => {
			if (token !== this.loadToken) return;
			this.textTrack = (data as { id?: number }).id ?? hls.subtitleTrack;
			this.emit();
		});

		hls.on(Hls.Events.ERROR, (_event: unknown, data: unknown) => {
			if (token !== this.loadToken) return;
			const payload = data as ErrorDataLike & { fatal?: boolean };
			if (!payload.fatal) return;

			// One silent recovery per transport failure keeps a flaky first
			// segment from turning into a dead player.
			if (this.recoveries < 1 && payload.type === 'networkError') {
				this.recoveries++;
				hls.startLoad();
				return;
			}
			if (this.recoveries < 2 && payload.type === 'mediaError') {
				this.recoveries++;
				hls.recoverMediaError();
				return;
			}

			const online = typeof navigator === 'undefined' || navigator.onLine !== false;
			this.failWith(classifyError(payload, online));
		});
	}

	private readAudioTracks(hls: HlsType) {
		this.audioTracks = (hls.audioTracks ?? []).map((track, index) => ({
			id: track.id ?? index,
			label: track.name || track.lang || `Audio ${index + 1}`,
			lang: track.lang ?? ''
		}));
		this.audioTrack = hls.audioTrack;
	}

	private readTextTracks(hls: HlsType) {
		this.textTracks = (hls.subtitleTracks ?? []).map((track, index) => ({
			id: track.id ?? index,
			label: track.name || track.lang || `Subtitles ${index + 1}`,
			lang: track.lang ?? ''
		}));
		this.textTrack = hls.subtitleTrack;
	}

	async play(): Promise<void> {
		try {
			await this.video.play();
			this.startFrameLoop();
		} catch {
			// Autoplay rejection is a user-gesture issue, not a playback error.
			this.setStatus('paused');
		}
	}

	pause(): void {
		this.video.pause();
		cancelAnimationFrame(this.frame);
	}

	toggle(): void {
		if (this.video.paused) void this.play();
		else this.pause();
	}

	seek(seconds: number): void {
		const v = this.video;
		let max: number | null = Number.isFinite(v.duration) ? v.duration : null;
		if (max === null && v.seekable.length > 0) {
			max = v.seekable.end(v.seekable.length - 1);
		}
		const target = Math.max(0, max === null ? seconds : Math.min(seconds, max));
		v.currentTime = target;
		this.emit();
	}

	seekBy(delta: number): void {
		this.seek(this.video.currentTime + delta);
	}

	/** Jump to the live edge, preferring the player's sync point over the raw end. */
	seekToLiveEdge(): void {
		const sync = this.hls?.liveSyncPosition;
		const edge =
			typeof sync === 'number' && Number.isFinite(sync) ? sync : liveEdgeFrom(this.video.seekable);
		if (edge === null) return;
		this.video.currentTime = edge;
		this.emit();
	}

	setVolume(value: number): void {
		this.video.volume = Math.min(Math.max(value, 0), 1);
		if (this.video.volume > 0) this.video.muted = false;
	}

	setMuted(muted: boolean): void {
		this.video.muted = muted;
	}

	setRate(rate: number): void {
		this.video.playbackRate = Math.min(Math.max(rate, 0.25), 4);
	}

	/** `-1` restores adaptive streaming. */
	setLevel(index: number): void {
		if (!this.hls) return;
		if (index < 0) {
			this.autoLevel = true;
			this.activeLevel = -1;
			this.hls.currentLevel = -1;
		} else {
			this.autoLevel = false;
			this.activeLevel = index;
			this.hls.currentLevel = index;
		}
		this.emit();
	}

	setAudioTrack(index: number): void {
		if (!this.hls) return;
		this.hls.audioTrack = index;
		this.audioTrack = index;
		this.emit();
	}

	/** `-1` turns subtitles off. */
	setSubtitleTrack(index: number): void {
		if (!this.hls) return;
		this.hls.subtitleTrack = index;
		this.hls.subtitleDisplay = index >= 0;
		this.textTrack = index;
		this.emit();
	}

	retry(): Promise<void> {
		if (!this.sourceUrl) return Promise.reject(new Error('No source to retry'));
		return this.load(this.sourceUrl, { live: this.live, startPosition: this.video.currentTime });
	}

	get isNative(): boolean {
		return this.usingNative;
	}

	get source(): string | null {
		return this.sourceUrl;
	}

	private teardownSource() {
		this.pending = null;
		if (this.hls) {
			this.hls.destroy();
			this.hls = null;
		}
		const v = this.video;
		v.pause();
		if (v.hasAttribute('src')) {
			v.removeAttribute('src');
			v.load();
		}
	}

	destroy(): void {
		this.loadToken++;
		cancelAnimationFrame(this.frame);
		this.teardownSource();
		for (const cleanup of this.mediaCleanups) cleanup();
		this.mediaCleanups = [];
		this.listeners.clear();
	}
}

function bufferAheadAt(buffered: Array<[number, number]>, currentTime: number): number {
	for (const [start, end] of buffered) {
		if (currentTime >= start && currentTime <= end) return Math.max(0, end - currentTime);
	}
	return 0;
}

function delay(ms: number): Promise<void> {
	return new Promise((resolve) => setTimeout(resolve, ms));
}

function waitForMetadata(video: HTMLVideoElement, timeoutMs = 10_000): Promise<void> {
	return new Promise((resolve, reject) => {
		const cleanup = () => {
			video.removeEventListener('loadedmetadata', onLoaded);
			video.removeEventListener('error', onError);
			clearTimeout(timer);
		};
		const onLoaded = () => {
			cleanup();
			resolve();
		};
		const onError = () => {
			cleanup();
			reject(new Error(video.error?.message || 'The media could not be played.'));
		};
		const timer = setTimeout(() => {
			cleanup();
			resolve();
		}, timeoutMs);
		video.addEventListener('loadedmetadata', onLoaded);
		video.addEventListener('error', onError);
	});
}
