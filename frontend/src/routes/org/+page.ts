import { getWorkspace } from "#lib/api/activities.ts";
import type { PageLoad } from "./$types";

export const load: PageLoad = async ({ parent }) => {
    const { account } = await parent();
    return {
        workspace:
            account?.accountType === "organisation"
                ? await getWorkspace(account.organisationId)
                : null,
    };
};
