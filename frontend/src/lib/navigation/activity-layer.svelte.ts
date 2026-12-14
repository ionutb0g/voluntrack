// Opening an activity as a shallow-routed layer, from any tab.
// The URL becomes /activities/:id, but the current page stays mounted underneath
// (scroll, images, loaded data). Reloading that URL goes through the real
// /activities/[id] route instead. The layer itself is rendered by ActivityLayer
// in the root layout.
import { goto, preloadData, refreshAll } from "$app/navigation";
import { page } from "$app/state";
import { getActivity } from "#lib/api/activities.ts";
import type { ActivityDetail } from "#lib/types.ts";

export const layer = $state({
    /** True when iOS already animated the pop (swipe-back); skip our animation. */
    instant: false,
});

/** onclick handler for <a href="/activities/:id"> links. */
export async function openActivity(
    e: MouseEvent & { currentTarget: HTMLAnchorElement },
) {
    // Let the browser handle new-tab / modified clicks.
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    const href = e.currentTarget.href;
    const result = await preloadData(href);
    if (result.type === "loaded" && result.status === 200) {
        layer.instant = false;
        await goto(href, {
            state: { activity: result.data.activity as ActivityDetail },
            shallow: true,
        });
    } else {
        await goto(href);
    }
}

/**
 * After apply/withdraw inside the layer: refetch the activity into the current
 * history entry, and rerun the underlying page's load (e.g. My shifts) so it's
 * up to date when the layer closes. refreshAll keeps page.state; invalidateAll
 * would clear it and close the layer.
 */
export async function refreshActivity() {
    const id = page.state.activity?.id;
    if (!id) return;
    const fresh = await getActivity(id);
    if (fresh) {
        await goto(location.href, {
            state: { activity: fresh },
            shallow: true,
            replace: true,
        });
    }
    await refreshAll();
}
