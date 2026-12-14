import { listActivities } from "#lib/api/publishing.ts";
import type { PageLoad } from "./$types";
export const load: PageLoad = async ({ parent, url }) => {
    await parent();
    const drafts = url.searchParams.has("drafts");
    return { drafts, activities: (await listActivities()).filter((a) => !drafts || a.draft) };
};
