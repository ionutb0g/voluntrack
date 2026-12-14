import { redirect } from "@sveltejs/kit";
import { getWorkspace } from "#lib/api/activities.ts";
import type { LayoutLoad } from "./$types";

export const prerender = false;
export const load: LayoutLoad = async ({ params, parent }) => {
    await parent();
    const workspace = await getWorkspace(params.org_id);
    if (!workspace) redirect(307, "/profile");
    return { workspace };
};
