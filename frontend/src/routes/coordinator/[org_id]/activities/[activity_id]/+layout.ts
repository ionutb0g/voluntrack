import { redirect } from "@sveltejs/kit";
import { getActivity } from "#lib/api/activities.ts";
import type { LayoutLoad } from "./$types";

export const load: LayoutLoad = async ({ params, parent }) => {
    const { workspace } = await parent();
    const base = "/coordinator/" + workspace.id;
    if (!workspace.activities.some((a) => a.id === params.activity_id)) redirect(307, base);
    const activity = await getActivity(params.activity_id);
    if (!activity?.isCoordinator || activity.organisation.id !== workspace.id) redirect(307, base);
    return {
        activity,
        schedule: workspace.schedule.filter((s) => s.activityId === activity.id),
        base,
    };
};
