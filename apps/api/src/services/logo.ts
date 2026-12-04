import pngjs from 'pngjs';

const { PNG } = pngjs as unknown as {
	PNG: {
		sync: {
			read(buffer: Buffer): { width: number; height: number; data: Buffer };
			write(png: unknown, options?: { colorType?: number }): Buffer;
		};
	};
};

function normaliseTone(data: Buffer, total: number, tone: 'dark' | 'light'): boolean {
	let sum = 0;
	let count = 0;
	for (let i = 0; i < total; i++) {
		const p = i * 4;
		if (data[p + 3] > 16) {
			sum += 0.2126 * data[p] + 0.7152 * data[p + 1] + 0.0722 * data[p + 2];
			count++;
		}
	}
	const luminance = count > 0 ? sum / count / 255 : 0;
	const flip = tone === 'light' ? luminance > 0.55 : luminance < 0.16;
	if (!flip) return false;
	const value = tone === 'light' ? 0 : 255;
	for (let i = 0; i < total; i++) {
		const p = i * 4;
		if (data[p + 3] > 0) {
			data[p] = value;
			data[p + 1] = value;
			data[p + 2] = value;
		}
	}
	return true;
}

/**
 * Remove the matte from a service/studio logo while keeping its colours.
 *
 * Logos from the provider API ship with wildly different backgrounds (white,
 * black, transparent) and colours. We flood-fill the background from the
 * border, leaving the mark untouched, so anti-aliased edges, colours and
 * resolution survive.
 */
export function stripLogoBackground(input: Buffer, tone: 'dark' | 'light' = 'dark'): Buffer {
	const png = PNG.sync.read(input);
	const { width, height, data } = png;
	const total = width * height;

	// A transparent matte still needs a tone flip for monochrome marks.
	const cornerAlpha =
		data[3] + data[(width - 1) * 4 + 3] + data[(height - 1) * width * 4 + 3] + data[(total - 1) * 4 + 3];

	const alreadyTransparent = cornerAlpha < 24;
	if (alreadyTransparent) {
		const flipped = normaliseTone(data, total, tone);
		return flipped ? PNG.sync.write({ width, height, data }, { colorType: 6 }) : input;
	}

	// Use all four corners as matte seeds so gradients are handled too.
	const corners = [0, (width - 1) * 4, (height - 1) * width * 4, (total - 1) * 4];
	const seeds = corners.map((p) => [data[p], data[p + 1], data[p + 2]]);
	const tolerance = 64;
	const visited = new Uint8Array(total);
	const stack: number[] = [];

	const push = (i: number) => {
		if (i < 0 || i >= total || visited[i]) return;
		visited[i] = 1;
		const p = i * 4;
		if (data[p + 3] < 10) {
			stack.push(i);
			return;
		}
		const near = seeds.some(
			([sr, sg, sb]) =>
				Math.sqrt(
					(data[p] - sr) ** 2 + (data[p + 1] - sg) ** 2 + (data[p + 2] - sb) ** 2
				) <= tolerance
		);
		if (near) stack.push(i);
	};

	for (let x = 0; x < width; x++) {
		push(x);
		push((height - 1) * width + x);
	}
	for (let y = 0; y < height; y++) {
		push(y * width);
		push(y * width + width - 1);
	}

	while (stack.length > 0) {
		const i = stack.pop()!;
		const x = i % width;
		const y = (i - x) / width;
		if (x > 0) push(i - 1);
		if (x < width - 1) push(i + 1);
		if (y > 0) push(i - width);
		if (y < height - 1) push(i + width);
	}

	for (let i = 0; i < total; i++) {
		// Only the matte is removed; the mark keeps its original colours,
		// alpha and resolution.
		if (visited[i]) data[i * 4 + 3] = 0;
	}

	// Monochrome marks that match the background would disappear. Flip only
	// those; coloured logos are left exactly as delivered.
	normaliseTone(data, total, tone);

	return PNG.sync.write({ width, height, data }, { colorType: 6 });
}