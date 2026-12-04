/**
 * Shared page-scroll state for navigation chrome.
 *
 * The desktop top bar is a floating pill at the top of the page. Once the
 * reader scrolls past the hero it docks into a floating bar at the bottom,
 * mirroring the mobile tab bar. Both surfaces read the same signal so they
 * never disagree about which one should be visible.
 */

let scrolled = $state(false);
let footerVisible = $state(false);
let searchOpen = $state(false);
let installed = false;

function sync() {
	scrolled = window.scrollY > 110;
}

export const navState = {
	get scrolled() {
		return scrolled;
	},
	get footerVisible() {
		return footerVisible;
	},
	get searchOpen() {
		return searchOpen;
	}
};

export function openSearch() {
	searchOpen = true;
}

export function closeSearch() {
	searchOpen = false;
}

export function installNavScroll(): () => void {
	if (typeof window === 'undefined' || installed) return () => {};
	installed = true;
	sync();
	window.addEventListener('scroll', sync, { passive: true });
	return () => {
		window.removeEventListener('scroll', sync);
		installed = false;
	};
}

/** Hide the floating bars while the footer is on screen. */
export function observeFooter(element: HTMLElement): () => void {
	const observer = new IntersectionObserver(
		(entries) => {
			// Merge as soon as any part of the footer enters the viewport.
			footerVisible = entries.some((entry) => entry.isIntersecting);
		},
		{ threshold: 0 }
	);
	observer.observe(element);
	return () => observer.disconnect();
}
