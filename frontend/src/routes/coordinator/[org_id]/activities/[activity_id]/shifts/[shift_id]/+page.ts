import { redirect } from "@sveltejs/kit";
import { getApplicants } from "#lib/api/activities.ts";
import type { PageLoad } from "./$types";

export const load: PageLoad = async ({ parent, params }) => {
    const { base, activity, workspace, schedule } = await parent();
    const back = base + "/activities/" + activity.id + "?tab=shifts";
    const shift = schedule.find((s) => s.id === params.shift_id);
    const applicants = getApplicants(workspace.id, activity.id, params.shift_id);
    if (!shift || !applicants) redirect(307, back);
    return { shift, applicants, back };
};
