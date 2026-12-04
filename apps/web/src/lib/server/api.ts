import { BITFLIX_API_URL } from '$app/env/public';

const BASE = BITFLIX_API_URL.replace(/\/$/, '');

export type ApiErrorShape = { error: { code: string; message: string; retryable: boolean } };

export class ApiError extends Error {
	readonly code: string;
	readonly retryable: boolean;
	readonly status: number;

	constructor(status: number, code: string, message: string, retryable = false) {
		super(message);
		this.status = status;
		this.code = code;
		this.retryable = retryable;
	}
}

/** Server-side API access used by +page.server.ts load functions. */
export async function apiGet<T>(path: string, init?: RequestInit): Promise<T> {
	const res = await fetch(`${BASE}${path}`, {
		...init,
		headers: { accept: 'application/json', ...(init?.headers ?? {}) }
	});

	if (!res.ok) {
		let code = 'INTERNAL';
		let message = `Request failed with ${res.status}`;
		let retryable = res.status >= 500;

		try {
			const body = (await res.json()) as ApiErrorShape;
			if (body?.error) {
				code = body.error.code;
				message = body.error.message;
				retryable = body.error.retryable;
			}
		} catch {
			/* non-JSON error body */
		}

		throw new ApiError(res.status, code, message, retryable);
	}

	return (await res.json()) as T;
}
