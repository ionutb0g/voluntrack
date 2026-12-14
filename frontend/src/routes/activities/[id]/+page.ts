import { error } from "@sveltejs/kit";
import { getActivity } from "#lib/api/activities.ts";
import type { PageLoad } from "./$types";

// Dynamic route: served by the SPA fallback, not prerendered.
export const prerender = false;

export const load: PageLoad = async ({ params }) => {
    const activity = await getActivity(params.id);
    if (!activity) error(404, "Activitatea nu există");
    return { activity };
};
