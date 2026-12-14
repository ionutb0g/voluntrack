import { listActivities } from "#lib/api/publishing.ts";
import type { PageLoad } from "./$types";
export const load: PageLoad = async ({ parent }) => {
    await parent();
    return { activities: await listActivities() };
};
