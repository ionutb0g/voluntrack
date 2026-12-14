import { challengeBoard, getActivity } from "#lib/api/client.ts";
import { redirect } from "@sveltejs/kit";
import type { LayoutLoad } from "./$types";

export const load: LayoutLoad = async ({ params, parent }) => {
    const { workspace } = await parent();
    const base = "/coordinator/" + workspace.id;
    if (!workspace.activities.some((a) => a.id === params.activity_id)) redirect(307, base);
    const activity = await getActivity(params.activity_id);
    if (!activity?.isCoordinator || activity.organisation.id !== workspace.id) redirect(307, base);
    const { challenges, eligible } = await challengeBoard(activity.id);
    return {
        activity,
        challenges,
        eligible,
        schedule: workspace.schedule.filter((s) => s.activityId === activity.id),
        base,
    };
};
