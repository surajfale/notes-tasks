import { page as pageState } from '$app/state';
import { readable, toStore } from 'svelte/store';

/**
 * Readable-store view of `$app/state`'s `page`, for legacy-mode components.
 *
 * SvelteKit 3 removed `$app/stores`. `page` from `$app/state` is rune-based, so
 * legacy `$:` statements don't re-run when it changes. This bridges it back
 * into a store so `$page.url` / `$page.params` stay reactive there.
 *
 * Runes-mode components should import `page` from `$app/state` directly.
 * Delete this once the remaining legacy components are converted to runes.
 */
const snapshot = () => ({
	url: pageState.url,
	params: pageState.params,
	route: pageState.route,
	status: pageState.status,
	error: pageState.error,
	data: pageState.data,
	state: pageState.state,
	form: pageState.form
});

// Lazy: `page` may only be read once a component subscribes (on the server it
// comes from component context), never at module load.
export const page = readable<ReturnType<typeof snapshot>>(undefined, (set) =>
	toStore(snapshot).subscribe(set)
);
